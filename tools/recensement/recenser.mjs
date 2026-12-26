#!/usr/bin/env node
/*
 * Prototype de recensement d'artistes et d'albums. N'écrit RIEN dans src/ : c'est vers-catalogue.mjs qui génère le catalogue.
 *
 *   npm run recenser                          # les artistes de artistes.json
 *   npm run recenser -- --artiste "IAM"       # un seul artiste (répétable)
 *   npm run recenser -- --nouveaux            # seulement ceux qui n'ont pas encore de fichier dans sortie/ (reprise après une panne)
 *   npm run recenser -- --max-albums 4        # 8 albums par artiste par défaut
 *   npm run recenser -- --refresh             # ignore le cache et réinterroge les API
 *
 * artistes.json : { nom, mbid (conseillé : évite les homonymes), albums: [titres choisis],
 *   bio: { texte, source, licence } (facultatif : bio écrite à la main d'après une source, elle passe devant la bio lue) }.
 * Un album peut s'écrire { titre, date } : date de sortie vérifiée, quand celle de MusicBrainz est fausse ; ou
 * { titre, edition } : identifiant MusicBrainz de l'édition à prendre quand la plus ancienne a des titres
 * bonus ou pas de durées ; `ajouts: { edition, titres }` met à la suite quelques titres pris dans une autre édition (des
 * bonus), sans toucher aux autres. Sans `albums`, on prend les plus
 * anciens. Un titre demandé et absent de MusicBrainz est signalé (`albums_introuvables`), jamais inventé ni remplacé.
 * Les compilations sont écartées, sauf si leur titre est demandé.
 *
 * `{ titre, complement: <id d’album Deezer> }` désigne le même disque sur Deezer : on en prend la pochette que Cover Art
 * Archive n’a pas et les durées que MusicBrainz ne donne pas (`completer`, discographie-deezer.mjs).
 * `{ titre, deezerSeul: <id d’album Deezer> }` ajoute un disque absent de MusicBrainz, lu entièrement sur Deezer ; avec
 * `ajouts: { deezer: <id d’album>, titres }`, quelques titres d’une autre parution sont mis à la suite.
 *
 * `wikidata: 'Q…'` : la fiche de l’artiste quand MusicBrainz ne la relie pas (bio, photo).
 *
 * Repli Deezer : un artiste absent de MusicBrainz, ou qui n'y a ni album ni EP, est lu sur api.deezer.com
 * (discographie-deezer.mjs : albums, EP, singles et compilations). `deezer: <id>` lève un homonyme ; `source: 'deezer'`
 * force le repli, et sans `mbid` MusicBrainz n'est alors pas consulté du tout. `editions: [<id d’album Deezer>]` prend
 * cette réédition à la place de la première sortie de même titre (à sa date d'origine). Une fois recensé ainsi, un artiste le reste : changer de source changerait les identifiants de ses sons.
 *
 * Sources (toutes gratuites, sans clé) :
 *   - MusicBrainz           : artistes, albums, pistes, genres (données libres, 1 requête / seconde)
 *   - Deezer                : en repli, discographie des artistes que MusicBrainz n'a pas
 *   - Cover Art Archive     : adresses des pochettes (on ne les télécharge pas)
 *   - Wikidata + Wikipedia  : court résumé de l'artiste (texte CC BY-SA : on garde la source et la licence)
 * Aucune IA ici : tout vient des sources. Les punchlines ne se recensent pas (jamais de paroles).
 * Résultat : tools/recensement/sortie/<artiste>.json + index.json, à relire avant tout usage.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { completer, discographieDeezer, disqueDeezer, dureeMs } from './discographie-deezer.mjs';
import { deezer } from '../../scripts/sync-frise.mjs';
import { pochetteRepond } from './pochette.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SORTIE = join(HERE, 'sortie');
const CACHE = join(HERE, '.cache');
// MusicBrainz demande une identification du client. MB_CONTACT (ton e-mail ou ton site) est facultatif : rien n'est
// envoyé que tu n'aies toi-même mis dans cette variable.
const UA = `Punchboard-prototype/0.1 ( ${process.env.MB_CONTACT || 'prototype local'} )`;
const MB = 'https://musicbrainz.org/ws/2';
// types secondaires qu'on écarte d'une discographie « studio » (on garde Mixtape/Street : c'est du rap)
const EXCLUS = new Set([
  'Live',
  'Compilation',
  'Remix',
  'DJ-mix',
  'Soundtrack',
  'Demo',
  'Spokenword',
  'Interview',
  'Audiobook',
  'Audio drama',
  'Field recording',
]);

/* ---------- arguments ---------- */
const args = process.argv.slice(2);
const opt = (nom, def) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : def;
};
const MAX_ALBUMS = Math.max(1, parseInt(opt('--max-albums', '8'), 10) || 8);
const REFRESH = args.includes('--refresh');
const NOUVEAUX = args.includes('--nouveaux');
const artistesCli = args.flatMap((a, i) => (a === '--artiste' && args[i + 1] ? [{ nom: args[i + 1] }] : []));

