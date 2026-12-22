#!/usr/bin/env node
/*
 * Convertit les fichiers de tools/recensement/sortie/ au format du catalogue de l'app (AL, S) et écrit
 * src/data/recense.js. Ce fichier est GÉNÉRÉ : on ne le modifie pas à la main, on relance ce script.
 *
 *   npm run recenser:catalogue                 # pochettes typographiques neutres (par défaut)
 *   npm run recenser:catalogue -- --pochettes  # vraies pochettes (Cover Art Archive), voir l'avertissement ci-dessous
 *
 * Règle du projet « jamais de visage d'artiste » : une vraie pochette d'album montre parfois l'artiste. Par défaut
 * on affiche donc une pochette générée (titre, artiste, année sur fond de couleur). `--pochettes` est un choix
 * à faire en connaissance de cause. Les notes, les punchlines et les clips n'existent pas dans ces sources :
 * les albums arrivent sans note (n = 0) et les sons sans punchline.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SORTIE = join(HERE, 'sortie');
const CIBLE = join(HERE, '..', '..', 'src', 'data', 'recense.js');
const VRAIES_POCHETTES = process.argv.includes('--pochettes');

/* fond de pochette, étiquette de vinyle, texte : toujours une couleur de la charte */
const PALETTE = [
  ['#E8A23A', '#E8590C', '#1A1713'],
  ['#F2A06B', '#E8438A', '#1A1713'],
  ['#7DB9DE', '#3A6EA5', '#1A1713'],
  ['#7FCB9B', '#2F8F83', '#1A1713'],
  ['#B24BD8', '#7A5CC2', '#FBF9F4'],
  ['#C47A44', '#8A4B27', '#FBF9F4'],
];
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Coupe un titre en lignes de 14 caractères au plus (4 lignes maximum). */
function lignes(titre) {
  const mots = titre.toUpperCase().split(/\s+/);
  const out = [];
  let cur = '';
  for (const m of mots) {
    if (cur && (cur + ' ' + m).length > 14) {
      out.push(cur);
      cur = m;
    } else cur = cur ? cur + ' ' + m : m;
  }
  if (cur) out.push(cur);
  if (out.length > 4) out.splice(3, out.length - 3, out.slice(3).join(' ').slice(0, 14) + '…');
  return out;
}

