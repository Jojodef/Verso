#!/usr/bin/env node
/*
 * Les sous-genres de chaque disque du catalogue, pour les filtres de « Découvrir ». Génère src/data/genres.js.
 *
 *   npm run recenser:genres                 # tous les disques
 *   npm run recenser:genres -- --nouveaux   # seulement ceux qui n'ont pas encore de sous-genre
 *   npm run recenser:genres -- --sans-wikidata   # MusicBrainz seul, quand Wikidata refuse (429)
 *
 * Sources : les genres et étiquettes MusicBrainz et le genre Wikidata (P136). D'abord ceux du disque ; s'il n'en a
 * aucun, ceux de ses artistes (le disque en hérite). « Hip-hop » ou « rap français » ne sont pas des sous-genres : sans
 * mieux, pas d'entrée, rien n'est deviné. Les fiches Wikidata sont celles que MusicBrainz relie (ou le champ `wikidata`
 * d'artistes.json), jamais cherchées par le nom : la recherche Wikidata est de toute façon vite refusée. Réponses gardées
 * dans .cache/. Depuis une session cloud : préfixe NODE_USE_ENV_PROXY=1.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, '.cache');
const DEST = join(HERE, '../../src/data/genres.js');
const UA = `Verso-catalogue/0.1 ( ${process.env.MB_CONTACT || 'prototype local'} )`;

/** Sous-genre de Verso → les noms que les sources lui donnent (après `normaliser`). L'ordre est celui des filtres. */
export const SOUS_GENRES = {
  trap: ['trap', 'trap rap'],
  drill: ['drill', 'uk drill', 'french drill', 'brooklyn drill', 'chicago drill', 'jersey drill'],
  boombap: ['boom bap', 'east coast hip hop', 'jazz rap', 'golden age hip hop', 'old school hip hop'],
  cloud: ['cloud rap', 'plugg', 'pluggnb'],
  hard: ['hardcore hip hop', 'hardcore rap', 'gangsta rap', 'gangsta', 'horrorcore', 'mafioso rap'],
  conscient: ['conscious hip hop', 'conscious', 'conscious rap', 'political hip hop', 'rap engage'],
  pop: [
    'pop',
    'pop rap',
    'pop urbaine',
    'r&b',
    'contemporary r&b',
    'alternative r&b',
    'rhythm and blues',
    'hip hop soul',
    'trap soul',
  ],
  afro: ['afrobeats', 'afrobeat', 'afro trap', 'dancehall', 'reggae', 'ragga', 'ragga hip hop', 'zouk', 'reggaeton'],
  alt: [
    'alternative hip hop',
    'alternative rap',
    'experimental hip hop',
    'electro hop',
    'hip house',
    'electronic',
    'trip hop',
    'phonk',
    'rage',
  ],
};

/** « Hip-Hop conscient » et « conscious hip-hop music » se comparent sans majuscule, accent, tiret ni « music ». */
export const normaliser = nom =>
  nom
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[-_]/g, ' ')
    .replace(/ music$/, '')
    .trim();

/** Les sous-genres que désignent des noms de genres, dans l'ordre des filtres. */
export function classer(noms) {
  const vus = new Set(noms.map(normaliser));
  return Object.keys(SOUS_GENRES).filter(k => SOUS_GENRES[k].some(n => vus.has(n)));
}

/** Ceux du disque s'il en a, sinon ceux de ses artistes : `{ genres, herite }`. */
export function choisir(duDisque, desArtistes) {
  const propres = classer(duDisque);
  return propres.length ? { genres: propres, herite: false } : { genres: classer(desArtistes), herite: true };
}

/** Fichier généré, trié par identifiant pour que les différences restent lisibles. */
export const ecrire = genres =>
  `// Généré par \`npm run recenser:genres\` (tools/recensement/genres.mjs) : ne pas modifier à la main.\n` +
  `// Sous-genres de chaque disque, d'après MusicBrainz et Wikidata ; sans source, pas d'entrée.\n` +
  `export const GENRES = {\n${Object.keys(genres)
    .sort()
    .map(id => `  ${/^[a-z_$][\w$]*$/i.test(id) ? id : `'${id}'`}: '${genres[id].join(' ')}',`)
    .join('\n')}\n};\n`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
