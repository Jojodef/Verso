#!/usr/bin/env node
/*
 * Importer des artistes d'un bout à l'autre : recensement (MusicBrainz), réglages de synchronisation (Deezer, SNEP),
 * catalogue, extraits Deezer, photo libre, certifications SNEP, contrôle.
 *
 *   npm run importer -- "Tiakola" "Hamza"           # ou --artistes "Tiakola, Hamza" (ou la variable ARTISTES)
 *   … --hors-ligne           # sans interroger le SNEP (voir certifications.mjs)
 *   … --rapport fichier.md   # résumé des certifications
 *   npm run importer                                # sans nom : relit les certifications de tout le catalogue
 *
 * Pour choisir les albums ou lever un homonyme, remplis d'abord artistes.json (`mbid`, `albums`) : sinon les 8 plus anciens.
 * Un artiste absent de MusicBrainz, ou sans album ni EP, est lu sur Deezer (voir discographie-deezer.mjs).
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { base, lire } from '../../scripts/sync-frise.mjs';
import { slug } from '../../src/lib/slug.js';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const chemin = f => new URL(f, pathToFileURL(RACINE));
const ARTISTES_JSON = chemin('tools/recensement/artistes.json');
const CONFIG = chemin('scripts/sync-frise.config.json');
const SORTIE = chemin('tools/recensement/sortie/');

/** Noms demandés : arguments libres, puis --artistes (ou ARTISTES), séparés par des virgules. */
export function noms(args, env = '') {
  const avecValeur = new Set(['--artistes', '--rapport']);
  const libres = args.filter((a, i) => !a.startsWith('--') && !avecValeur.has(args[i - 1]));
  const i = args.indexOf('--artistes');
  const liste = [...libres, ...String(i >= 0 ? args[i + 1] : env).split(',')];
  return [
    ...new Map(
      liste
        .map(n => n.trim())
        .filter(n => slug(n))
        .map(n => [slug(n), n])
    ).values(),
  ];
}

/** Ajoute des artistes à la fin de `artistes` sans toucher au reste du fichier de réglages (une ligne par artiste). */
export function ajouterReglages(texte, nouveaux) {
  const fin = /\n {2}\}\n\}\s*$/;
  if (!fin.test(texte)) throw new Error('sync-frise.config.json : « artistes » n’est plus à la fin du fichier');
  const lignes = nouveaux.map(
    ([id, r]) => `,\n    ${JSON.stringify(id)}: { "deezer": ${r.deezer}, "snep": ${JSON.stringify(r.snep)} }`
  );
  const sortie = texte.replace(fin, m => lignes.join('') + m);
  JSON.parse(sortie);
  return sortie;
}

/** L'artiste Deezer qui correspond : même nom, et au moins un album du recensement dans sa discographie. */
export function choisirDeezer(candidats, titres) {
  const voulus = new Set(titres.map(base));
  return candidats
    .map(c => ({ ...c, communs: c.disques.filter(t => voulus.has(base(t))).length }))
    .filter(c => c.communs)
    .sort((a, b) => b.communs - a.communs || b.fans - a.fans)[0]?.id;
}

