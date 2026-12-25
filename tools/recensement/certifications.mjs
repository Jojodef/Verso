#!/usr/bin/env node
/*
 * Certifications SNEP de tous les albums du catalogue → src/data/certifications-albums.js (généré). data/index.js le fusionne
 * dans `AL[…].certification` : la donnée survit à une régénération de recense.js, et le vinyle des cartes suit tout seul.
 *
 *   npm run recenser:certifications                      # interroge le SNEP (tout l'historique) + les frises du projet
 *   npm run recenser:certifications -- --hors-ligne      # seulement les certifications déjà sourcées au SNEP dans les frises
 *   … --artiste jul          # un artiste (répétable)
 *   … --dry-run              # montre, n'écrit rien
 *   … --rapport fichier.md   # écrit aussi le résumé dans un fichier
 *
 * Règles : on ne recopie que le SNEP (jamais Wikipédia ni la presse) ; on ajoute ou on monte un niveau, on ne retire jamais.
 * Titres : même titre, ponctuation et zéro devant un numéro à part (« MILS » = « M.I.L.S. », « Vol. 01 » = « VOL.1 »). Le SNEP
 * range une réédition sous son nouveau titre : l'ajouter à `reeditions` (sync-frise.config.json), seulement si une source
 * (MusicBrainz, Wikipédia) dit que c'est le même album réédité. Une suite, avec d'autres morceaux, n'en est pas une.
 * Entrée fausse : la retirer du fichier généré et ajouter « certif:<id de l'album> » à `ignorer` (scripts/sync-frise.config.json).
 * Le robots.txt du SNEP refuse les robots d'IA : la lecture en ligne se lance à la main ou par GitHub Actions (case
 * « certifications » du workflow), pas par un assistant.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SNEP_URL, base, estInterprete, lire, lireSnep, texte } from '../../scripts/sync-frise.mjs';
import { CERTIFS } from '../../src/lib/certif.js';

const RACINE = new URL('../..', import.meta.url);
const CIBLE = new URL('src/data/certifications-albums.js', RACINE);
const CLIENT = { 'User-Agent': 'certifications-albums/1.0 (script à la demande, une page à la fois)' };
const PAUSE = 2500; // ms entre deux pages
const PAGES_MAX = 40; // par nom cherché, garde-fou
const RANGS = Object.keys(CERTIFS).slice(1); // de « or » au plus haut

/* ---------- outils purs (testés par certifications.test.mjs) ---------- */

export const rang = n => RANGS.indexOf(n);

/** La source est-elle la base du SNEP, ou sa copie archivée ? */
export const estSourceSnep = src => {
  try {
    const u = new URL(src);
    if (u.hostname === 'snepmusique.com') return true;
    return u.hostname === 'web.archive.org' && /^\/web\/\d+\/https?:\/\/(www\.)?snepmusique\.com\//.test(u.pathname);
  } catch {
    return false;
  }
};

/** Titre sans ponctuation, espaces, ni zéro devant un numéro (« Vol. 01 » = « VOL.1 »). */
const serre = t =>
  base(t)
    .split('-')
    .map(mot => mot.replace(/^0+(?=\d)/, ''))
    .join('');

/** Album visé, chez un artiste : même titre, sinon à la ponctuation près, sinon le titre d'une réédition déclarée
 *  (`reeditions` : id d'album → titres). Deux disques possibles : l'année de sortie tranche, sinon aucun. */
export function trouverAlbum(albums, titre, sortie, reeditions = {}) {
  const b = base(titre);
  if (!b) return null;
  const s = serre(titre);
  let c = albums.filter(([, a]) => base(a.t) === b);
  if (!c.length) c = albums.filter(([, a]) => serre(a.t) === s);
  if (!c.length) c = albums.filter(([id]) => reeditions[id]?.some(t => serre(t) === s));
  if (c.length > 1 && sortie) c = c.filter(([, a]) => Math.abs(a.y - Number(sortie.slice(0, 4))) <= 1);
  return c.length === 1 ? c[0][0] : null;
}

/** Titre du disque dont parle un événement « certif » d'une frise, ou null (single, ou titre sans guillemets). */
export function titreAlbum(e) {
  if (e.k !== 'certif' || /\bsingle\b/i.test(e.t)) return null; // la description, elle, peut citer un single
  if (e.cle && e.cle.split(':')[2] !== 'album') return null; // carte de la synchronisation : « snep:artiste:type:… »
  return e.t.match(/^«\s*([^»]+?)\s*»/)?.[1] ?? null;
}

/** Certifications d'albums racontées par les frises, rangées selon leur source : SNEP, ou ailleurs (jamais recopiées). */
export function depuisFrise(evenements, albums, reeditions) {
  const snep = [],
    ailleurs = [];
  for (const e of evenements) {
    const titre = titreAlbum(e);
    const id = titre && trouverAlbum(albums, titre, undefined, reeditions);
    if (!id) continue;
    (estSourceSnep(e.src) ? snep : ailleurs).push({ id, certification: e.certification, constat: e.date, src: e.src });
  }
  return { snep, ailleurs };
}