/** Pochette typographique en SVG (data URI) : aucun fichier, aucun visage. */
function pochette(titre, artiste, annee, [bg, , fg]) {
  const L = lignes(titre);
  const long = Math.max(...L.map(l => l.length));
  const taille = long <= 8 ? 78 : long <= 11 ? 62 : 50;
  const y0 = 150;
  const texte = L.map(
    (l, i) => `<text x="36" y="${y0 + i * taille * 1.05}" font-size="${taille}" font-weight="700">${xml(l)}</text>`
  ).join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">` +
    `<rect width="500" height="500" fill="${bg}"/><rect x="0" y="420" width="500" height="80" fill="${fg}" opacity=".12"/>` +
    `<g fill="${fg}" font-family="Impact,'Arial Narrow',Arial,sans-serif">${texte}</g>` +
    `<g fill="${fg}" font-family="Arial,sans-serif"><text x="36" y="462" font-size="26" font-weight="700">${xml(artiste.toUpperCase())}</text>` +
    `<text x="464" y="462" font-size="26" text-anchor="end">${annee || ''}</text></g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// tous les fichiers d'artistes du dossier (index.json n'est qu'un résumé du dernier lancement)
const fichiers = (await readdir(SORTIE)).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
const AL = {};
const S = {};
const ARTISTES = {};
let sansDuree = 0;

// identifiants Spotify (facultatif : `npm run recenser:spotify`) ; seuls les identifiants bien formés sont gardés
let SPOTIFY = {};
try {
  SPOTIFY = JSON.parse(await readFile(join(HERE, 'spotify.json'), 'utf8')).artistes || {};
} catch {
  console.log('Pas de spotify.json : pas de lecteur Spotify (npm run recenser:spotify pour le créer).');
}
const idSpotify = v => (typeof v === 'string' && /^[A-Za-z0-9]{22}$/.test(v) ? v : null);
let avecSpotify = 0;

for (const f of fichiers) {
  const a = JSON.parse(await readFile(join(SORTIE, f), 'utf8'));
  ARTISTES[a.id] = {
    nom: a.nom,
    mbid: a.mbid,
    pays: a.pays,
    zone: a.zone,
    debut: a.debut,
    genres: a.genres,
    bio: a.bio ? { texte: a.bio.texte, source: a.bio.source, licence: a.bio.licence, langue: a.bio.langue } : null,
  };
  for (const al of a.albums) {
    const id = 'r' + al.mbid.slice(0, 8);
    const couleurs = PALETTE[hash(al.mbid) % PALETTE.length];
    const placeholder = pochette(al.titre, a.nom, al.annee, couleurs);
    const vraie = VRAIES_POCHETTES && al.pochette.existe === true;
    const img = vraie ? al.pochette.url_500 : placeholder;
    const tr = al.titres.map(t => {
      // identifiant stable : album + enregistrement MusicBrainz, jamais le numéro de piste. Si la tracklist change
      // (titre ajouté, ordre corrigé), les notes, favoris et avis restent sur le bon morceau.
      if (!t.mbid) throw new Error(`${a.nom}, « ${al.titre} » : « ${t.titre} » n'a pas d'identifiant MusicBrainz`);
      const sid = id + '-' + t.mbid.slice(0, 8);
      if (S[sid]) throw new Error(`${a.nom}, « ${al.titre} » : identifiant ${sid} en double (« ${t.titre} »)`);
      if (!t.duree) sansDuree++;
      S[sid] = { t: t.titre, al: id, d: t.duree || '0:00', avg: 0, n: 0, l: '', a: {}, reel: true };
      return sid;
    });
    AL[id] = {
      t: al.titre,
      ar: a.nom,
      y: al.annee || 0,
      kd: al.type === 'EP' ? 'EP' : 'Album',
      gn: a.genres.slice(0, 3).join(', ') || 'Rap',
      img,
      ...(vraie ? { fb: placeholder } : {}), // pochette générée de secours si l'image distante ne se charge pas
      cl: [img, img], // pas de clip : on réutilise la pochette là où l'app attend des images de clip
      lab: couleurs[1],
      dom: couleurs[0],
      avg: 0,
      n: 0,
      tg: 'reel',
      tr,
      reel: { artiste: a.id, mbid: al.mbid, vraiePochette: vraie, type: al.type },
    };
    // lecteur Spotify : l'album si on le connaît, sinon l'artiste
    const sp = SPOTIFY[a.id];
    const alb = idSpotify(sp?.albums?.[al.mbid]);
    const art = idSpotify(sp?.artiste);
    const spotify = alb ? { k: 'album', id: alb } : art ? { k: 'artist', id: art } : null;
    if (spotify) {
      AL[id].reel.spotify = spotify;
      avecSpotify++;
    }
  }
}

const entete = `/* GÉNÉRÉ par tools/recensement/vers-catalogue.mjs le ${new Date().toISOString().slice(0, 10)} : ne pas modifier à la main.
   Vrais artistes recensés (MusicBrainz, Wikipedia) ajoutés au catalogue fictif par data/index.js. Pochettes : ${
     VRAIES_POCHETTES ? 'vraies (Cover Art Archive)' : 'typographiques neutres'
   }. */\n`;
await writeFile(
  CIBLE,
  entete +
    `export const ALR = ${JSON.stringify(AL)};\nexport const SR = ${JSON.stringify(S)};\nexport const ARTISTES = ${JSON.stringify(ARTISTES)};\n`
);
console.log(
  `${Object.keys(ARTISTES).length} artistes, ${Object.keys(AL).length} albums, ${Object.keys(S).length} sons → src/data/recense.js` +
    `\nPochettes : ${VRAIES_POCHETTES ? 'vraies' : 'typographiques neutres'}${sansDuree ? ` · ${sansDuree} titre(s) sans durée (affichés 0:00)` : ''}` +
    `\nLecteur Spotify : ${avecSpotify}/${Object.keys(AL).length} albums`
);
