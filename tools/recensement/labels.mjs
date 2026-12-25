#!/usr/bin/env node
/*
 * Le label de chaque disque du catalogue, pour le dos de la pochette (inspecteur 3D). Génère src/data/labels.js.
 *
 *   npm run recenser:labels                 # tous les disques
 *   npm run recenser:labels -- --nouveaux   # seulement ceux qui n'ont pas encore de label
 *
 * Sources : MusicBrainz (l'édition dont vient la tracklist, sinon la plus ancienne officielle qui nomme un label) et, pour
 * les disques venus de Deezer, le champ `label` de Deezer. Aucune réponse ou « [no label] » = pas d'entrée : rien n'est
 * deviné. Réponses gardées dans .cache/. Depuis une session cloud : préfixe NODE_USE_ENV_PROXY=1.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, '.cache');
const DEST = join(HERE, '../../src/data/labels.js');
const UA = `Verso-catalogue/0.1 ( ${process.env.MB_CONTACT || 'prototype local'} )`;
const SANS_LABEL = '157afde4-4bf5-4039-8ad2-5a15acc85176'; // « [no label] » de MusicBrainz

/** Les labels nommés d'une édition MusicBrainz : deux au plus, sans répétition. */
const nomsDe = release => [
  ...new Set(
    (release?.['label-info'] || [])
      .filter(x => x.label && x.label.id !== SANS_LABEL && !/^\[.*\]$/.test(x.label.name))
      .map(x => x.label.name.trim())
  ),
];

/** `editions` : réponse « release?release-group=…&inc=labels ». `choisie` : l'édition dont vient la tracklist. */
export function choisirLabel(editions, choisie) {
  const date = r => ((r.date || '9999') + '-99-99').slice(0, 10);
  const ordre = [...editions].sort((a, b) => (b.id === choisie) - (a.id === choisie) || date(a).localeCompare(date(b)));
  const noms = ordre.map(nomsDe).find(n => n.length);
  return noms ? noms.slice(0, 2).join(' · ') : null;
}

/** Fichier généré, trié par identifiant pour que les différences restent lisibles. */
export function ecrire(labels) {
  const lignes = Object.keys(labels)
    .sort()
    .map(id => `  ${id}: ${JSON.stringify(labels[id])},`);
  return `// Généré par tools/recensement/labels.mjs (MusicBrainz, Deezer) : ne pas modifier à la main.\nexport const LABELS = {\n${lignes.join('\n')}\n};\n`;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
let dernier = 0;
/** GET JSON avec cache ; une requête par seconde sur MusicBrainz, nouvel essai s'il est occupé. */
async function get(url) {
  const fichier = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json');
  try {
    return JSON.parse(await readFile(fichier, 'utf8'));
  } catch {
    /* pas en cache */
  }
  const attentes = [3000, 8000, 20000];
  for (let essai = 0; ; essai++) {
    await sleep(Math.max(0, dernier + 1100 - Date.now()));
    dernier = Date.now();
    let res, json;
    try {
      res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      json = res.ok ? await res.json() : null;
    } catch (e) {
      if (essai >= attentes.length) throw e;
      await sleep(attentes[essai]);
      continue;
    }
    // Deezer répond 200 avec { error } quand il limite le débit : ne pas le mettre en cache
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

/** identifiant MusicBrainz du disque → identifiant de l'édition prise par le recensement */
async function editionsPrises() {
  const sortie = join(HERE, 'sortie');
  const out = {};
  for (const f of (await readdir(sortie)).filter(f => f.endsWith('.json') && f !== 'index.json'))
    for (const al of JSON.parse(await readFile(join(sortie, f), 'utf8')).albums || [])
      if (al.mbid && al.edition_utilisee) out[al.mbid] = al.edition_utilisee;
  return out;
}

async function principal() {
  const nouveaux = process.argv.includes('--nouveaux');
  const { AL } = await import('../../src/data/index.js');
  let avant = {};
  try {
    avant = (await import(pathToFileURL(DEST).href)).LABELS;
  } catch {
    /* premier passage */
  }
  const prises = await editionsPrises();
  const labels = {};
  const rates = [];
  const liste = Object.entries(AL);
  let fait = 0;
  for (const [id, al] of liste) {
    if (avant[id]) labels[id] = avant[id];
    if (nouveaux && avant[id]) continue;
    try {
      let label = null;
      if (al.reel?.deezer) label = (await get(`https://api.deezer.com/album/${al.reel.deezer}`)).label?.trim() || null;
      else if (al.reel?.mbid) {
        const q = new URLSearchParams({
          'release-group': al.reel.mbid,
          status: 'official',
          inc: 'labels',
          limit: '100',
          fmt: 'json',
        });
        label = choisirLabel(
          (await get(`https://musicbrainz.org/ws/2/release?${q}`)).releases || [],
          prises[al.reel.mbid]
        );
      }
      if (label) labels[id] = label;
    } catch (e) {
      rates.push(`${al.ar} — ${al.t} : ${e.message}`);
    }
    if (++fait % 25 === 0) console.log(`  ${fait} disques lus…`);
  }
  await writeFile(DEST, ecrire(labels));
  console.log(`labels.js : ${Object.keys(labels).length} disques sur ${liste.length} ont un label.`);
  if (rates.length) console.warn(`${rates.length} sans réponse (relance avec --nouveaux) :\n- ${rates.join('\n- ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  principal().catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