/** Lignes lues au SNEP → albums du catalogue. `orphelines` : certifications d'albums qui ne sont pas sur le site. */
export function depuisSnep(lignes, albums, noms, reeditions) {
  const trouves = [],
    orphelines = [];
  for (const l of lignes) {
    if (l.type !== 'album' || !estInterprete(l.artiste, noms)) continue;
    const id = l.niveau && trouverAlbum(albums, l.titre, l.sortie, reeditions);
    if (!id) orphelines.push(l);
    else
      trouves.push({
        id,
        certification: l.niveau,
        constat: l.constat,
        src: `${SNEP_URL}?interprete=${encodeURIComponent(l.artiste)}&titre=${encodeURIComponent(l.titre)}`,
      });
  }
  return { trouves, orphelines };
}

/** Le plus haut niveau par album ; à niveau égal, l'entrée déjà connue reste. Un niveau inconnu est ignoré. */
export function fusionner(avant, trouves) {
  const out = { ...avant };
  for (const { id, ...c } of trouves) if (rang(c.certification) > rang(out[id]?.certification)) out[id] = c;
  return out;
}

/* ---------- réseau ---------- */

/** Toutes les certifications d'un nom au SNEP, page après page, jusqu'à la fin de la liste. */
export async function historique(nom, alerte, pause = PAUSE) {
  const lignes = [],
    vues = new Set();
  for (let page = 1; page <= PAGES_MAX; page++) {
    let r;
    try {
      const url = `${SNEP_URL}${page > 1 ? `page/${page}` : ''}?interprete=${encodeURIComponent(nom)}`;
      r = lireSnep(await lire(url, pause, CLIENT));
    } catch (e) {
      if (page === 1) throw e;
      if (!/réponse 404|aucune certification reconnue/.test(e.message))
        alerte(`SNEP, ${nom} : lecture arrêtée à la page ${page} (${texte(e.message)})`);
      break;
    }
    const empreinte = JSON.stringify(r[0]);
    if (vues.has(empreinte)) break; // la même page rendue une seconde fois : c'était la dernière
    vues.add(empreinte);
    lignes.push(...r);
  }
  return lignes;
}

/* ---------- programme ---------- */

