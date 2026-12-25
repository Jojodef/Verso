#!/usr/bin/env node
/* Identifiant Deezer de chaque son des vrais albums : npm run recenser:extraits (à relancer après un import).
 * GÉNÈRE src/data/extraits.js ({ id du son: id du titre Deezer }) et tools/recensement/extraits-rapport.md (à relire).
 * Jamais d'adresse MP3 : elles expirent au bout d'un quart d'heure, l'app en demande une fraîche à la lecture.
 *
 * Un titre n'est retenu que si Deezer donne un extrait, dans cet ordre :
 *   1. même album de l'artiste (identifiants de scripts/sync-frise.config.json), même titre, durée proche ;
 *   2. même album, titre écrit autrement (« T-Max » / « T Max ») et même durée à 3 s près : listé dans le rapport ;
 *   3. recherche Deezer, mêmes règles que l'app ; 4. recherche, titre écrit autrement, même artiste, même durée : listé.
 * extraits-corriges.json (à la main) passe avant tout : même morceau, mais durée fausse dans MusicBrainz, autre montage ou titre trop
 * différent ; l'artiste et la présence d'un extrait y sont quand même contrôlés.
 * Sinon il est signalé : l'app essaiera encore Apple Music. Aucune correspondance devinée.
 * `--nouveaux` (utilisé par l'import) : seulement les albums dont aucun son n'a encore d'identifiant ; les autres ne bougent pas.
 * `--album <id>` : seulement les sons de ce disque qui n'en ont pas (des bonus ajoutés après coup) ; le rapport ne change pas.
 * Deezer répond selon le pays de la machine : une passe complète hors de France peut changer ou perdre des identifiants. */
import { readFile, writeFile } from 'node:fs/promises';
import { AL, S, artistIdsOf, artistNamesOf } from '../../src/data/index.js';
import { ALIAS_DEEZER } from '../../src/data/alias-deezer.js';
import { bare, closeEnough, credited, key, secs, spoken } from '../../src/lib/match.js';

const ICI = new URL('.', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('../../scripts/sync-frise.config.json', ICI), 'utf8')).artistes;

const corriges = JSON.parse(await readFile(new URL('extraits-corriges.json', ICI), 'utf8'));
const NOUVEAUX = process.argv.includes('--nouveaux');
const DISQUE = process.argv.includes('--album') ? process.argv[process.argv.indexOf('--album') + 1] : null;
const deja = NOUVEAUX || DISQUE ? (await import('../../src/data/extraits.js')).EXTRAITS : {};

// 8 demandes par seconde au plus (Deezer en accepte 50 en 5 s)
let prochain = 0;
const attendre = ms => new Promise(r => setTimeout(r, ms));
async function dz(chemin) {
  for (let essai = 0; essai < 8; essai++) {
    const t = Math.max(Date.now(), prochain);
    prochain = t + 125;
    await attendre(t - Date.now());
    try {
      const r = await fetch('https://api.deezer.com/' + chemin, { signal: AbortSignal.timeout(15000) });
      const j = await r.json();
      if (j.error?.code !== 4) return j; // 4 : quota dépassé
      await attendre(3000);
    } catch {
      await attendre(1500);
    }
  }
  throw new Error('Deezer injoignable : ' + chemin);
}
async function liste(chemin) {
  const tout = [];
  for (let index = 0; ; index += 100) {
    const j = await dz(`${chemin}${chemin.includes('?') ? '&' : '?'}limit=100&index=${index}`);
    if (j.error) throw new Error(`${chemin} : ${j.error.message}`);
    tout.push(...j.data);
    if (!j.next || !j.data.length) return tout;
  }
}

/** Ressemblance de deux titres, de 0 à 1 (distance d'édition). */
function proche(a, b) {
  if (!a || !b) return 0;
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let j = 1; j <= b.length; j++)
      n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    l = n;
  }
  return 1 - l[b.length] / Math.max(a.length, b.length);
}
/** Titre sans aucune mention d'invité, même hors parenthèses ; une autre version (remix, live…) ne ressemble à rien. */
const nu = t => bare(String(t).replace(/\s+(feat|ft)\.?\s.*$/i, ''));
const VERSION = /\b(remix|live|instrumental|acoustique|acoustic|a cappella|sped up|slowed|karaok|bonus)/i;
const autreVersion = (a, b) => VERSION.test(a) !== VERSION.test(b);
const ressemble = (s, x) => {
  const a = nu(s.t),
    b = nu(x.title),
    len = secs(s.d);
  return (
    !autreVersion(s.t, x.title) &&
    len > 0 &&
    Math.abs(len - x.duration) <= 3 &&
    // chiffres identiques : « Partie 1 » n'est pas « Partie 2 »
    (a.match(/\d+/g) || []).join() === (b.match(/\d+/g) || []).join() &&
    (proche(a, b) >= 0.7 || (Math.min(a.length, b.length) >= 5 && (a.includes(b) || b.includes(a))))
  );
};
const strict = (s, x) => bare(x.title) === bare(s.t) && closeEnough(secs(s.d), x.duration * 1000);
const parDuree = s => (a, b) => Math.abs(a.duration - secs(s.d)) - Math.abs(b.duration - secs(s.d));

