#!/usr/bin/env node
/*
 * Nouveautés des vrais artistes de Verso : albums, EP et singles récents (API publique Deezer) et certifications récentes (SNEP).
 * Écrit seulement src/data/sync-auto.js (généré) : les données saisies à la main et recense.js ne sont jamais touchées.
 * Propose aussi de nouveaux artistes de rap français dans le rapport, sans jamais les ajouter au catalogue ; ceux déjà
 * proposés sont notés dans scripts/artistes-suggeres.json (généré) pour ne pas revenir chaque semaine.
 *
 *   npm run sync:frise -- --dry-run                 # montre ce qui serait ajouté, n'écrit rien
 *   npm run sync:frise                              # ajoute, puis lance `npm run verifier` (échec = fichier remis comme avant)
 *   … --depuis 2026-01-01                           # remonte plus loin que la fenêtre de 60 jours
 *   … --artiste jul                                 # un seul artiste
 *   … --source deezer | snep | artistes             # une seule source (artistes : seulement les suggestions)
 *   … --rapport fichier.md                          # écrit aussi le résumé dans un fichier (corps de la pull request)
 *
 * Règles : on ajoute, on ne modifie ni ne supprime rien (seule une certification peut monter). Une source en panne ou qui a
 * changé de format est ignorée, avec un avertissement. Réglages et identifiants : scripts/sync-frise.config.json
 * (`ignorer` : clés à ne plus proposer, par exemple "deezer:123456" pour un disque ou "artiste:123" pour un artiste).
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CERTIFS } from '../src/lib/certif.js';
import { slug } from '../src/lib/slug.js';
import { PALETTE, hash, pochette } from '../tools/recensement/pochette.mjs';

const RACINE = new URL('..', import.meta.url);
const CIBLE = new URL('src/data/sync-auto.js', RACINE);
const SUGGERES = new URL('scripts/artistes-suggeres.json', RACINE);
export const SNEP_URL = 'https://snepmusique.com/les-certifications/';
const CLIENT = { 'User-Agent': 'sync-frise/1.0 (script hebdomadaire, une page par artiste)' };
const PAUSE = { deezer: 150, snep: 2500 }; // ms entre deux requêtes
const GENRE_RAP = 116; // « Rap/Hip Hop » sur Deezer
const PAGES_SNEP = 5; // par artiste, au plus
const RANGS = Object.keys(CERTIFS).slice(1); // de « or » au plus haut

/* ---------- outils purs (testés par sync-frise.test.mjs) ---------- */

/** Texte venu de l'extérieur : une ligne, sans caractère de contrôle, longueur bornée. */
export const texte = (v, max = 200) =>
  String(v ?? '')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Titre sans « (feat. …) » ni mention d'édition : deux éditions d'un même disque ont la même base. */
export const base = t =>
  slug(
    texte(t)
      .replace(/[([]\s*(feat|ft|avec|with)\b[^)\]]*[)\]]/gi, '')
      .replace(
        /[([][^)\]]*(edition|édition|réédition|deluxe|bonus|version|remaster|anniversaire|anniversary|explicit)[^)\]]*[)\]]/gi,
        ''
      )
      .replace(/\s+[-–:]\s+[^-–:]*(edition|édition|réédition|deluxe|remaster|anniversaire|anniversary)[^-–:]*$/i, '')
  );
const EDITION = t => base(t) !== slug(texte(t).replace(/[([]\s*(feat|ft|avec|with)\b[^)\]]*[)\]]/gi, ''));
export const DERIVE =
  /\b(instrumentals?|karaok[eé]|sped up|slowed|live|remix(es)?|radio edit|a ?cappella|acoustique|commentaires?)\b/i;

export const dateValide = d => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
  const t = new Date(d + 'T00:00:00Z');
  return !Number.isNaN(+t) && t.toISOString().slice(0, 10) === d;
};
const dateFr = d => {
  const iso = String(d || '')
    .trim()
    .split('/')
    .reverse()
    .join('-');
  return dateValide(iso) ? iso : null;
};
const jourFr = d =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** « Double Platine », « icon-triple-diamant »… → clé de CERTIFS, ou null si le niveau est inconnu de Verso. */
export const niveau = v => {
  const k = slug(texte(v));
  return RANGS.includes(k) ? k : null;
};

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', eacute: 'é' };
const decode = s =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENTITES[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
  });
