#!/usr/bin/env node
/*
 * Photos des vrais artistes, sous licence libre : npm run recenser:photos → src/data/photos.js (généré).
 * Source : la photo principale de l'artiste dans Wikidata (P18), hébergée par Wikimedia Commons. On garde l'adresse, l'auteur
 * et la licence (à citer) ; aucune image n'est téléchargée. Seules les licences qui permettent de retoucher une image sont
 * acceptées (CC BY, CC BY-SA, CC0, domaine public). Pas de photo libre = pas d'entrée, jamais de remplacement inventé.
 * CADRE : [x, y, côté] du carré à garder, réglé à l'œil : centre (0 à 1) et côté (part du petit côté de l'image). Sans réglage :
 * tout le petit côté, vers le haut.
 * `--nouveaux` (utilisé par l'import) : seulement les artistes sans photo ; les entrées existantes ne bougent pas.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SORTIE = join(HERE, 'sortie');
const DEST = join(HERE, '../../src/data/photos.js');
const UA = 'Punchboard-prototype/0.1 ( prototype local )';
const LIBRE = /^(cc by(-sa)? \d|cc0|public domain)/i;
const CADRE = {
  alonzo: [0.63, 0.5, 0.95],
  'bigflo-oli': [0.42, 0.29, 0.6],
  booba: [0.45, 0.45, 0.85],
  damso: [0.5, 0.34, 0.9],
  gazo: [0.48, 0.5, 1],
  gradur: [0.48, 0.4, 0.85],
  iam: [0.52, 0.5, 1],
  jul: [0.58, 0.3, 0.75],
  kaaris: [0.45, 0.26, 0.6],
  'kery-james': [0.45, 0.33, 0.95],
  'koba-lad': [0.36, 0.32, 0.62],
  'la-fouine': [0.57, 0.3, 0.75],
  lacrim: [0.55, 0.38, 0.75],
  'mc-solaar': [0.45, 0.42, 0.8],
  nekfeu: [0.47, 0.35, 0.95],
  ninho: [0.5, 0.42, 0.75],
  niro: [0.47, 0.5, 0.9],
  niska: [0.53, 0.35, 0.8],
  orelsan: [0.42, 0.3, 0.85],
  'oxmo-puccino': [0.5, 0.33, 1],
  plk: [0.48, 0.43, 0.62],
  pnl: [0.5, 0.5, 1],
  rohff: [0.52, 0.38, 0.75],
  sch: [0.4, 0.36, 0.85],
  'supreme-ntm': [0.53, 0.5, 0.9],
  sdm: [0.62, 0.33, 0.75],
  vald: [0.65, 0.45, 0.8],
  werenoi: [0.5, 0.33, 0.9],
};

// fichier vérifié à la main, que la recherche ne trouve pas : photo de l'article Wikipédia absente de la fiche Wikidata
// (8ruki), ou fiche Wikidata d'un artiste sans biographie ici (Danyl)
const CHOIX = { '8ruki': '8ruki.jpg', danyl: 'DanylMonthey.jpg' };
// photo de la fiche Wikidata qui ne montre pas l'artiste convenablement : pas d'entrée (Diam's, un saut à l'élastique)
const ECARTEES = new Set(['diam-s']);

async function api(hote, params) {
  for (let essai = 0; ; essai++) {
    const r = await fetch(`https://${hote}/w/api.php?${new URLSearchParams({ format: 'json', ...params })}`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return r.json();
    if ((r.status !== 429 && r.status < 500) || essai === 4) throw new Error(`HTTP ${r.status} (${hote})`);
    // Wikimedia dit combien patienter ; sinon de plus en plus longtemps
    await new Promise(ok =>
      setTimeout(ok, 1000 * Math.min(120, Number(r.headers.get('retry-after')) || 10 * 2 ** essai))
    );
  }
}
const texte = h =>
  String(h || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&quot;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const NOUVEAUX = process.argv.includes('--nouveaux');
const deja = NOUVEAUX ? (await import('../../src/data/photos.js')).PHOTOS : {};
const artistes = [];
for (const f of (await readdir(SORTIE)).filter(x => x.endsWith('.json') && x !== 'index.json').sort()) {
  const a = JSON.parse(await readFile(join(SORTIE, f), 'utf8'));
  if (deja[a.id] || ECARTEES.has(a.id)) continue;
  const page = /^https:\/\/(fr|en)\.wikipedia\.org\/wiki\/(.+)$/.exec(a.bio?.source || '');
  artistes.push({
    id: a.id,
    nom: a.nom,
    wiki: page?.[1],
    titre: page && decodeURIComponent(page[2]).replace(/_/g, ' '),
  });
}

// page Wikipedia → élément Wikidata → nom du fichier (P18)
for (const lang of ['fr', 'en']) {
  const l = artistes.filter(a => a.wiki === lang);
  if (!l.length) continue;
  const { query } = await api(`${lang}.wikipedia.org`, {
    action: 'query',
    redirects: 1,
    prop: 'pageprops',
    ppprop: 'wikibase_item',
    titles: l.map(a => a.titre).join('|'),
  });
  const vers = Object.fromEntries((query.redirects || []).map(r => [r.from, r.to]));
  l.forEach(a => {
    a.q = Object.values(query.pages).find(p => p.title === (vers[a.titre] || a.titre))?.pageprops?.wikibase_item;
  });
}
if (!artistes.some(a => a.q)) {
  console.log('Aucun nouvel artiste avec une page Wikipédia : photos inchangées.');
  process.exit(0);
}
const { entities } = await api('www.wikidata.org', {
  action: 'wbgetentities',
  props: 'claims',
  ids: artistes.flatMap(a => a.q || []).join('|'),
});
artistes.forEach(a => {
  const l = entities[a.q]?.claims?.P18 || [];
  a.fichier = CHOIX[a.id] || (l.find(c => c.rank === 'preferred') || l[0])?.mainsnak.datavalue?.value;
});
if (!artistes.some(a => a.fichier)) {
  console.log('Pas de nouvelle photo libre : photos inchangées.');
  process.exit(0);
}
const { query } = await api('commons.wikimedia.org', {
  action: 'query',
  prop: 'imageinfo',
  iiprop: 'url|extmetadata',
  iiurlwidth: 960,
  titles: artistes.flatMap(a => (a.fichier ? 'File:' + a.fichier : [])).join('|'),
});

const photos = {};
for (const a of artistes) {
  const i = Object.values(query.pages).find(p => p.title === 'File:' + a.fichier)?.imageinfo?.[0],
    m = i?.extmetadata || {},
    lic = texte(m.LicenseShortName?.value),
    by = texte(m.Artist?.value).slice(0, 60);
  if (!i || !LIBRE.test(lic) || !by) {
    console.log(`– ${a.nom} : ${i ? `licence ou auteur inutilisable (${lic || '?'})` : 'pas de photo libre'}`);
    continue;
  }
  photos[a.id] = {
    img: i.thumburl.split('?')[0],
    by,
    lic,
    page: i.descriptionurl,
    ...(CADRE[a.id] ? { at: CADRE[a.id] } : {}),
  };
  console.log(`✓ ${a.nom} : ${by}, ${lic}`);
}
await writeFile(
  DEST,
  `/* GÉNÉRÉ par tools/recensement/photos.mjs : ne pas modifier à la main.
   Photos libres des vrais artistes (Wikimedia Commons), clé = identifiant de l'artiste. { img, by: auteur, lic: licence, page,
   at: [x, y, côté] cadrage du carré }. L'auteur et la licence sont à citer partout où la photo apparaît. */
export const PHOTOS = ${JSON.stringify(
    Object.fromEntries(Object.entries({ ...deja, ...photos }).sort(([a], [b]) => (a < b ? -1 : 1))),
    null,
    2
  )};
`
);
console.log(`${Object.keys(photos).length} photo(s) sur ${artistes.length} artiste(s) cherché(s) → src/data/photos.js`);
process.exit(0); // ferme les connexions gardées ouvertes