// les disques venus de Deezer portent déjà l'identifiant de leurs titres dans celui de leurs sons
const reels = Object.entries(AL).filter(([, a]) => a.reel && !a.reel.deezer);
const albums = reels.filter(([ida, a]) =>
  DISQUE ? ida === DISQUE : !NOUVEAUX || a.tr.every(id => /^d/.test(id) || !deja[id])
);
if (DISQUE && !albums.length) throw new Error(`disque inconnu (ou venu de Deezer, déjà identifié) : ${DISQUE}`);
if (NOUVEAUX && !albums.length) {
  console.log('Aucun nouvel album : extraits et rapport inchangés.');
  process.exit(0);
}
const discographies = {};
for (const ar of new Set(albums.flatMap(([id]) => artistIdsOf(id)))) {
  if (cfg[ar]?.deezer) discographies[ar] = await liste(`artist/${cfg[ar].deezer}/albums`);
  else console.warn(`! ${ar} : pas d'identifiant Deezer dans sync-frise.config.json`);
}

const extraits = { ...deja },
  adaptes = [],
  main = [],
  sans = [];
let i = 0;
async function traiter([ida, a]) {
  const t = bare(a.t),
    // projet commun : Deezer peut le classer chez l'un ou l'autre
    noms = artistNamesOf(ida),
    memes = [
      ...new Map(
        artistIdsOf(ida)
          .flatMap(x => discographies[x] || [])
          .map(x => [x.id, x])
      ).values(),
    ].filter(x => {
      const b = bare(x.title);
      return (
        b === t || key(x.title) === key(a.t) || (t.length >= 5 && b.startsWith(t)) || (b.length >= 5 && t.startsWith(b))
      );
    });
  // le disque au titre exact d'abord : sans durée pour trancher, « Intro » ne doit pas venir d'un autre volume
  memes.sort((x, y) => (bare(y.title) === t) - (bare(x.title) === t));
  const pistes = [];
  for (const x of memes.slice(0, 6)) pistes.push(...(await liste(`album/${x.id}/tracks`)));
  for (const id of a.tr) {
    if (/^d/.test(id)) continue; // son venu de Deezer : son identifiant est dans l'id
    if (DISQUE && deja[id]) continue; // on ne complète que ce qui manque
    if (corriges[id]) {
      const y = await dz('track/' + corriges[id]);
      if (y.preview && (y.contributors || [y.artist]).some(c => noms.some(n => credited(c?.name, n)))) {
        extraits[id] = y.id;
        main.push([a, S[id], y]);
        continue;
      }
      console.warn(`! extraits-corriges.json : ${id} (${S[id].t}) ne convient plus`);
    }
    const s = S[id],
      memeSans = pistes.find(x => strict(s, x) && !x.preview);
    let x = pistes.filter(y => y.preview && strict(s, y)).sort(secs(s.d) ? parDuree(s) : () => 0)[0],
      adapte = false;
    if (!x && (x = pistes.filter(y => y.preview && ressemble(s, y)).sort(parDuree(s))[0])) adapte = true;
    if (!x) {
      const q = spoken(s.t).replace(/["«»“”]/g, ' ');
      const vus = [];
      // autre compte Deezer du même artiste : reconnu à son numéro, et seulement avec une durée pour trancher
      const alias = secs(s.d) ? artistIdsOf(ida).flatMap(x => ALIAS_DEEZER[x] || []) : [];
      const recherches = [
        ...noms.flatMap(n => [`artist:"${n}" track:"${q}"`, `${n} ${q}`]),
        ...alias.map(a => `${a.nom} ${q}`),
      ];
      for (const r of recherches) {
        const res = (await dz('search?limit=25&q=' + encodeURIComponent(r))).data || [];
        vus.push(
          ...res.filter(
            y => y.preview && (noms.some(n => credited(y.artist?.name, n)) || alias.some(a => y.artist?.id === a.id))
          )
        );
        x = vus.filter(y => strict(s, y)).find(y => bare(y.album?.title) === t) || vus.find(y => strict(s, y));
        if (x) break;
      }
      if (!x && (x = vus.filter(y => ressemble(s, y)).sort(parDuree(s))[0])) adapte = true;
    }
    if (x) {
      extraits[id] = x.id;
      if (adapte) adaptes.push([a, s, x]);
    } else
      sans.push([
        ida,
        a,
        id,
        s,
        memeSans
          ? 'sur Deezer, mais sans extrait'
          : memes.length
            ? 'titre absent de l’album Deezer'
            : 'album absent de Deezer',
      ]);
  }
}
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (i < albums.length) await traiter(albums[i++]);
  })
);