/* ---------- réseau : cache disque, cadence, nouvelles tentatives ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
let dernierMb = 0;

async function cadence(url) {
  if (!url.startsWith(MB)) return sleep(150);
  const attente = dernierMb + 1100 - Date.now(); // MusicBrainz : 1 requête par seconde au plus
  if (attente > 0) await sleep(attente);
  dernierMb = Date.now();
}

/** GET avec cache. `texte` : renvoie le JSON déjà décodé. Réessaie si le serveur est en erreur (5xx) ou limite (429). */
async function get(url) {
  const fichier = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json');
  if (!REFRESH) {
    try {
      return JSON.parse(await readFile(fichier, 'utf8'));
    } catch {
      /* pas en cache */
    }
  }
  const attentes = [3000, 8000, 20000, 45000];
  for (let essai = 0; ; essai++) {
    await cadence(url);
    let res;
    try {
      res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    } catch (e) {
      if (essai >= attentes.length) throw new Error(`réseau : ${e.message} (${url})`);
      await sleep(attentes[essai]);
      continue;
    }
    if (res.ok) {
      const json = await res.json();
      await mkdir(CACHE, { recursive: true });
      await writeFile(fichier, JSON.stringify(json));
      return json;
    }
    if ((res.status >= 500 || res.status === 429) && essai < attentes.length) {
      console.log(`  … serveur occupé (${res.status}), nouvel essai dans ${attentes[essai] / 1000} s`);
      await sleep(attentes[essai]);
      continue;
    }
    throw new Error(`HTTP ${res.status} (${url})`);
  }
}

const mb = (chemin, params) => get(`${MB}/${chemin}?${new URLSearchParams({ fmt: 'json', ...params })}`);

/** La pochette existe-t-elle ? (requête HEAD, mise en cache) */
async function pochetteExiste(url) {
  const fichier = join(
    CACHE,
    createHash('sha1')
      .update('HEAD ' + url)
      .digest('hex') + '.json'
  );
  if (!REFRESH) {
    try {
      return JSON.parse(await readFile(fichier, 'utf8')).ok;
    } catch {
      /* pas en cache */
    }
  }
  await sleep(150);
  const ok = await pochetteRepond(url, { ua: UA });
  // « inconnu » n'est pas mis en cache : le prochain passage redemandera
  if (ok !== null) {
    await mkdir(CACHE, { recursive: true });
    await writeFile(fichier, JSON.stringify({ ok }));
  }
  return ok;
}