let dernier = 0;
/** GET JSON avec cache ; une requête toutes les 1,2 s (4 s sur Wikidata, qui limite vite), nouvel essai s'il est occupé. */
async function get(url) {
  const fichier = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json');
  try {
    return JSON.parse(await readFile(fichier, 'utf8'));
  } catch {
    /* pas en cache */
  }
  const attentes = [3000, 15000, 60000, 180000, 300000];
  for (let essai = 0; ; essai++) {
    await sleep(Math.max(0, dernier + (url.includes('wikidata.org') ? 4000 : 1200) - Date.now()));
    dernier = Date.now();
    let res, json;
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      json = res.ok ? await res.json() : null;
    } catch (e) {
      if (essai >= attentes.length) throw e;
      await sleep(attentes[essai]);
      continue;
    }
    if (json && !json.error) {
      await mkdir(CACHE, { recursive: true });
      await writeFile(fichier, JSON.stringify(json));
      return json;
    }
    if (essai >= attentes.length || (res.status >= 400 && res.status < 500 && res.status !== 429))
      throw new Error(`HTTP ${res.status} (${url})`);
    await sleep(attentes[essai]);
  }
}

const paquets = (liste, n) =>
  Array.from({ length: Math.ceil(liste.length / n) }, (_, i) => liste.slice(i * n, (i + 1) * n));