const total = reels.reduce((n, [, a]) => n + a.tr.filter(t => !/^d/.test(t)).length, 0);
const ordre = Object.fromEntries(
  Object.keys(S)
    .filter(id => extraits[id])
    .map(id => [id, extraits[id]])
);
await writeFile(
  new URL('../../src/data/extraits.js', ICI),
  `/* GÉNÉRÉ par tools/recensement/extraits.mjs (npm run recenser:extraits) : ne pas modifier à la main.
   Identifiant Deezer des sons des vrais albums, vérifié (artiste, titre, durée, extrait présent). L'adresse de l'extrait,
   qui expire, est demandée au moment de la lecture (lib/preview.js). Pour corriger un son : audioQuery dans medias.js. */
export const EXTRAITS = ${JSON.stringify(ordre)};
`
);
sans.sort((x, y) => x[1].ar.localeCompare(y[1].ar) || x[1].y - y[1].y);
for (const l of [adaptes, main]) l.sort((x, y) => x[0].ar.localeCompare(y[0].ar) || x[0].y - y[0].y);
const lignes = l =>
  l
    .map(
      ([a, s, x]) =>
        `- ${a.ar} · ${a.t} · « ${s.t} » (${s.d}) → « ${x.title} » (${Math.floor(x.duration / 60)}:${String(x.duration % 60).padStart(2, '0')}) https://www.deezer.com/track/${x.id}`
    )
    .join('\n');
// passe partielle : le rapport complet reste, les derniers albums traités s'ajoutent à la fin
const RAPPORT = new URL('extraits-rapport.md', ICI);
const SUITE = '\n## Derniers albums importés';
const avant = NOUVEAUX ? (await readFile(RAPPORT, 'utf8')).split(SUITE)[0] : '';
const neufs = albums.reduce((n, [, a]) => n + a.tr.filter(id => extraits[id]).length, 0);
const detail = `
## Sans extrait Deezer (${sans.length})

L'app essaie encore Apple Music à la lecture.

${sans.map(([, a, id, s, m]) => `- ${a.ar} · ${a.t} · ${s.t} (${s.d}) : ${m} \`${id}\``).join('\n')}

## Titre écrit autrement sur Deezer (${adaptes.length}), à relire

${lignes(adaptes)}

## Corrigés à la main (${main.length}, extraits-corriges.json)

${lignes(main)}
`;
if (DISQUE) {
  const ajoutes = albums[0][1].tr.filter(id => extraits[id] && !deja[id]);
  console.log(`${ajoutes.length} extrait(s) ajouté(s) : ${ajoutes.map(id => S[id].t).join(', ') || 'aucun'}`);
  for (const x of sans) console.log(`  – sans extrait : « ${x[3].t} » (${x[4]})`);
  process.exit(0);
}
await writeFile(
  RAPPORT,
  NOUVEAUX
    ? `${avant}${SUITE}\n\n${albums.length} album(s), ${neufs} son(s) avec extrait.\n${detail.replace(/^## /gm, '### ')}`
    : `# Extraits Deezer : rapport (généré)\n\n${Object.keys(ordre).length} sons sur ${total} ont un extrait Deezer vérifié.\n${detail}`
);
console.log(
  `${Object.keys(ordre).length}/${total} sons avec un extrait Deezer · ${adaptes.length} au titre écrit autrement · ${main.length} corrigés à la main · ${sans.length} sans extrait`
);
console.log('→ src/data/extraits.js, tools/recensement/extraits-rapport.md');