const lancer = (...args) => {
  const r = spawnSync(process.execPath, args, { cwd: RACINE, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`échec : node ${args.join(' ')}`);
};
const mettreEnForme = fichiers => lancer('node_modules/prettier/bin/prettier.cjs', '--write', ...fichiers);
const deezer = async q => JSON.parse(await lire('https://api.deezer.com/' + q, 150));

async function idDeezer(a) {
  const trouves = (await deezer(`search/artist?limit=10&q=${encodeURIComponent(a.nom)}`)).data || [];
  const candidats = [];
  for (const c of trouves.filter(x => slug(x.name) === slug(a.nom)).slice(0, 4)) {
    const d = (await deezer(`artist/${Number(c.id)}/albums?limit=100`)).data || [];
    candidats.push({ id: c.id, fans: c.nb_fan, disques: d.map(x => x.title) });
  }
  return choisirDeezer(
    candidats,
    a.albums.map(x => x.titre)
  );
}

async function principal() {
  const args = process.argv.slice(2);
  const connues = ['--artistes', '--hors-ligne', '--rapport'];
  const intruse = args.find(a => a.startsWith('--') && !connues.includes(a));
  if (intruse) throw new Error(`option inconnue : ${intruse}`);
  const demandes = noms(args, process.env.ARTISTES);
  const ids = [],
    rates = [];

  if (demandes.length) {
    const liste = JSON.parse(readFileSync(ARTISTES_JSON, 'utf8'));
    const nouveaux = demandes.filter(n => !liste.some(a => slug(a.nom) === slug(n)));
    if (nouveaux.length) {
      writeFileSync(ARTISTES_JSON, JSON.stringify([...liste, ...nouveaux.map(nom => ({ nom }))], null, 2) + '\n');
      mettreEnForme(['tools/recensement/artistes.json']);
    }
    lancer('tools/recensement/recenser.mjs', ...demandes.flatMap(n => ['--artiste', n]));

    const fiches = readdirSync(SORTIE)
      .filter(f => f.endsWith('.json') && f !== 'index.json')
      .map(f => JSON.parse(readFileSync(new URL(f, SORTIE), 'utf8')));
    const cfg = JSON.parse(readFileSync(CONFIG, 'utf8'));
    const regles = [];
    for (const n of demandes) {
      const mbid = liste.find(a => slug(a.nom) === slug(n))?.mbid;
      const a = fiches.find(x => x.mbid === mbid || slug(x.nom) === slug(n));
      if (!a) {
        rates.push(n);
        continue;
      }
      ids.push(a.id);
      if (cfg.artistes[a.id]) continue;
      const id = a.deezer || (await idDeezer(a)); // recensé sur Deezer : son identifiant est déjà connu
      if (!id) console.warn(`! ${a.nom} : artiste Deezer introuvable, à ajouter à la main dans sync-frise.config.json`);
      else regles.push([a.id, { deezer: id, snep: [a.nom.toUpperCase()] }]);
    }
    if (regles.length) writeFileSync(CONFIG, ajouterReglages(readFileSync(CONFIG, 'utf8'), regles));
    if (!ids.length) throw new Error(`aucun artiste recensé : ${rates.join(', ')}`);

    lancer('tools/recensement/reverifier-pochettes.mjs'); // une pochette restée « inconnue » lors d'une panne
    lancer('tools/recensement/vers-catalogue.mjs', '--pochettes');
    mettreEnForme(['src/data/recense.js']);
    lancer('tools/recensement/extraits.mjs', '--nouveaux');
    mettreEnForme(['src/data/extraits.js']);
    try {
      lancer('tools/recensement/photos.mjs', '--nouveaux'); // un plus : son échec n'arrête pas l'import
      mettreEnForme(['src/data/photos.js']);
    } catch (e) {
      console.warn(`! photos non mises à jour (${e.message}) : relance npm run recenser:photos -- --nouveaux`);
    }
    try {
      lancer('tools/recensement/labels.mjs', '--nouveaux'); // pour le dos de la pochette : un plus, lui aussi
      mettreEnForme(['src/data/labels.js']);
    } catch (e) {
      console.warn(`! labels non mis à jour (${e.message}) : relance npm run recenser:labels -- --nouveaux`);
    }
    try {
      lancer('tools/recensement/genres.mjs', '--nouveaux'); // les filtres de sous-genres
      mettreEnForme(['src/data/genres.js']);
    } catch (e) {
      console.warn(`! sous-genres non mis à jour (${e.message}) : relance npm run recenser:genres -- --nouveaux`);
    }
  }

  const i = args.indexOf('--rapport');
  lancer(
    'tools/recensement/certifications.mjs',
    ...ids.flatMap(id => ['--artiste', id]),
    ...(args.includes('--hors-ligne') ? ['--hors-ligne'] : []),
    ...(i >= 0 ? ['--rapport', args[i + 1]] : [])
  );
  lancer('tools/verifier-catalogue.mjs');
  if (rates.length) throw new Error(`non recensés (nom à vérifier dans le rapport ci-dessus) : ${rates.join(', ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  principal().catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
