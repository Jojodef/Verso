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
import { PALETTE, hash, pochette } from './pochette.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SORTIE = join(HERE, 'sortie');
const CIBLE = join(HERE, '..', '..', 'src', 'data', 'recense.js');
const VRAIES_POCHETTES = process.argv.includes('--pochettes');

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
    ...(a.deezer ? { deezer: a.deezer } : {}),
    pays: a.pays,
    zone: a.zone,
    debut: a.debut,
    genres: a.genres,
    bio: a.bio ? { texte: a.bio.texte, source: a.bio.source, licence: a.bio.licence, langue: a.bio.langue } : null,
  };
  for (const al of a.albums) {
    // disque venu de Deezer (repli du recensement) : mêmes identifiants que la synchronisation
    const id = al.deezer ? 'd' + al.deezer : 'r' + al.mbid.slice(0, 8);
    const couleurs = PALETTE[hash(al.deezer ? id : al.mbid) % PALETTE.length];
    const placeholder = pochette(al.titre, a.nom, al.annee, couleurs);
    const vraie = VRAIES_POCHETTES && al.pochette.existe === true;
    const img = vraie ? al.pochette.url_500 : placeholder;
    const tr = al.titres.map(t => {
      // identifiant stable : album + enregistrement MusicBrainz, jamais le numéro de piste. Si la tracklist change
      // (titre ajouté, ordre corrigé), les notes, favoris et avis restent sur le bon morceau.
      const piste = al.deezer ? t.deezer : t.mbid?.slice(0, 8);
      if (!piste) throw new Error(`${a.nom}, « ${al.titre} » : « ${t.titre} » n'a pas d'identifiant`);
      const sid = id + '-' + piste;
      if (S[sid]) throw new Error(`${a.nom}, « ${al.titre} » : identifiant ${sid} en double (« ${t.titre} »)`);
      if (!t.duree) sansDuree++;
      S[sid] = { t: t.titre, al: id, d: t.duree || '0:00', avg: 0, n: 0, l: '', a: {}, reel: true };
      return sid;
    });
    AL[id] = {
      t: al.titre,
      ar: a.nom,
      y: al.annee || 0,
      ...(al.deezer ? { sortie: al.date } : {}), // Deezer donne le jour : la frise et « Sorties récentes » s'en servent
      kd: ['EP', 'Single', 'Compilation'].includes(al.type) ? al.type : 'Album',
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
      reel: {
        artiste: a.id,
        ...(al.deezer ? { deezer: al.deezer } : { mbid: al.mbid }),
        vraiePochette: vraie,
        type: al.type,
      },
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
   Vrais artistes recensés (MusicBrainz, Wikipedia) lus par data/index.js. Pochettes : ${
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