const wikidata = params =>
  get(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ format: 'json', ...params })}`);

/** Valeurs d'une propriété d'une fiche Wikidata (identifiants « Q… »). */
const valeurs = (fiche, p) =>
  (fiche.claims?.[p] || [])
    .filter(c => c.rank !== 'deprecated')
    .map(c => c.mainsnak.datavalue?.value?.id)
    .filter(Boolean);

/** Fiches « Q… » → noms anglais de leurs genres (P136) : `{ Q1: ['trap'] }`. Cinquante fiches par requête. */
async function genresWikidata(fiches) {
  const lues = [];
  for (const lot of paquets([...new Set(fiches.filter(Boolean))], 50))
    lues.push(
      ...Object.entries((await wikidata({ action: 'wbgetentities', ids: lot.join('|'), props: 'claims' })).entities)
    );

  const noms = {};
  for (const lot of paquets([...new Set(lues.flatMap(([, f]) => valeurs(f, 'P136')))], 50)) {
    const r = await wikidata({ action: 'wbgetentities', ids: lot.join('|'), props: 'labels', languages: 'en' });
    for (const [q, e] of Object.entries(r.entities)) noms[q] = e.labels?.en?.value || '';
  }
  return Object.fromEntries(
    lues.map(([q, f]) => [
      q,
      valeurs(f, 'P136')
        .map(g => noms[g])
        .filter(Boolean),
    ])
  );
}

const nomsMb = o => [...(o?.genres || []), ...(o?.tags || [])].filter(g => g.count > 0).map(g => g.name);
const sansPonctuation = t => normaliser(t).replace(/[^a-z0-9]/g, '');

/** La fiche Wikidata que MusicBrainz relie à un artiste ou à un disque. */
const lienWikidata = o =>
  o?.relations
    ?.find(r => r.type === 'wikidata')
    ?.url?.resource.split('/')
    .pop();

/** Les genres MusicBrainz d'un artiste et de ses disques (tous, cent par page), et leurs fiches Wikidata. */
async function musicbrainz(mbid) {
  const base = 'https://musicbrainz.org/ws/2/';
  const artiste = await get(`${base}artist/${mbid}?inc=genres+tags+url-rels&fmt=json`);
  const disques = [];
  for (let offset = 0; ; offset += 100) {
    const r = await get(
      `${base}release-group?artist=${mbid}&inc=genres+tags+url-rels&limit=100&offset=${offset}&fmt=json`
    );
    disques.push(...(r['release-groups'] || []));
    if (offset + 100 >= r['release-group-count']) break;
  }
  return { artiste: nomsMb(artiste), wikidata: lienWikidata(artiste), disques };
}

async function principal() {
  const nouveaux = process.argv.includes('--nouveaux');
  const { AL, artistIdsOf } = await import('../../src/data/index.js');
  let avant = {};
  try {
    avant = (await import(pathToFileURL(DEST).href)).GENRES;
  } catch {
    /* premier passage */
  }
  const liste = Object.keys(AL).filter(id => !nouveaux || !avant[id]);
  const voulus = new Set(liste.flatMap(artistIdsOf));

  // ce que le recensement sait de chaque artiste : identifiants MusicBrainz ou Deezer, et ceux de ses disques
  const sortie = join(HERE, 'sortie');
  const artistes = {};
  for (const f of (await readdir(sortie)).filter(f => f.endsWith('.json') && f !== 'index.json')) {
    const a = JSON.parse(await readFile(join(sortie, f), 'utf8'));
    if (voulus.has(a.id)) artistes[a.id] = a;
  }

  const mb = {};
  const rates = [];
  let fait = 0;
  for (const [id, a] of Object.entries(artistes)) {
    if (a.mbid) {
      try {
        mb[id] = await musicbrainz(a.mbid);
      } catch (e) {
        rates.push(`${a.nom} : ${e.message}`);
      }
    }
    if (++fait % 10 === 0) console.log(`  ${fait} artistes lus…`);
  }

  /** La fiche MusicBrainz d'un disque du catalogue : par son identifiant, sinon par son titre chez ses artistes. */
  const ficheMb = id => {
    for (const a of artistIdsOf(id)) {
      const fiche = mb[a]?.disques.find(
        d => d.id === AL[id].reel?.mbid || sansPonctuation(d.title) === sansPonctuation(AL[id].t)
      );
      if (fiche) return fiche;
    }
    return null;
  };
  // un artiste que MusicBrainz n'a pas peut avoir sa fiche dans artistes.json
  const saisis = JSON.parse(await readFile(join(HERE, 'artistes.json'), 'utf8'));
  const ficheArtiste = id => mb[id]?.wikidata || saisis.find(x => x.nom === artistes[id]?.nom)?.wikidata;
  // Wikidata complète MusicBrainz : s'il refuse, on le dit et on fait sans, sans insister
  let wd = {};
  if (!process.argv.includes('--sans-wikidata')) {
    try {
      wd = await genresWikidata([
        ...Object.keys(artistes).map(ficheArtiste),
        ...liste.map(id => lienWikidata(ficheMb(id))),
      ]);
    } catch (e) {
      rates.push(`Wikidata (sous-genres de MusicBrainz seuls) : ${e.message.slice(0, 80)}`);
    }
  }

  const genres = { ...avant };
  let herites = 0;
  let trouves = 0;
  for (const id of liste) {
    const fiche = ficheMb(id);
    const duDisque = [...nomsMb(fiche), ...(wd[lienWikidata(fiche)] || [])];
    const desArtistes = artistIdsOf(id).flatMap(a => [...(mb[a]?.artiste || []), ...(wd[ficheArtiste(a)] || [])]);
    const { genres: g, herite } = choisir(duDisque, desArtistes);
    if (!g.length) continue;
    genres[id] = g;
    trouves++;
    if (herite) herites++;
  }
  for (const id of Object.keys(genres)) {
    if (!AL[id]) delete genres[id];
    else if (typeof genres[id] === 'string') genres[id] = genres[id].split(' ');
  }

  await writeFile(DEST, ecrire(genres));
  console.log(`genres.js : ${Object.keys(genres).length} disques sur ${Object.keys(AL).length} ont un sous-genre.`);
  console.log(`  cette fois : ${trouves - herites} d'après le disque, ${herites} hérités de l'artiste.`);
  for (const k of Object.keys(SOUS_GENRES))
    console.log(`  ${k} : ${Object.values(genres).filter(g => g.includes(k)).length}`);
  const sans = {};
  for (const id of Object.keys(AL)) if (!genres[id]) sans[AL[id].ar] = (sans[AL[id].ar] || 0) + 1;
  console.log(
    'Sans sous-genre :',
    Object.entries(sans)
      .sort((a, b) => b[1] - a[1])
      .map(([a, n]) => `${a} ${n}`)
      .join(', ')
  );
  if (rates.length) console.warn(`${rates.length} sans réponse (relance avec --nouveaux) :\n- ${rates.join('\n- ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
