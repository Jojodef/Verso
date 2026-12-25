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
import { regrouper, solo } from './credits.mjs';
import { PALETTE, hash, pochette } from './pochette.mjs';
import { joinNames } from '../../src/lib/names.js';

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
// durées que MusicBrainz ne donne pas, relevées sur la piste Deezer vérifiée du même disque (clé = id du son)
const DUREES = JSON.parse(await readFile(join(HERE, 'durees.json'), 'utf8'));
// pistes d'un projet commun faites par un seul de ses artistes (clé = id du son)
const SOLOS = JSON.parse(await readFile(join(HERE, 'solos.json'), 'utf8'));

// identifiants Spotify (facultatif : `npm run recenser:spotify`) ; seuls les identifiants bien formés sont gardés
let SPOTIFY = {};
try {
  SPOTIFY = JSON.parse(await readFile(join(HERE, 'spotify.json'), 'utf8')).artistes || {};
} catch {
  console.log('Pas de spotify.json : pas de lecteur Spotify (npm run recenser:spotify pour le créer).');
}
const idSpotify = v => (typeof v === 'string' && /^[A-Za-z0-9]{22}$/.test(v) ? v : null);
let avecSpotify = 0;

const fiches = [];
for (const f of fichiers) {
  const a = JSON.parse(await readFile(join(SORTIE, f), 'utf8'));
  fiches.push(a);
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
}

// pour reconnaître un crédit Deezer : les identifiants des réglages de la synchronisation complètent ceux du recensement
const reglages = JSON.parse(await readFile(join(HERE, '..', '..', 'scripts', 'sync-frise.config.json'), 'utf8'));
const annuaire = Object.fromEntries(
  Object.entries(ARTISTES).map(([id, a]) => [id, { ...a, deezer: a.deezer || reglages.artistes[id]?.deezer }])
);
// disque venu de Deezer (repli du recensement) : mêmes identifiants que la synchronisation
const idDe = al => (al.deezer ? 'd' + al.deezer : 'r' + al.mbid.slice(0, 8));
const { disques, inconnus } = regrouper(fiches, annuaire, idDe);

for (const { id, artistes, album: al, titres } of disques) {
  const a = ARTISTES[artistes[0]]; // le principal
  const couleurs = PALETTE[hash(al.deezer ? id : al.mbid) % PALETTE.length];
  const placeholder = pochette(al.titre, joinNames(artistes.map(x => ARTISTES[x].nom)), al.annee, couleurs);
  const vraie = VRAIES_POCHETTES && al.pochette.existe === true;
  const img = vraie ? al.pochette.url_500 : placeholder;
  const tr = titres.map(t => {
    // identifiant stable : album + enregistrement MusicBrainz, jamais le numéro de piste. Si la tracklist change
    // (titre ajouté, ordre corrigé), les notes, favoris et avis restent sur le bon morceau.
    const piste = al.deezer ? t.deezer : t.mbid?.slice(0, 8);
    if (!piste) throw new Error(`${a.nom}, « ${al.titre} » : « ${t.titre} » n'a pas d'identifiant`);
    const sid = id + '-' + piste;
    if (S[sid]) throw new Error(`${a.nom}, « ${al.titre} » : identifiant ${sid} en double (« ${t.titre} »)`);
    const duree = t.duree || DUREES[sid];
    if (!duree) sansDuree++;
    S[sid] = {
      t: t.titre,
      al: id,
      d: duree || '0:00',
      avg: 0,
      n: 0,
      l: '',
      a: {},
      reel: true,
      ...(SOLOS[sid]
        ? { artistIds: solo(artistes, t.artistIds, SOLOS[sid]) }
        : t.artistIds
          ? { artistIds: t.artistIds }
          : {}),
    };
    return sid;
  });
  AL[id] = {
    t: al.titre,
    ar: a.nom,
    ...(artistes.length > 1 ? { artistIds: artistes } : {}),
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
      artiste: artistes[0],
      ...(al.deezer ? { deezer: al.deezer } : { mbid: al.mbid }),
      vraiePochette: vraie,
      ...(vraie && al.pochette.source ? { pochette: al.pochette.source } : {}), // « Deezer » : complément d’un disque MusicBrainz
      type: al.type,
    },
  };
  // lecteur Spotify : l'album si on le connaît, sinon l'artiste
  const sp = SPOTIFY[artistes[0]];
  const alb = idSpotify(sp?.albums?.[al.mbid]);
  const art = idSpotify(sp?.artiste);
  const spotify = alb ? { k: 'album', id: alb } : art ? { k: 'artist', id: art } : null;
  if (spotify) {
    AL[id].reel.spotify = spotify;
    avecSpotify++;
  }
}

const perdus = Object.keys(SOLOS).filter(id => !S[id]);
if (perdus.length) throw new Error(`solos.json : sons absents du catalogue (${perdus.join(', ')})`);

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
const communs = Object.values(AL).filter(a => a.artistIds).length;
const invites = Object.values(S).filter(x => x.artistIds).length;
console.log(`Plusieurs artistes : ${communs} disque(s), ${invites} son(s) avec un invité du catalogue`);
for (const x of inconnus) console.log(`  – crédité sur « ${x.disque} » mais pas au catalogue : ${x.nom}`);