const champ = (bloc, classe) => {
  const m = bloc.match(new RegExp(`<div class="${classe}[^"]*"[^>]*>([\\s\\S]*?)</div>`));
  return m ? texte(decode(m[1].replace(/<[^>]+>/g, ' '))) : '';
};

/**
 * Lit une page de résultats du SNEP. Lève une erreur si la page ne ressemble plus à ce qu'on connaît : mieux vaut ne rien
 * ajouter que d'ajouter une donnée mal lue. Un niveau inconnu de Verso n'est pas une erreur (`niveau: null`, signalé).
 */
export function lireSnep(html) {
  const blocs = String(html)
    .split(/<div class="certification"/)
    .slice(1);
  if (!blocs.length) throw new Error('aucune certification reconnue sur la page (format changé ?)');
  const lignes = blocs.map(b => {
    const dates = Object.fromEntries(
      [...b.matchAll(/<div class="date">\s*<span>([^<]*)<\/span>\s*([^<]*)<\/div>/g)].map(m => [
        slug(decode(m[1])),
        m[2],
      ])
    );
    return {
      type: { albums: 'album', singles: 'single' }[slug(champ(b, 'categorie'))] || null, // « Vidéos » : hors sujet
      categorie: champ(b, 'categorie'),
      titre: champ(b, 'titre'),
      artiste: champ(b, 'artiste'),
      brut: champ(b, 'certif '),
      niveau: niveau(champ(b, 'certif ')),
      sortie: dateFr(dates['date-de-sortie']),
      constat: dateFr(dates['date-de-constat']),
    };
  });
  const bonnes = lignes.filter(l => l.categorie && l.titre && l.artiste && l.brut && l.constat);
  if (bonnes.length < lignes.length * 0.8)
    throw new Error(
      `${lignes.length - bonnes.length} certification(s) illisible(s) sur ${lignes.length} (format changé ?)`
    );
  return bonnes;
}

/** L'artiste est-il un des interprètes principaux (avant « feat. ») ? « ROBIN SCHULZ » n'est pas « SCH ». */
export const estInterprete = (credit, noms) =>
  texte(credit)
    .split(/\s(?:feat|ft)\b\.?/i)[0]
    .split(/\s*(?:,|&|\/|\+|\bet\b|\bx\b)\s*/i)
    .some(n => noms.some(m => slug(m) === slug(n))) || noms.some(m => slug(m) === slug(credit));

/** Carte de frise d'une certification ; le titre est raccourci pour tenir dans les 45 caractères contrôlés par verifier. */
export function carteCertif({ type, titre, niveau: n, constat, sortie }, src, cle) {
  const nom =
    { or: 'd’or', 'double-or': 'double or', platine: 'de platine', diamant: 'de diamant' }[n] || n.replace('-', ' ');
  const long = `${type === 'album' ? 'disque' : 'single'} ${nom}`;
  const fin = `« ${titre} » ${long}`.length <= 45 ? long : CERTIFS[n].toLowerCase();
  const place = 45 - fin.length - 5;
  const court = titre.length > place ? titre.slice(0, place - 1).trimEnd() + '…' : titre;
  return {
    date: constat,
    k: 'certif',
    certification: n,
    t: `« ${court} » ${fin}`,
    d:
      sortie && sortie < constat ? `Sortie le ${jourFr(sortie)}. Date de constat du SNEP.` : 'Date de constat du SNEP.',
    src,
    cle,
  };
}

