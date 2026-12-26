#!/usr/bin/env node
/* Contrôle la structure du catalogue (hors ligne, instantané) : npm run verifier
   À lancer après chaque import. Code de sortie 1 s'il y a une erreur ; les « à compléter » ne bloquent pas. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { AL, ARTISTES, O, P, S, artistIdsOf } from '../src/data/index.js';
import { PHOTOS } from '../src/data/photos.js';
import { PHOTOS_MAISON } from '../src/data/photos-maison.js';
import { EXTRAITS } from '../src/data/extraits.js';
import { MEDIAS } from '../src/data/medias.js';
import { EVENEMENTS, FRISE, SORTIES } from '../src/data/frise-evenements.js';
import { ALBUMS_AUTO, CERTIFS_AUTO, EVENEMENTS_AUTO, SONS_AUTO } from '../src/data/sync-auto.js';
import { FUSIONS, actuel } from '../src/data/fusions.js';
import { CLASSIQUES } from '../src/data/classiques.js';
import { slug } from '../src/lib/slug.js';
import { SNEP } from '../src/data/certifications.js';
import { SNEP_ALBUMS } from '../src/data/certifications-albums.js';
import { CERTIFS, certOf } from '../src/lib/certif.js';
import { estSourceSnep } from './recensement/certifications.mjs';
import { GENRES } from '../src/data/genres.js';
import { SOUS_GENRES } from './recensement/genres.mjs';
import { mediaOf } from '../src/lib/media.js';

const SOLOS = JSON.parse(readFileSync(new URL('./recensement/solos.json', import.meta.url), 'utf8'));

const erreurs = [],
  notes = [];
const err = (id, m) => erreurs.push(`${id} : ${m}`);
const texte = v => typeof v === 'string' && v.trim() !== '';
const anneeMax = new Date().getFullYear() + 1;
const vus = new Map(); // son → album : un son n'appartient qu'à une tracklist

for (const [id, a] of Object.entries(AL)) {
  if (!texte(a.t) || !texte(a.ar)) err(id, 'titre ou artiste manquant');
  if (!(Number.isInteger(a.y) && a.y >= 1950 && a.y <= anneeMax)) err(id, `année invalide (${a.y})`);
  if (!['Album', 'EP', 'Single', 'Compilation'].includes(a.kd)) err(id, `type inconnu (${a.kd})`);
  if (!/^(https:\/\/|\/|data:image\/)/.test(a.img || '')) err(id, 'pochette (img) absente ou non https');
  if (/^https:/.test(a.img || '') && !a.fb) err(id, 'pochette distante sans pochette de secours (fb)');
  if (!/^#[0-9a-f]{6}$/i.test(a.dom || '') || !/^#[0-9a-f]{6}$/i.test(a.lab || ''))
    err(id, 'couleur dom ou lab invalide');
  if (a.accentColor !== undefined && !/^#[0-9a-f]{6}$/i.test(a.accentColor)) err(id, 'accentColor invalide (#rrggbb)');
  if (a.certification !== undefined && !Object.hasOwn(CERTIFS, a.certification))
    err(id, `certification inconnue (${a.certification})`);
  if (!a.tr?.length) err(id, 'aucune piste');
  for (const t of a.tr || []) {
    if (!Object.hasOwn(S, t)) err(id, `piste ${t} absente de S`);
    else if (S[t].al !== id) err(id, `piste ${t} rattachée à ${S[t].al}`);
    if (vus.has(t)) err(id, `piste ${t} déjà dans ${vus.get(t)}`);
    vus.set(t, id);
  }
  const sans = (a.tr || []).filter(t => S[t]?.d === '0:00').length;
  if (sans)
    notes.push(`${id} « ${a.t} » : ${sans} piste(s) sans durée (l'extrait ne peut pas être contrôlé par la durée)`);
}
for (const [id, s] of Object.entries(S)) {
  if (!texte(s.t)) err(id, 'titre manquant');
  const dz = SONS_AUTO[id] || AL[s.al]?.reel?.deezer; // venu de Deezer (synchronisation ou repli du recensement)
  if (s.reel && !(dz ? /^d\d+-\d+$/ : /^r[0-9a-f]{8}-[0-9a-f]{8}$/).test(id))
    err(
      id,
      'identifiant instable (attendu : r + album MusicBrainz + - + enregistrement, ou d + album Deezer + - + piste)'
    );
  if (!/^\d+:[0-5]\d$/.test(s.d)) err(id, `durée invalide (${s.d})`);
  if (!vus.has(id)) err(id, 'son absent de toute tracklist');
}
for (const [id, c] of [...Object.entries(SNEP), ...Object.entries(CERTIFS_AUTO)]) {
  if (!AL[actuel(id)] && !S[actuel(id)]) err(id, 'certification d’un identifiant inconnu (certifications.js)');
  if (!Object.hasOwn(CERTIFS, c.certification)) err(id, `certification inconnue (${c.certification})`);
}
for (const [id, c] of Object.entries(SNEP_ALBUMS)) {
  if (!AL[actuel(id)]) err(id, 'certification d’un album inconnu (certifications-albums.js)');
  if (!certOf(c.certification)) err(id, `certification inconnue (${c.certification})`);
  if (!/^\d{4}(-\d{2}){0,2}$/.test(c.constat || '')) err(id, `date de constat invalide (${c.constat})`);
  if (!estSourceSnep(c.src)) err(id, 'certification sans source SNEP (certifications-albums.js)');
}
// « Classiques » (classiques.js) : chaque identifiant existe, porte le titre écrit, et n'y est qu'une fois
for (const [nom, liste, source] of [
  ['album', CLASSIQUES.albums.flat(), AL],
  ['son', CLASSIQUES.sons.flat(), S],
]) {
  const deja = new Set();
  for (const [id, titre] of liste) {
    if (!Object.hasOwn(source, id)) err(id, `${nom} classique absent du catalogue (classiques.js, « ${titre} »)`);
    else if (source[id].t !== titre) err(id, `${nom} classique : « ${titre} » écrit, « ${source[id].t} » au catalogue`);
    if (deja.has(id)) err(id, `${nom} classique écrit deux fois (classiques.js)`);
    deja.add(id);
  }
}
const disquesClassiques = new Set(CLASSIQUES.albums.flat().map(([id]) => id));
for (const [id] of CLASSIQUES.sons.flat())
  if (S[id] && !disquesClassiques.has(S[id].al)) err(id, 'son classique dont le disque n’est pas dans la liste');
for (const [id, n] of Object.entries(EXTRAITS)) {
  if (!S[id]) err(id, 'identifiant Deezer d’un son inconnu (extraits.js) : relance npm run recenser:extraits');
  if (!Number.isInteger(n) || n <= 0) err(id, `identifiant Deezer invalide (${n})`);
}
for (const [id, m] of Object.entries(MEDIAS)) {
  if (!S[id]) err(id, 'médias d’un identifiant inconnu (medias.js)');
  else if ((m.youtubeUrl && !mediaOf(S[id]).yt) || (m.soundcloudUrl && !mediaOf(S[id]).sc))
    err(id, 'adresse YouTube ou SoundCloud invalide');
}

// disques fusionnés : l'ancien a disparu, ce qui le remplace existe
for (const { retire, garde, sons } of FUSIONS) {
  if (AL[retire] || !AL[garde]) err(retire, `fusion non appliquée vers ${garde} (fusions.js)`);
  for (const [ancien, neuf] of Object.entries(sons))
    if (S[ancien] || S[neuf]?.al !== garde) err(ancien, `fusion : ${neuf} n’est pas un son de ${garde} (fusions.js)`);
}

// plusieurs artistes : au moins deux, connus, sans doublon, le principal en tête ; un son garde ceux de son album
const plusieurs = (id, ids, principal) => {
  if (!Array.isArray(ids) || ids.length < 2 || new Set(ids).size !== ids.length)
    err(id, 'artistIds : il faut au moins deux artistes différents');
  else if (ids.some(x => !ARTISTES[x] || slug(ARTISTES[x].nom) !== x)) err(id, `artistIds : artiste inconnu (${ids})`);
  else if (ids[0] !== principal) err(id, `artistIds : l’artiste principal doit être en tête (${principal})`);
};
for (const [id, a] of Object.entries(AL)) if (a.artistIds !== undefined) plusieurs(id, a.artistIds, slug(a.ar));
for (const [id, s] of Object.entries(S)) {
  if (s.artistIds === undefined || !AL[s.al]) continue;
  const album = artistIdsOf(s.al);
  if (album.every(x => s.artistIds.includes(x))) plusieurs(id, s.artistIds, album[0]);
  // il manque un artiste de l'album : seulement pour un solo déclaré, et exactement celui-là
  else if (!SOLOS[id]?.every(x => album.includes(x) && s.artistIds.includes(x)) || !album.includes(s.artistIds[0]))
    err(id, 'artistIds : il manque un artiste de l’album (un solo se déclare dans solos.json)');
}
for (const [id, seuls] of Object.entries(SOLOS))
  if (!S[id]?.artistIds || artistIdsOf(S[id].al).some(x => S[id].artistIds.includes(x) && !seuls.includes(x)))
    err(id, 'solo de solos.json non appliqué : relance npm run recenser:catalogue -- --pochettes');

// frise des vrais artistes : rien sans date valide ni source
const slugsReels = new Set(Object.keys(AL).flatMap(id => (AL[id].reel ? artistIdsOf(id) : [])));
const aujourdhui = new Date().toISOString().slice(0, 10);
const dateOk = d => {
  if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(d || '')) return false;
  const [y, m = '01', j = '01'] = d.split('-');
  const t = new Date(`${y}-${m}-${j}T00:00:00Z`);
  return !Number.isNaN(+t) && t.toISOString().slice(0, 10) === `${y}-${m}-${j}`;
};
for (const [id, liste, auto] of [
  ...Object.entries(FRISE).map(x => [...x, false]),
  ...Object.entries(EVENEMENTS_AUTO).map(x => [...x, true]),
]) {
  if (!slugsReels.has(id)) err(id, 'frise d’un artiste inconnu');
  let avant = '';
  liste.forEach((e, i) => {
    const ou = `${id}, événement ${i + 1} « ${e.t} »`;
    if (!Object.hasOwn(EVENEMENTS, e.k) || (e.k === 'sortie' && !auto)) err(ou, `type inconnu (${e.k})`);
    if (!dateOk(e.date)) err(ou, `date invalide (${e.date})`);
    else {
      if (e.date > aujourdhui) err(ou, `date future (${e.date})`);
      if (e.date.padEnd(10, '-00') < avant) err(ou, 'mal rangé : du plus ancien au plus récent');
      avant = e.date.padEnd(10, '-00');
    }
    if (!texte(e.t) || e.t.length > 45) err(ou, 'titre manquant ou de plus de 45 caractères');
    if (!texte(e.d) || e.d.length > 140) err(ou, 'texte manquant ou de plus de 140 caractères');
    if (!/^https:\/\/[^\s]+$/.test(e.src || '')) err(ou, 'source manquante ou non https');
    if (e.k === 'scene' && !texte(e.lieu)) err(ou, 'lieu manquant');
    if ((e.k === 'certif') !== Boolean(certOf(e.certification))) err(ou, `certification invalide (${e.certification})`);
  });
}
// un artiste tout juste importé n'a pas encore ses moments clés : la page les gère absents, on le rappelle sans bloquer
for (const id of slugsReels)
  if (!FRISE[id]) notes.push(`${id} : frise à compléter dans frise-evenements.js (liste vide si rien à dire)`);
for (const [id, d] of Object.entries(SORTIES))
  if (!AL[id] || !dateOk(d) || Number(d.slice(0, 4)) !== AL[id].y) err(id, `date de sortie incohérente (${d})`);

// synchronisation : pas de doublon avec le catalogue, ni entre deux passages
const parTitre = new Map();
for (const [id, a] of Object.entries(AL)) {
  if (!a.reel) continue;
  for (const ar of artistIdsOf(id)) {
    const cle = ar + '|' + slug(a.t);
    if (parTitre.has(cle) && (ALBUMS_AUTO[id] || ALBUMS_AUTO[parTitre.get(cle)]))
      err(id, `« ${a.t} » existe déjà (${parTitre.get(cle)}) : retire l’un des deux`);
    parTitre.set(cle, id);
  }
}
for (const [id, a] of Object.entries(ALBUMS_AUTO))
  if (!/^d\d+$/.test(id) || !dateOk(a.sortie) || Number(a.sortie.slice(0, 4)) !== a.y || a.sortie > aujourdhui)
    err(id, `album synchronisé incohérent (${a.sortie})`);
const cles = Object.values(EVENEMENTS_AUTO).flatMap(l => l.map(e => e.cle));
for (const c of new Set(cles.filter((c, i) => !c || cles.indexOf(c) !== i)))
  err(c || '?', 'événement en double ou sans clé (sync-auto.js)');

const artistesReels = new Set(Object.keys(AL).flatMap(id => (AL[id].reel ? artistIdsOf(id) : [])));
// un fichier déposé dans public/artistes/ n'est pris en compte que s'il porte le nom d'un artiste
for (const f of readdirSync(new URL('../public/artistes', import.meta.url))) {
  if (f.startsWith('.') || f.endsWith('.md')) continue;
  const m = /^([a-z0-9-]+)\.(webp|png|jpg)$/.exec(f);
  if (!m || !slugsReels.has(m[1])) err('public/artistes', `${f} : attendu <identifiant d'artiste>.webp, .jpg ou .png`);
}
// photos fournies à la main : un artiste du catalogue, et le fichier doit être là
for (const [id, p] of Object.entries(PHOTOS_MAISON)) {
  if (!slugsReels.has(id)) err('photos-maison', `${id} n'est pas un artiste du catalogue`);
  if (
    !/^\/artistes\/[a-z0-9-]+\.(webp|png|jpg)$/.test(p.img) ||
    !existsSync(new URL(`../public${p.img}`, import.meta.url))
  )
    err('photos-maison', `${id} : fichier absent ou mal nommé (${p.img})`);
}
for (const [id, p] of Object.entries(PHOTOS)) {
  if (!artistesReels.has(id)) err(id, 'photo d’un artiste inconnu (photos.js)');
  if (!/^https:\/\/[a-z]+\.wikimedia\.org\//.test(p.img) || !/^https:\/\/commons\.wikimedia\.org\//.test(p.page))
    err(id, 'photo hors de Wikimedia Commons');
  if (!texte(p.by) || !/^(cc by(-sa)? \d|cc0|public domain)/i.test(p.lic))
    err(id, 'photo sans auteur ou sans licence libre');
}

// la base doit connaître les mêmes punchlines que le site (elle refuse les explications sur les autres)
const sql = readFileSync(new URL('../supabase-schema.sql', import.meta.url), 'utf8');
const liste = sql.slice(sql.indexOf('-- début liste'), sql.indexOf('-- fin liste'));
const enBase = new Map([...liste.matchAll(/\('([\w-]+)', (true|false)\)/g)].map(m => [m[1], m[2] === 'true']));
for (const k of Object.keys(P)) {
  const ouverte = !S[O[k]].a[k]?.e;
  if (enBase.get(k) !== ouverte)
    err(
      k,
      `punchline absente ou périmée dans supabase-schema.sql (attendu : ('${k}', ${ouverte}), puis relancer le fichier)`
    );
}

// sous-genres (genres.js, généré) : des disques du catalogue et des clés que les puces connaissent
for (const [id, g] of Object.entries(GENRES)) {
  if (!AL[actuel(id)]) err(id, 'sous-genre d’un disque inconnu (genres.js)');
  if (!g.split(' ').every(k => Object.hasOwn(SOUS_GENRES, k))) err(id, `sous-genre inconnu (${g})`);
}

const reels = Object.values(AL).filter(a => a.reel);
// une vraie pochette qui manque se voit à l'écran : qu'elle ne passe pas inaperçue
if (reels.some(a => a.reel.vraiePochette))
  for (const [id, a] of Object.entries(AL))
    if (a.reel && a.img.startsWith('data:'))
      notes.push(`${id} « ${a.t} » (${a.ar}) : pochette de secours, voir npm run recenser:reverifier-pochettes`);
console.log(
  `${Object.keys(AL).length} albums (${reels.length} vrais, ${reels.filter(a => a.certification).length} certifiés), ${Object.keys(S).length} sons`
);
if (notes.length) console.log('\nÀ compléter :\n  ' + notes.join('\n  '));
console.log(erreurs.length ? `\n${erreurs.length} erreur(s) :\n  ` + erreurs.join('\n  ') : '\nStructure valide.');
process.exitCode = erreurs.length ? 1 : 0;
