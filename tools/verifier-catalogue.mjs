#!/usr/bin/env node
/* Contrôle la structure du catalogue (hors ligne, instantané) : npm run verifier
   À lancer après chaque import. Code de sortie 1 s'il y a une erreur ; les « à compléter » ne bloquent pas. */
import { readFileSync } from 'node:fs';
import { AL, O, P, S } from '../src/data/index.js';
import { PHOTOS } from '../src/data/photos.js';
import { MEDIAS } from '../src/data/medias.js';
import { SNEP } from '../src/data/certifications.js';
import { CERTIFS } from '../src/lib/certif.js';
import { mediaOf } from '../src/lib/media.js';

const erreurs = [],
  notes = [];
const err = (id, m) => erreurs.push(`${id} : ${m}`);
const texte = v => typeof v === 'string' && v.trim() !== '';
const anneeMax = new Date().getFullYear() + 1;
const vus = new Map(); // son → album : un son n'appartient qu'à une tracklist

for (const [id, a] of Object.entries(AL)) {
  if (!texte(a.t) || !texte(a.ar)) err(id, 'titre ou artiste manquant');
  if (!(Number.isInteger(a.y) && a.y >= 1950 && a.y <= anneeMax)) err(id, `année invalide (${a.y})`);
  if (!['Album', 'EP', 'Single'].includes(a.kd)) err(id, `type inconnu (${a.kd})`);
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
  if (s.reel && !/^r[0-9a-f]{8}-[0-9a-f]{8}$/.test(id))
    err(id, 'identifiant instable (attendu : r + album MusicBrainz + - + enregistrement MusicBrainz)');
  if (!/^\d+:[0-5]\d$/.test(s.d)) err(id, `durée invalide (${s.d})`);
  if (!vus.has(id)) err(id, 'son absent de toute tracklist');
}
for (const [id, c] of Object.entries(SNEP)) {
  if (!AL[id] && !S[id]) err(id, 'certification d’un identifiant inconnu (certifications.js)');
  if (!Object.hasOwn(CERTIFS, c.certification)) err(id, `certification inconnue (${c.certification})`);
}
for (const [id, m] of Object.entries(MEDIAS)) {
  if (!S[id]) err(id, 'médias d’un identifiant inconnu (medias.js)');
  else if ((m.youtubeUrl && !mediaOf(S[id]).yt) || (m.soundcloudUrl && !mediaOf(S[id]).sc))
    err(id, 'adresse YouTube ou SoundCloud invalide');
}

const artistesReels = new Set(Object.values(AL).flatMap(a => (a.reel ? [a.reel.artiste] : [])));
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

const reels = Object.values(AL).filter(a => a.reel);
console.log(
  `${Object.keys(AL).length} albums (${reels.length} vrais, ${reels.filter(a => a.certification).length} certifiés), ${Object.keys(S).length} sons`
);
if (notes.length) console.log('\nÀ compléter :\n  ' + notes.join('\n  '));
console.log(erreurs.length ? `\n${erreurs.length} erreur(s) :\n  ` + erreurs.join('\n  ') : '\nStructure valide.');
process.exitCode = erreurs.length ? 1 : 0;