async function principal() {
  const args = process.argv.slice(2);
  const opt = n => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const connues = ['--hors-ligne', '--dry-run', '--artiste', '--rapport'];
  const intruse = args.find(a => a.startsWith('--') && !connues.includes(a));
  if (intruse) throw new Error(`option inconnue : ${intruse}`);
  const horsLigne = args.includes('--hors-ligne');

  const cfg = JSON.parse(readFileSync(new URL('scripts/sync-frise.config.json', RACINE), 'utf8'));
  const { AL, ARTISTES, FRISE, artistIdsOf, artistLine } = await import('../../src/data/index.js');
  const { SNEP } = await import('../../src/data/certifications.js');
  const { SNEP_ALBUMS } = await import('../../src/data/certifications-albums.js');

  const seuls = args.flatMap((a, i) => (a === '--artiste' ? [args[i + 1]] : []));
  const inconnu = seuls.find(id => !ARTISTES[id]);
  if (seuls.length && inconnu !== undefined) throw new Error(`artiste inconnu : ${inconnu}`);
  const ignorer = new Set(cfg.ignorer);
  const refuse = id => ignorer.has('certif:' + id);

  const trouves = [],
    ailleurs = [],
    orphelines = [],
    alertes = [];
  const alerte = m => {
    alertes.push(m);
    if (process.env.GITHUB_ACTIONS) console.log(`::warning::${m.replace(/%/g, '%25')}`);
  };

  let lus = 0,
    pannes = 0;
  for (const id of seuls.length ? seuls : Object.keys(ARTISTES)) {
    // un single n'est pas un album : une certification d'album au même titre ne doit pas s'y poser
    // un projet commun se cherche chez chacun de ses artistes
    const albums = Object.entries(AL).filter(
      ([al, a]) => a.reel && artistIdsOf(al).includes(id) && a.kd !== 'Single' && !refuse(al)
    );
    if (!albums.length) continue;
    const nom = ARTISTES[id].nom;
    const f = depuisFrise(FRISE[id] || [], albums, cfg.reeditions);
    trouves.push(...f.snep);
    ailleurs.push(...f.ailleurs);

    if (horsLigne || pannes >= 3) continue;
    const noms = cfg.artistes[id]?.snep ?? [nom.toUpperCase()]; // un artiste tout juste importé n'est pas encore réglé
    const lignes = [];
    let lu = false;
    for (const q of noms) {
      try {
        lignes.push(...(await historique(q, alerte)));
        lu = true;
      } catch (e) {
        alerte(`SNEP, ${nom} (« ${q} ») : ${texte(e.message)}`);
      }
    }
    if (lu) (lus++, (pannes = 0));
    else if (++pannes === 3) alerte('SNEP : trois artistes illisibles de suite, on arrête d’interroger le site.');
    const s = depuisSnep(lignes, albums, noms, cfg.reeditions);
    trouves.push(...s.trouves);
    orphelines.push(...s.orphelines.map(l => ({ nom, ...l })));
  }

  const gardees = Object.fromEntries(Object.entries(SNEP_ALBUMS).filter(([id]) => AL[id] && !refuse(id)));
  const apres = fusionner(
    gardees,
    trouves.filter(t => rang(t.certification) > rang(SNEP[t.id]?.certification))
  );

  const parArtiste = ([a], [b]) => AL[a].ar.localeCompare(AL[b].ar, 'fr') || AL[a].y - AL[b].y || a.localeCompare(b);
  const disque = id => `**${artistLine(id)}** · ${AL[id].t} (${AL[id].y})`;
  const changes = Object.entries(apres)
    .filter(([id, c]) => rang(c.certification) > rang(AL[id].certification))
    .sort(parArtiste)
    .map(
      ([id, c]) =>
        `${disque(id)} : ${AL[id].certification ? CERTIFS[AL[id].certification] : 'noir'} → ${CERTIFS[c.certification]}`
    );
  // annoncé par une autre source à un niveau que le SNEP (ce qu'on en a lu) ne confirme pas
  const aConfirmer = Object.entries(fusionner({}, ailleurs))
    .filter(([id, c]) => rang(c.certification) > rang(apres[id]?.certification ?? AL[id].certification))
    .sort(parArtiste)
    .map(([id, c]) => `${disque(id)} : ${CERTIFS[c.certification]} selon ${new URL(c.src).hostname}`);
  const sansDisque = [...new Set(orphelines.map(l => `${l.nom} · ${texte(l.titre)} : ${texte(l.brut)}`))];

  const bloc = (titre, l) => (l.length ? `\n### ${titre} (${l.length})\n\n${l.map(x => '- ' + x).join('\n')}\n` : '');
  const propre = s => s.replace(/@/g, '@\u200b').replace(/</g, '&lt;').replace(/`/g, "'");
  const resume =
    `\n## Certifications des albums (${horsLigne ? 'hors ligne : frises du projet' : 'SNEP et frises du projet'})\n` +
    (changes.length ? '' : '\nAucun vinyle ne change de couleur.\n') +
    propre(
      bloc('Vinyles qui changent de couleur', changes) +
        bloc('Annoncées ailleurs, non confirmées par le SNEP : rien n’est changé', aConfirmer) +
        bloc('Certifiés au SNEP mais sans album correspondant sur le site', sansDisque) +
        bloc('Avertissements', alertes)
    );
  console.log(resume);
  if (opt('--rapport')) writeFileSync(opt('--rapport'), resume);
  if (!horsLigne && !lus) {
    process.exitCode = 1;
    console.error('SNEP illisible : rien n’a été vérifié en ligne. Relance plus tard, ou utilise --hors-ligne.');
  }

  if (args.includes('--dry-run')) return console.log('Essai (--dry-run) : aucun fichier modifié.');
  if (JSON.stringify(apres) === JSON.stringify(SNEP_ALBUMS)) return console.log('Fichier de certifications inchangé.');
  await enregistrer(Object.entries(apres).sort(parArtiste), AL);
}

/** Écrit le fichier généré, puis lance verifier ; s'il refuse, le fichier est remis comme avant. */
async function enregistrer(entrees, AL) {
  let code =
    '/* GÉNÉRÉ par tools/recensement/certifications.mjs (npm run recenser:certifications) : certifications SNEP des albums.\n' +
    '   Fusionné par data/index.js (le plus haut niveau gagne). Ne pas modifier à la main, sauf pour retirer une entrée fausse\n' +
    '   (et ajouter « certif:<id> » à `ignorer` dans scripts/sync-frise.config.json). */\n' +
    'export const SNEP_ALBUMS = {\n' +
    entrees
      .map(([id, c]) => `  ${JSON.stringify(id)}: ${JSON.stringify(c)}, // ${texte(`${AL[id].ar}, ${AL[id].t}`)}\n`)
      .join('') +
    '};\n';
  try {
    const prettier = await import('prettier');
    const f = fileURLToPath(CIBLE);
    code = await prettier.format(code, { ...(await prettier.resolveConfig(f)), filepath: f });
  } catch {
    console.log('Prettier absent : fichier écrit sans mise en forme.');
  }
  const avant = readFileSync(CIBLE, 'utf8');
  const ecrire = s => {
    const tmp = new URL('certifications-albums.js.tmp', CIBLE);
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
    throw new Error(`verifier refuse le résultat, le fichier est remis comme avant :\n${v.stdout}${v.stderr}`);
  }
  console.log(`src/data/certifications-albums.js mis à jour (${entrees.length} album(s)), verifier OK.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  principal().catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