/** Parmi les parutions Deezer d'un artiste, celles qui sont vraiment nouvelles. `connus` : bases de titres déjà sur Verso. */
export function trierParutions(liste, { depuis, jusqua, connus, vus }) {
  const gardees = [],
    ecartees = [];
  const prises = new Map();
  const recentes = liste
    .filter(p => ['album', 'ep', 'single'].includes(p.record_type) && dateValide(p.release_date))
    .filter(p => p.release_date >= depuis && p.release_date <= jusqua && !vus.has('deezer:' + p.id))
    .sort((a, b) => a.release_date.localeCompare(b.release_date) || EDITION(a.title) - EDITION(b.title) || a.id - b.id);
  for (const p of recentes) {
    const b = base(p.title);
    const genre = p.record_type === 'single' ? 'single' : 'album';
    const jumeau = `${genre}|${b}`;
    let raison = '';
    if (!b) raison = 'titre illisible';
    else if (DERIVE.test(p.title)) raison = 'version dérivée (live, remix, instrumental…)';
    else if (connus.has(jumeau)) raison = 'déjà sur Verso';
    else if (prises.has(jumeau)) raison = `doublon de ${prises.get(jumeau)}`;
    else if (
      liste.some(
        q =>
          q.id !== p.id &&
          dateValide(q.release_date) &&
          q.release_date < depuis &&
          base(q.title) === b &&
          (q.record_type === 'single') === (genre === 'single')
      )
    )
      raison = 'réédition d’un titre plus ancien';
    if (raison) ecartees.push({ ...p, raison });
    else {
      prises.set(jumeau, p.id);
      gardees.push(p);
    }
  }
  return { gardees, ecartees };
}

/** Ce single est-il un titre d'un album synchronisé sorti à 3 jours près ? */
export const extraitDe = (titre, date, album, sons) =>
  !!album.sortie &&
  Math.abs(new Date(date) - new Date(album.sortie)) <= 3 * 864e5 &&
  album.tr.some(t => sons[t] && base(sons[t].t) === base(titre));

/** Son visé par une certification. Plusieurs sons du même titre (« Outro ») : la date de sortie tranche, sinon personne. */
export const choisirSon = (candidats, sortie) => {
  if (candidats.length < 2) return candidats[0];
  const proches = candidats.filter(
    c => c.sortie && sortie && Math.abs(new Date(c.sortie) - new Date(sortie)) <= 7 * 864e5
  );
  return proches.length === 1 ? proches[0] : undefined;
};

/** Artistes à examiner : pas encore sur Verso, ni refusés, ni déjà proposés, assez suivis ; les plus suivis d'abord. */
export const trierCandidats = (liste, { ids, noms, vus, fansMin }) =>
  [...new Map(liste.map(a => [a.id, a])).values()]
    .filter(a => Number.isInteger(a.id) && slug(texte(a.name)) && a.nb_fan >= fansMin)
    .filter(a => !ids.has(a.id) && !noms.has(slug(texte(a.name))) && !vus.has('artiste:' + a.id))
    .sort((a, b) => b.nb_fan - a.nb_fan || a.id - b.id);

/** Albums et EP parus dans la période, du plus récent au plus ancien, sans les singles, versions dérivées ni rééditions anniversaire. */
export const disquesRecents = (liste, { depuis, jusqua }) =>
  liste
    .filter(p => ['album', 'ep'].includes(p.record_type) && dateValide(p.release_date))
    .filter(p => !DERIVE.test(p.title) && !/anniversa(ry|ire)|r[ée]{1,2}dition/i.test(p.title))
    .filter(p => p.release_date >= depuis && p.release_date <= jusqua)
    .sort((a, b) => b.release_date.localeCompare(a.release_date) || b.id - a.id);

/** Section « Nouveaux artistes suggérés » du rapport. Les noms viennent de l'extérieur : ils ne doivent pas casser le tableau. */
export const tableauArtistes = l => {
  if (!l.length) return '';
  const cellule = s => texte(s, 80).replace(/[\\|[\]*_~]/g, '\\$&');
  return (
    `\n### Nouveaux artistes suggérés (${l.length})\n\n` +
    'Rien n’est ajouté au catalogue : dis lesquels tu veux intégrer. Chacun n’est proposé qu’une fois.\n\n' +
    '| Artiste | ID Deezer | Fans | Dernier album ou EP | Sortie |\n| --- | --- | ---: | --- | --- |\n' +
    l
      .map(
        a =>
          `| [${cellule(a.nom)}](https://www.deezer.com/artist/${a.id}) | ${a.id} | ${a.fans.toLocaleString('fr-FR')} | ` +
          `[${cellule(a.disque)}](https://www.deezer.com/album/${a.album})${a.ep ? ' (EP)' : ''} | ${jourFr(a.sortie)} |\n`
      )
      .join('')
  );
};