/* ---------- nettoyage (règles simples, sans IA) ---------- */
/** Clé de comparaison : sans accents, casse, ponctuation. */
const cle = s =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/** Texte propre : apostrophes typographiques, espaces simples. */
const propre = s =>
  String(s || '')
    .replace(/['`´]/g, '’')
    .replace(/\s+/g, ' ')
    .trim();
const slug = s => cle(s).replace(/ /g, '-');
const annee = d => (d && /^\d{4}/.test(d) ? parseInt(d.slice(0, 4), 10) : null);

/** Crédit MusicBrainz (« artist-credit ») : [{ nom, mbid }]. */
const credit = ac => (ac || []).filter(c => c.artist?.id).map(c => ({ nom: propre(c.artist.name), mbid: c.artist.id }));

/* ---------- une étape par source ---------- */
async function trouverArtiste({ nom, mbid }) {
  if (mbid) return { id: mbid, alternatives: [] };
  const rep = await mb('artist', { query: `artist:"${nom.replace(/"/g, '')}"`, limit: 6 });
  // à nom égal, un artiste français ou belge d'abord
  const local = a => (['FR', 'BE'].includes(a.country) ? 0 : 1);
  const exacts = (rep.artists || [])
    .filter(a => cle(a.name) === cle(nom) && a.score >= 90)
    .sort((a, b) => local(a) - local(b));
  if (!exacts.length) {
    const proches = (rep.artists || []).map(
      a => `${a.name} (${a.country || '?'}, ${a.disambiguation || 'sans précision'})`
    );
    return {
      id: null,
      inconnu: `aucun artiste au nom exact « ${nom} ». Proches : ${proches.join(' ; ') || 'aucun'}`,
    };
  }
  const alternatives = exacts
    .slice(1)
    .map(a => ({ mbid: a.id, pays: a.country || null, precision: a.disambiguation || null }));
  return { id: exacts[0].id, alternatives };
}

async function resume(relations) {
  const q = (relations || [])
    .find(r => r.type === 'wikidata')
    ?.url?.resource?.split('/')
    .pop();
  if (!q) return null;
  const wd = await get(`https://www.wikidata.org/wiki/Special:EntityData/${q}.json`);
  const liens = wd.entities?.[q]?.sitelinks || {};
  for (const [wiki, lang] of [
    ['frwiki', 'fr'],
    ['enwiki', 'en'],
  ]) {
    const titre = liens[wiki]?.title;
    if (!titre) continue;
    const page = await get(
      `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titre.replace(/ /g, '_'))}`
    );
    if (page.type !== 'standard' || !page.extract) continue; // homonymie ou page vide : on n'invente rien
    return {
      texte: propre(page.extract).replace(/,(\s*,)+/g, ','), // virgules laissées par un passage retiré du résumé
      langue: lang,
      source: page.content_urls?.desktop?.page || null,
      licence: 'CC BY-SA 4.0',
    };
  }
  return null;
}

/** `voulus` : clés des titres demandés dans artistes.json. Un disque classé « compilation » n'est pris que s'il en fait
 *  partie (les « Album gratuit » de Jul sont des albums inédits, que MusicBrainz range ainsi). */
async function albumsDe(mbid, voulus) {
  const rep = await mb('release-group', { artist: mbid, type: 'album|ep', limit: 100, inc: 'artist-credits' });
  const ecarte = g =>
    (g['secondary-types'] || []).some(t => EXCLUS.has(t) && !(t === 'Compilation' && voulus.has(cle(g.title))));
  const gardes = (rep['release-groups'] || []).filter(g => ['Album', 'EP'].includes(g['primary-type']) && !ecarte(g));
  const parTitre = new Map(); // doublons de titre : on garde la première sortie
  for (const g of gardes.sort((a, b) =>
    (a['first-release-date'] || '9999').localeCompare(b['first-release-date'] || '9999')
  )) {
    if (!parTitre.has(cle(g.title))) parTitre.set(cle(g.title), g);
  }
  return [...parTitre.values()];
}

/** Albums demandés par leur titre : { gardes, manquants: [{ titre, proches }] }. */
function choisir(tous, titres) {
  const gardes = [],
    manquants = [];
  for (const x of titres) {
    const { titre: t, edition, date, ajouts, complement } = typeof x === 'string' ? { titre: x } : x;
    const g = tous.find(y => cle(y.title) === cle(t));
    if (g) gardes.push({ ...g, edition, ajouts, complement, 'first-release-date': date || g['first-release-date'] });
    else manquants.push({ titre: t, proches: tous.map(x => `${x.title} (${annee(x['first-release-date']) || '?'})`) });
  }
  return { gardes, manquants };
}

/** Date complète pour trier : « 2017 » passe après « 2017-03-03 ». */
const tri = d => (d ? (d + '-99-99').slice(0, 10) : '9999');
/** Support vidéo (DVD bonus) : ses pistes ne font pas partie de l'album. */
const video = m => /dvd|blu-?ray|video|vhs/i.test(m.format || '');

async function detailAlbum(g) {
  const rel = await mb('release', { 'release-group': g.id, status: 'official', inc: 'media', limit: 100 });
  const releases = (rel.releases || []).sort((a, b) => tri(a.date).localeCompare(tri(b.date)));
  // l'édition la plus ancienne = l'originale (pas la deluxe), sauf choix explicite dans artistes.json
  const choix = g.edition ? releases.find(x => x.id === g.edition) : releases[0];
  if (g.edition && !choix) throw new Error(`« ${g.title} » : édition ${g.edition} introuvable`);
  // plusieurs artistes : ceux du disque, et ceux d'un titre quand il en crédite un de plus (vers-catalogue.mjs les relie)
  const duDisque = credit(g['artist-credit']);
  const pistesDe = async edition => {
    const det = await mb(`release/${edition}`, { inc: 'recordings+artist-credits' });
    const disques = (det.media || []).filter(m => !video(m));
    return disques.flatMap(m =>
      (m.tracks || []).map(t => {
        const c = credit(t['artist-credit'] || t.recording?.['artist-credit']);
        const plus = c.some(x => !duDisque.some(y => y.mbid === x.mbid));
        return {
          disque: disques.length > 1 ? m.position : undefined,
          n: parseInt(t.number, 10) || t.position,
          titre: propre(t.title),
          duree: dureeMs(t.length),
          duree_ms: t.length || null,
          mbid: t.recording?.id || null,
          ...(plus && c.length > 1 ? { artistes: c } : {}),
        };
      })
    );
  };
  const titres = choix ? await pistesDe(choix.id) : [];
  const base = `https://coverartarchive.org/release-group/${g.id}`;
  const album = {
    titre: propre(g.title),
    mbid: g.id,
    ...(duDisque.length > 1 ? { artistes: duDisque } : {}),
    type: (g['secondary-types'] || []).includes('Mixtape/Street') ? 'Mixtape' : g['primary-type'],
    date: g['first-release-date'] || null,
    annee: annee(g['first-release-date']),
    edition_utilisee: choix ? { mbid: choix.id, date: choix.date || null, pays: choix.country || null } : null,
    // nombre de titres de chaque édition officielle, pour repérer une édition choisie incomplète ou augmentée
    editions: releases.map(x => ({
      date: x.date || null,
      pays: x.country || null,
      titres: (x.media || []).filter(m => !video(m)).reduce((n, m) => n + (m['track-count'] || 0), 0),
      precision: x.disambiguation || undefined,
    })),
    pochette: {
      url_250: `${base}/front-250`,
      url_500: `${base}/front-500`,
      existe: await pochetteExiste(`${base}/front-250`),
    },
    titres,
  };
  let fait = album;
  if (g.complement) {
    const id = Number(g.complement);
    const pistes = (await deezer(`album/${id}/tracks?limit=500`)).data || [];
    fait = completer(album, { ...(await deezer(`album/${id}`)), pistes });
  }
  // après le contrôle « même disque » : une réédition peut apporter plus de titres que l'édition Deezer de départ n'en a
  if (g.ajouts) {
    const autre = await pistesDe(g.ajouts.edition);
    for (const voulu of g.ajouts.titres) {
      const t = autre.find(x => cle(x.titre) === cle(voulu));
      if (!t) throw new Error(`« ${g.title} » : « ${voulu} » introuvable dans l'édition ${g.ajouts.edition}`);
      fait.titres.push({ ...t, disque: undefined, n: fait.titres.length + 1 });
    }
  }
  return fait;
}

/** Identifiant Deezer d'un artiste déjà recensé ainsi, sinon null : il garde la même source et le même compte. */
async function dejaDeezer(id) {
  try {
    return JSON.parse(await readFile(join(SORTIE, id + '.json'), 'utf8')).deezer || null;
  } catch {
    return null; // jamais recensé
  }
}
const bioEcrite = ({ bio }) => bio && { texte: bio.texte, langue: 'fr', source: bio.source, licence: bio.licence };

/** Discographie Deezer d'une entrée ; rien de trouvé = erreur, jamais un artiste sans disque. */
async function repliDeezer(entree, nom, raison) {
  console.log(`  ${raison} : discographie lue sur Deezer`);
  const d = await discographieDeezer({ ...entree, nom });
  if (!d?.albums.length) throw new Error(`${raison}, et rien à prendre sur Deezer`);
  if (d.autres.length)
    console.log(
      `  ⚠ ${d.autres.length} homonyme(s) sur Deezer : ${d.autres.map(x => `${x.deezer} (${x.fans} fans)`).join(', ')}. Pris : ${d.id}`
    );
  for (const x of d.ecartees) console.log(`  – laissé de côté : « ${x.titre} » (${x.date}), ${x.raison}`);
  return d;
}

async function recenser(entree) {
  // Deezer imposé sans identifiant MusicBrainz : on ne l'y cherche pas par son nom, un homonyme y prêterait à l'artiste
  // son pays, ses genres et sa fiche
  const { id, alternatives, inconnu } =
    entree.source === 'deezer' && !entree.mbid
      ? { id: null, inconnu: 'source Deezer demandée' }
      : await trouverArtiste(entree);
  if (!id) {
    const d = await repliDeezer(
      { ...entree, deezer: entree.deezer || (await dejaDeezer(slug(entree.nom))) },
      entree.nom,
      inconnu
    );
    return {
      id: slug(d.nom),
      nom: d.nom,
      mbid: null,
      deezer: d.id,
      type: null,
      pays: null,
      zone: null,
      debut: null,
      fin: null,
      genres: [],
      bio: bioEcrite(entree) || null,
      albums: d.albums,
      albums_au_total: d.albums.length,
      ...(d.introuvables.length ? { albums_introuvables: d.introuvables.map(titre => ({ titre, proches: [] })) } : {}),
      alternatives_homonymes: [],
      sources: ['Deezer'],
      recupere_le: new Date().toISOString(),
    };
  }
  const a = await mb(`artist/${id}`, { inc: 'url-rels+genres' });
  const tous = await albumsDe(id, new Set((entree.albums || []).map(x => cle(typeof x === 'string' ? x : x.titre))));
  const ancien = await dejaDeezer(slug(a.name));
  const fige = entree.source === 'deezer' || !!ancien;
  let albums = [],
    manquants = [],
    repli = null;
  if (!tous.length || fige) {
    repli = await repliDeezer(
      { ...entree, deezer: entree.deezer || ancien },
      propre(a.name),
      fige ? 'discographie suivie sur Deezer' : 'ni album ni EP sur MusicBrainz'
    );
    albums = repli.albums;
    manquants = repli.introuvables.map(titre => ({ titre, proches: [] }));
  } else {
    const seulsDeezer = (entree.albums || []).filter(x => x.deezerSeul); // disques que MusicBrainz n'a pas
    const choix = entree.albums
      ? choisir(
          tous,
          entree.albums.filter(x => !x.deezerSeul)
        )
      : { gardes: tous.slice(0, MAX_ALBUMS), manquants: [] };
    manquants = choix.manquants;
    for (const g of choix.gardes) albums.push(await detailAlbum(g));
    for (const x of seulsDeezer) albums.push(await disqueDeezer(x.deezerSeul, propre(a.name), x.ajouts));
  }
  return {
    id: slug(a.name),
    nom: propre(a.name),
    mbid: id,
    ...(repli ? { deezer: repli.id } : {}),
    type: a.type || null,
    pays: a.country || null,
    zone: a.area?.name || null,
    debut: a['life-span']?.begin || null,
    fin: a['life-span']?.ended ? a['life-span'].end || 'oui' : null,
    genres: (a.genres || [])
      .sort((x, y) => y.count - x.count)
      .slice(0, 5)
      .map(g => g.name),
    // la bio est un plus : un refus de Wikipédia (limite de débit) ne fait pas perdre l'artiste, relancer la reprend
    bio:
      bioEcrite(entree) ||
      // `wikidata: 'Q…'` : la fiche que MusicBrainz ne relie pas, vérifiée à la main
      (await resume([
        ...(entree.wikidata
          ? [{ type: 'wikidata', url: { resource: 'https://www.wikidata.org/wiki/' + entree.wikidata } }]
          : []),
        ...(a.relations || []),
      ]).catch(e => {
        console.log(`  ! bio non lue (${e.message}) : relance plus tard pour la reprendre`);
        return null;
      })),
    albums,
    albums_au_total: repli ? albums.length : tous.length,
    ...(manquants.length ? { albums_introuvables: manquants } : {}),
    alternatives_homonymes: alternatives,
    sources: repli ? ['MusicBrainz', 'Deezer'] : ['MusicBrainz', 'Cover Art Archive', 'Wikidata', 'Wikipedia'],
    recupere_le: new Date().toISOString(),
  };
}

/* ---------- lancement ---------- */
const tousArtistes = JSON.parse(await readFile(join(HERE, 'artistes.json'), 'utf8'));
// --artiste reprend l'entrée d'artistes.json si elle existe (identifiant et albums choisis)
const liste = artistesCli.length
  ? artistesCli.map(a => tousArtistes.find(x => cle(x.nom) === cle(a.nom)) || a)
  : tousArtistes;
await mkdir(SORTIE, { recursive: true });
const index = [];
const deja = new Set((await readdir(SORTIE)).map(f => f.replace(/\.json$/, '')));
for (const entree of liste) {
  if (NOUVEAUX && deja.has(slug(entree.nom))) continue;
  console.log(`\n● ${entree.nom}`);
  try {
    const r = await recenser(entree);
    await writeFile(join(SORTIE, r.id + '.json'), JSON.stringify(r, null, 2) + '\n');
    index.push({
      id: r.id,
      nom: r.nom,
      mbid: r.mbid,
      albums: r.albums.length,
      titres: r.albums.reduce((n, x) => n + x.titres.length, 0),
    });
    console.log(`  ${r.type || '?'} · ${r.pays || '?'} · ${r.genres.join(', ') || 'genres inconnus'}`);
    console.log(`  bio : ${r.bio ? r.bio.texte.slice(0, 140) + '…' : 'aucune (rien trouvé, rien inventé)'}`);
    if (r.alternatives_homonymes.length)
      console.log(
        `  ⚠ ${r.alternatives_homonymes.length} homonyme(s) : vérifie le choix (mbid à fixer dans artistes.json)`
      );
    console.log(`  albums : ${r.albums.length} sur ${r.albums_au_total}`);
    for (const x of r.albums_introuvables || [])
      console.log(`  ✗ introuvable : « ${x.titre} ». Sur MusicBrainz : ${x.proches.join(' ; ')}`);
    for (const al of r.albums) {
      console.log(
        `   ${al.annee || '????'} · ${al.titre} (${al.type}) · ${al.titres.length} titres · pochette ${al.pochette.existe === null ? '?' : al.pochette.existe ? 'oui' : 'non'}`
      );
    }
  } catch (e) {
    console.log(`  ✗ ${e.message}`);
    index.push({ nom: entree.nom, erreur: e.message });
  }
}
// l'index résume tous les artistes déjà recensés : un lancement sur un seul artiste ne doit pas effacer les autres
let ancien = [];
try {
  ancien = JSON.parse(await readFile(join(SORTIE, 'index.json'), 'utf8')).artistes.filter(a => a.id);
} catch {
  /* premier lancement */
}
const fusion = [...ancien.filter(a => !index.some(n => n.id === a.id)), ...index.filter(n => n.id)];
await writeFile(
  join(SORTIE, 'index.json'),
  JSON.stringify({ genere_le: new Date().toISOString(), artistes: fusion }, null, 2) + '\n'
);
console.log(`\nFichiers écrits dans ${SORTIE}`);