/* ---------- réseau ---------- */

const attendre = ms => new Promise(r => setTimeout(r, ms));
export async function lire(url, pause, client = CLIENT) {
  let erreur;
  for (let essai = 0; essai < 3; essai++) {
    await attendre(pause * (1 + essai * 4));
    try {
      const r = await fetch(url, { headers: client, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.text();
      erreur = new Error(`réponse ${r.status}`);
      if (r.status < 500 && r.status !== 429) break; // refusé ou introuvable : insister ne sert à rien
    } catch (e) {
      erreur = e;
    }
  }
  throw erreur;
}
export async function deezer(chemin) {
  for (let essai = 0; ; essai++) {
    const j = JSON.parse(await lire('https://api.deezer.com/' + chemin, PAUSE.deezer));
    if (!j.error) return j;
    if (j.error.code !== 4 || essai === 3) throw new Error(`Deezer : ${texte(j.error.message) || 'erreur'}`); // 4 : quota
    await attendre(5000);
  }
}
export async function parutions(id) {
  const out = [];
  for (let index = 0; index < 2000;) {
    const j = await deezer(`artist/${id}/albums?limit=100&index=${index}`);
    if (!Array.isArray(j.data)) throw new Error('Deezer : liste illisible');
    out.push(...j.data);
    index += 100;
    if (!j.next || !j.data.length) break;
  }
  return out;
}

/**
 * Nouveaux artistes de rap français : artistes similaires aux nôtres et playlists de la rédaction Deezer France. Pas le
 * classement Deezer : il suit le pays de la machine (les serveurs de GitHub sont aux États-Unis).
 */
async function decouvrir({ cfg, artistes, vus, jusqua, alerte }) {
  const c = cfg.decouverte;
  const trouves = [];
  const noms = new Set(Object.values(artistes).map(a => slug(a.nom)));
  const ids = new Set(Object.values(cfg.artistes).map(a => a.deezer));
  const essayer = async (quoi, f) => {
    try {
      return await f();
    } catch (e) {
      alerte(`Découverte, ${quoi} : ${texte(e.message)}. Ignoré cette fois.`);
    }
  };
  for (const [id, a] of Object.entries(cfg.artistes))
    await essayer(`artistes proches de ${id}`, async () => {
      trouves.push(...(await deezer(`artist/${a.deezer}/related?limit=50`)).data);
    });
  const complets = new Set(trouves.map(a => a.id));
  for (const [pid, nom] of Object.entries(c.playlists))
    await essayer(`playlist « ${nom} »`, async () => {
      const p = await deezer(`playlist/${Number(pid)}`);
      if (p.creator?.id !== c.editeur) throw new Error('elle n’appartient plus à la rédaction Deezer France');
      for (const { artist: a } of p.tracks.data) {
        if (!a || complets.has(a.id) || ids.has(a.id) || vus.has('artiste:' + a.id)) continue;
        complets.add(a.id);
        await essayer(texte(a.name, 60), async () => trouves.push(await deezer(`artist/${Number(a.id)}`))); // nombre de fans
      }
    });

  const depuis = new Date(Date.now() - c.moisRecents * 30.44 * 864e5).toISOString().slice(0, 10);
  const retenus = [];
  for (const a of trierCandidats(trouves, { ids, noms, vus, fansMin: c.fansMin })) {
    if (retenus.length === c.maxParSemaine) break;
    await essayer(texte(a.name, 60), async () => {
      for (const p of disquesRecents(await parutions(a.id), { depuis, jusqua }).slice(0, 5)) {
        const x = await deezer(`album/${Number(p.id)}`);
        // un album commun est classé au nom d'un seul des deux : les autres sont dans `contributors`
        if (x.artist?.id !== a.id && !x.contributors?.some(q => q.id === a.id)) continue; // simple participation
        if (x.genre_id !== GENRE_RAP && !x.genres?.data?.some(g => g.id === GENRE_RAP)) continue;
        retenus.push({
          id: a.id,
          nom: texte(a.name, 80),
          fans: a.nb_fan,
          album: Number(p.id),
          disque: texte(p.title, 80),
          ep: p.record_type === 'ep',
          sortie: p.release_date,
        });
        break;
      }
    });
  }
  return retenus;
}

/* ---------- synchronisation ---------- */

async function principal() {
  const args = process.argv.slice(2);
  const opt = n => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const essai = args.includes('--dry-run');
  const connues = ['--dry-run', '--depuis', '--artiste', '--source', '--rapport'];
  const intruse = args.find(a => a.startsWith('--') && !connues.includes(a));
  if (intruse) throw new Error(`option inconnue : ${intruse}`);

  const cfg = JSON.parse(readFileSync(new URL('scripts/sync-frise.config.json', RACINE), 'utf8'));
  const { AL, S, ARTISTES, FRISE, SORTIES } = await import('../src/data/index.js');
  const auto = await import('../src/data/sync-auto.js');
  const D = structuredClone({
    albums: auto.ALBUMS_AUTO,
    sons: auto.SONS_AUTO,
    evenements: auto.EVENEMENTS_AUTO,
    certifs: auto.CERTIFS_AUTO,
  });

  const jusqua = new Date().toISOString().slice(0, 10);
  const depuis = opt('--depuis') ?? new Date(Date.now() - cfg.fenetreJours * 864e5).toISOString().slice(0, 10);
  if (!dateValide(depuis)) throw new Error('--depuis attend une date AAAA-MM-JJ');
  const source = opt('--source');
  if (args.includes('--source') && !['deezer', 'snep', 'artistes'].includes(source))
    throw new Error('--source attend deezer, snep ou artistes');
  const seul = opt('--artiste');
  if (args.includes('--artiste') && !cfg.artistes[seul]) throw new Error(`artiste inconnu : ${seul}`);

  const suggeres = JSON.parse(readFileSync(SUGGERES, 'utf8'));
  const vus = new Set([
    ...cfg.ignorer,
    ...Object.keys(suggeres).map(id => 'artiste:' + id),
    ...Object.keys(D.albums).map(id => 'deezer:' + id.slice(1)),
    // les disques et singles recensés depuis Deezer sont déjà au catalogue
    ...Object.values(AL).flatMap(x => (x.reel?.deezer ? ['deezer:' + x.reel.deezer] : [])),
    ...Object.values(D.evenements).flatMap(l => l.map(e => e.cle)),
  ]);
  const ajouts = [],
    ecarts = [],
    alertes = [];
  const alerte = m => {
    alertes.push(m);
    if (process.env.GITHUB_ACTIONS) console.log(`::warning::${m.replace(/%/g, '%25')}`);
  };
  const ajouterEvenement = (id, e) => {
    (D.evenements[id] ??= []).push(e);
    D.evenements[id].sort((a, b) => a.date.localeCompare(b.date));
    vus.add(e.cle);
  };
  for (const id of Object.keys(ARTISTES))
    if (!cfg.artistes[id]) alerte(`${ARTISTES[id].nom} n’est pas dans sync-frise.config.json : non synchronisé`);

  let pannesSnep = 0;
  for (const [id, a] of Object.entries(cfg.artistes)) {
    if (source === 'artistes' || (seul && seul !== id) || !ARTISTES[id]) continue;
    const nom = ARTISTES[id].nom;
    const siens = Object.entries(AL)
      .filter(([, x]) => (x.artistIds || [x.reel?.artiste]).includes(id)) // les projets communs sont aussi les siens
      .map(([al, x]) => [al, D.albums[al] || x]); // la version synchronisée porte sa date de sortie

    if (source !== 'snep') {
      try {
        const connus = new Set(siens.map(([, x]) => (x.kd === 'Single' ? 'single|' : 'album|') + base(x.t)));
        for (const e of FRISE[id] || []) if (e.k === 'sortie') connus.add('single|' + base(e.t));
        const tri = trierParutions(await parutions(a.deezer), { depuis, jusqua, connus, vus });
        for (const p of tri.ecartees) ecarts.push(`${nom} · ${texte(p.title)} (${p.release_date}) : ${p.raison}`);
        // les albums d'abord : un titre sorti en même temps que son album n'a pas sa propre carte
        const single = p => p.record_type === 'single';
        for (const p of tri.gardees.sort((x, y) => single(x) - single(y))) {
          const x = await deezer(`album/${Number(p.id)}`);
          const cle = 'deezer:' + Number(x.id);
          const titre = texte(x.title, 120);
          if (x.artist?.id !== a.deezer) {
            ecarts.push(`${nom} · ${titre} (${p.release_date}) : simple participation`);
            continue;
          }
          if (x.record_type === 'single') {
            if (siens.some(([, y]) => extraitDe(titre, p.release_date, y, D.sons))) {
              ecarts.push(`${nom} · ${titre} (${p.release_date}) : sorti avec l’album qui le contient`);
              continue;
            }
            const propre = titre.replace(/\s*[([](feat|ft)\b[^)\]]*[)\]]/gi, '');
            const invites = (x.contributors || []).filter(c => c.id !== a.deezer).map(c => texte(c.name, 40));
            const avec = `Avec ${invites.slice(0, 3).join(', ')}.`;
            ajouterEvenement(id, {
              date: p.release_date,
              k: 'sortie',
              t: propre.length > 41 ? `« ${propre.slice(0, 40).trimEnd()}… »` : `« ${propre} »`,
              d: invites.length && avec.length <= 140 ? avec : 'Un nouveau single.',
              src: `https://www.deezer.com/album/${Number(x.id)}`,
              cle,
            });
            ajouts.push(
              `**${nom}** · single « ${propre} » (${jourFr(p.release_date)}) · https://www.deezer.com/album/${Number(x.id)}`
            );
            continue;
          }
          const pistes = (await deezer(`album/${Number(x.id)}/tracks?limit=500`)).data || [];
          const img = /^https:\/\/cdn-images\.dzcdn\.net\/images\/cover\/[0-9a-f]{32}\/500x500[\w-]*\.jpg$/.test(
            x.cover_big
          )
            ? x.cover_big
            : null;
          const al = 'd' + Number(x.id);
          const y = Number(p.release_date.slice(0, 4));
          const couleurs = PALETTE[hash(al) % PALETTE.length];
          const fb = pochette(titre, nom, y, couleurs);
          const tr = [];
          for (const t of pistes) {
            const sid = `${al}-${Number(t.id)}`;
            if (!Number.isInteger(t.id) || !texte(t.title) || tr.includes(sid)) continue;
            const s = Math.max(0, Math.round(Number(t.duration) || 0));
            const d = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
            D.sons[sid] = { t: texte(t.title), al, d, avg: 0, n: 0, l: '', a: {}, reel: true };
            tr.push(sid);
          }
          if (!tr.length) {
            ecarts.push(`${nom} · ${titre} : aucune piste sur Deezer`);
            continue;
          }
          // projet commun : les co-principaux qui sont au catalogue (le disque reste classé chez celui-ci)
          const autres = (x.contributors || [])
            .filter(c => c.role === 'Main' && c.id !== a.deezer)
            .map(c => Object.keys(cfg.artistes).find(k => ARTISTES[k] && cfg.artistes[k].deezer === c.id))
            .filter(Boolean);
          D.albums[al] = {
            t: titre,
            ar: nom,
            ...(autres.length ? { artistIds: [id, ...autres] } : {}),
            y,
            sortie: p.release_date,
            kd: x.record_type === 'ep' ? 'EP' : 'Album',
            gn: siens[0]?.[1].gn || 'Rap',
            img: img || fb,
            ...(img ? { fb } : {}),
            cl: [img || fb, img || fb],
            lab: couleurs[1],
            dom: couleurs[0],
            avg: 0,
            n: 0,
            tg: 'reel',
            tr,
            reel: {
              artiste: id,
              deezer: Number(x.id),
              vraiePochette: !!img,
              type: x.record_type === 'ep' ? 'EP' : 'Album',
            },
          };
          siens.push([al, D.albums[al]]);
          vus.add(cle);
          ajouts.push(
            `**${nom}** · ${x.record_type === 'ep' ? 'EP' : 'album'} « ${titre} » (${jourFr(p.release_date)}, ${tr.length} titres) · https://www.deezer.com/album/${Number(x.id)}`
          );
        }
      } catch (e) {
        alerte(`Deezer, ${nom} : ${texte(e.message)}. Rien de changé pour cet artiste.`);
      }
    }

    if (source !== 'deezer' && pannesSnep < 3) {
      try {
        const lignes = [];
        for (const q of a.snep) {
          for (let page = 1; page <= PAGES_SNEP; page++) {
            const r = lireSnep(
              await lire(`${SNEP_URL}${page > 1 ? `page/${page}` : ''}?interprete=${encodeURIComponent(q)}`, PAUSE.snep)
            );
            lignes.push(...r);
            if (r.at(-1).constat < depuis) break; // du plus récent au plus ancien : la suite est hors fenêtre
            if (page === PAGES_SNEP)
              alerte(`SNEP, ${nom} : plus de ${PAGES_SNEP} pages, les plus anciennes ne sont pas lues`);
          }
        }
        pannesSnep = 0;
        const recentes = lignes
          .filter(l => l.type && l.constat >= depuis && l.constat <= jusqua && estInterprete(l.artiste, a.snep))
          .sort((x, y) => x.constat.localeCompare(y.constat));
        for (const l of recentes) {
          if (!l.niveau) {
            ecarts.push(`${nom} · ${l.titre} : niveau « ${l.brut} » inconnu de Verso`);
            continue;
          }
          const b = base(l.titre);
          const cle = `snep:${id}:${l.type}:${b}:${l.niveau}`;
          const src = `${SNEP_URL}?interprete=${encodeURIComponent(l.artiste)}&titre=${encodeURIComponent(l.titre)}`;
          // sur le catalogue : le vinyle de l'album ou du son, seulement si le niveau monte
          const sons =
            l.type === 'album'
              ? []
              : siens.flatMap(([al, x]) =>
                  x.tr
                    .map(t => ({ id: t, son: S[t] || D.sons[t], sortie: x.sortie || SORTIES[al] }))
                    .filter(c => base(c.son.t) === b)
                );
          const son = choisirSon(sons, l.sortie);
          const objet =
            l.type === 'album' ? siens.find(([, x]) => x.kd !== 'Single' && base(x.t) === b) : son && [son.id, son.son];
          if (sons.length > 1 && !son)
            ecarts.push(
              `${nom} · ${l.titre} : ${sons.length} sons portent ce titre, aucun badge posé (à faire à la main)`
            );
          if (vus.has(cle)) continue;
          // bon titre : celui de Verso, sinon le titre du SNEP (en capitales) remis en minuscules
          const titre = objet?.[1].t || l.titre[0].toUpperCase() + l.titre.slice(1).toLowerCase();
          let note = '';
          const actuel = objet && (D.certifs[objet[0]]?.certification || objet[1].certification);
          if (objet && RANGS.indexOf(l.niveau) > RANGS.indexOf(actuel)) {
            D.certifs[objet[0]] = { certification: l.niveau, constat: l.constat, src };
            note = ', badge mis à jour';
          }
          const dejaDit = (FRISE[id] || []).some(e => e.certification === l.niveau && slug(e.t).includes(b));
          const enFrise = !dejaDit && (l.type === 'album' || cfg.singlesDansLaFrise.includes(l.niveau));
          if (enFrise) {
            ajouterEvenement(id, carteCertif({ ...l, titre }, src, cle));
            note = ', sur la frise' + note;
          }
          const ligne = `**${nom}** · ${l.type} « ${titre} » ${CERTIFS[l.niveau].toLowerCase()} (${jourFr(l.constat)})`;
          if (note) ajouts.push(`${ligne}${note} · ${src}`);
          else
            ecarts.push(
              `${ligne.replaceAll('**', '')} : ${dejaDit ? 'déjà sur la frise' : 'single sous le diamant, hors catalogue ou badge déjà à jour'}`
            );
        }
      } catch (e) {
        pannesSnep++;
        alerte(`SNEP, ${nom} : ${texte(e.message)}. Rien de changé pour cet artiste.`);
        if (pannesSnep === 3)
          alerte('SNEP : trois échecs de suite, les certifications sont laissées de côté cette fois.');
      }
    }
  }

  const nouveaux = seul || source === 'snep' ? [] : await decouvrir({ cfg, artistes: ARTISTES, vus, jusqua, alerte });

  const bloc = (titre, l) => (l.length ? `\n### ${titre} (${l.length})\n\n${l.map(x => '- ' + x).join('\n')}\n` : '');
  // les titres viennent de l'extérieur : pas de mention ni de HTML dans la pull request
  const propre = s => s.replace(/@/g, '@\u200b').replace(/</g, '&lt;').replace(/`/g, "'");
  const resume =
    `Nouveautés du ${jourFr(depuis)} au ${jourFr(jusqua)}.\n` +
    (ajouts.length ? '' : '\nRien de nouveau à ajouter.\n') +
    propre(
      bloc('Ajouté', ajouts) +
        tableauArtistes(nouveaux) +
        bloc('Avertissements', alertes) +
        bloc('Laissé de côté', ecarts)
    );
  console.log(resume);
  if (opt('--rapport')) writeFileSync(opt('--rapport'), resume);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, resume, { flag: 'a' });

  if (essai) return console.log('Essai (--dry-run) : aucun fichier modifié.');
  if (ajouts.length) await enregistrer(D, ajouts.length);
  if (nouveaux.length) {
    for (const a of nouveaux) suggeres[a.id] = { nom: a.nom, propose: jusqua };
    writeFileSync(SUGGERES, JSON.stringify(suggeres, null, 2) + '\n');
    console.log(`scripts/artistes-suggeres.json mis à jour (${nouveaux.length} artiste(s) proposé(s)).`);
  }
}

/** Écrit sync-auto.js, puis lance verifier ; s'il refuse, le fichier est remis comme avant. */
async function enregistrer(D, nombre) {
  let code =
    '/* GÉNÉRÉ par scripts/sync-frise.mjs (npm run sync:frise) : nouveautés Deezer et certifications SNEP des vrais artistes.\n' +
    '   Fusionné par data/index.js. Pour refuser une entrée : la retirer ici et ajouter sa clé à `ignorer` (sync-frise.config.json). */\n' +
    `export const ALBUMS_AUTO = ${JSON.stringify(D.albums)};\n\nexport const SONS_AUTO = ${JSON.stringify(D.sons)};\n\n` +
    `export const EVENEMENTS_AUTO = ${JSON.stringify(D.evenements)};\n\nexport const CERTIFS_AUTO = ${JSON.stringify(D.certifs)};\n`;
  try {
    const prettier = await import('prettier');
    const f = fileURLToPath(CIBLE);
    code = await prettier.format(code, { ...(await prettier.resolveConfig(f)), filepath: f });
  } catch {
    console.log('Prettier absent : fichier écrit sans mise en forme.');
  }
  const avant = readFileSync(CIBLE, 'utf8');
  const ecrire = s => {
    const tmp = new URL('sync-auto.js.tmp', CIBLE);
    writeFileSync(tmp, s);
    renameSync(tmp, CIBLE);
  };
  ecrire(code);
  const v = spawnSync(process.execPath, ['tools/verifier-catalogue.mjs'], {
    cwd: fileURLToPath(RACINE),
    encoding: 'utf8',
  });
  if (v.status !== 0) {
    ecrire(avant);
    throw new Error(`verifier refuse le résultat, sync-auto.js est remis comme avant :\n${v.stdout}${v.stderr}`);
  }
  console.log(`src/data/sync-auto.js mis à jour (${nombre} ajout(s)), verifier OK.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  principal().catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
