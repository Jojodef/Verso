/*
 * Repli Deezer du recensement : pour un artiste que MusicBrainz ne connaît pas, ou sans album ni EP, on lit sa discographie
 * sur api.deezer.com (albums, EP, singles et compilations). Les identifiants sont ceux de la synchronisation,
 * `d<album Deezer>` et `d<album>-<piste>` : le titre Deezer d'un son est dans son identifiant, l'app y prend son extrait.
 * Rien n'est inventé ; seules les adresses des pochettes sont gardées, jamais d'adresse MP3.
 */
import { DERIVE, base, dateValide, deezer, parutions, texte } from '../../scripts/sync-frise.mjs';
import { slug } from '../../src/lib/slug.js';

const TYPES = { album: 'Album', ep: 'EP', single: 'Single', compile: 'Compilation' };
const POCHETTE = /^https:\/\/cdn-images\.dzcdn\.net\/images\/cover\/[0-9a-f]{32}\/500x500[\w-]*\.jpg$/;
/** Comme le recensement MusicBrainz : apostrophes typographiques, espaces simples. */
const propre = s => texte(s, 120).replace(/['`´]/g, '’');
/** Le titre porte-t-il une mention d'édition (« Deluxe », « Réédition »…) ? */
const mention = t => base(t) !== slug(texte(t).replace(/[([]\s*(feat|ft|avec|with)\b[^)\]]*[)\]]/gi, ''));

/* ---------- outils purs (testés par discographie-deezer.test.mjs) ---------- */

/** Crédit Deezer (`contributors`) : [{ nom, deezer }], `principal` en tête ; `roles` retenus. */
export const creditDeezer = (contributors, principal, roles = ['Main']) =>
  (contributors || [])
    .filter(c => roles.includes(c.role) && Number.isInteger(c.id) && texte(c.name))
    .sort((a, b) => (b.id === principal) - (a.id === principal))
    .map(c => ({ nom: propre(c.name), deezer: c.id }));

/** Projet commun : `artiste` est co-principal d'un disque classé au nom d'un autre, et n'y est pas cité en invité. */
function commun(p, artiste) {
  const principaux = creditDeezer(p.contributors, p.artist?.id);
  const moi = principaux.find(c => c.deezer === artiste);
  if (!moi || principaux.length > 4) return false; // au-delà de quatre : une compilation
  const invite = t =>
    (String(t).match(/[([]\s*(feat|ft|avec|with)\b[^)\]]*/gi) || []).some(m => slug(m).includes(slug(moi.nom)));
  return !invite(p.title) && !(p.pistes || []).some(t => invite(t.title));
}

/** L'artiste Deezer de ce nom, exactement. À plusieurs, le plus suivi ; les autres sont rendus pour être signalés. */
export function choisirArtiste(candidats, nom) {
  const memes = candidats
    .filter(c => Number.isInteger(c.id) && c.nb_album > 0 && slug(texte(c.name)) === slug(nom))
    .sort((a, b) => b.nb_fan - a.nb_fan || a.id - b.id);
  return { choisi: memes[0] || null, autres: memes.slice(1) };
}

/**
 * Les parutions à garder, de la plus ancienne à la plus récente. `disques` : fiches Deezer `album/{id}` avec leurs
 * `pistes`. `artiste` : son identifiant Deezer. Écartés, avec la raison : participations, sorties à venir, versions
 * dérivées, doublons de titre et singles dont tous les titres sont déjà sur un album ou un EP gardé.
 */
export function trierDisques(disques, artiste, aujourdhui = new Date().toISOString().slice(0, 10)) {
  const ecartees = [];
  const refuser = (p, raison) => {
    ecartees.push({ titre: texte(p.title), date: p.release_date, raison });
    return false;
  };
  const prises = new Set();
  const siens = disques
    .filter(p => {
      if (!TYPES[p.record_type] || !dateValide(p.release_date)) return refuser(p, 'type ou date illisible');
      if (p.artist?.id !== artiste && !commun(p, artiste)) return refuser(p, 'simple participation');
      if (p.release_date > aujourdhui) return refuser(p, 'pas encore sorti');
      if (DERIVE.test(p.title)) return refuser(p, 'version dérivée (live, remix, instrumental…)');
      if (!p.pistes?.length) return refuser(p, 'aucune piste sur Deezer');
      return true;
    })
    .sort((a, b) => a.release_date.localeCompare(b.release_date) || mention(a.title) - mention(b.title) || a.id - b.id)
    .filter(p => {
      const cle = (p.record_type === 'single' ? 'single|' : 'disque|') + base(p.title);
      if (prises.has(cle)) return refuser(p, 'autre édition d’un titre déjà pris');
      prises.add(cle);
      return true;
    });
  // un single sorti avant son album : le morceau serait deux fois au catalogue, avec deux notes différentes
  const surAlbum = new Map();
  for (const p of siens)
    if (p.record_type === 'album' || p.record_type === 'ep')
      for (const t of p.pistes) surAlbum.set(base(t.title), texte(p.title));
  const gardees = siens.filter(p => {
    if (p.record_type !== 'single' || !p.pistes.every(t => surAlbum.has(base(t.title)))) return true;
    return refuser(p, `ses titres sont sur « ${surAlbum.get(base(p.pistes[0].title))} »`);
  });
  return { gardees, ecartees };
}

/**
 * `editions` d'une entrée : des identifiants d'albums Deezer qui remplacent la première sortie de même titre (le même
 * disque, avec des titres ajoutés après coup). La date reste celle de la première sortie.
 */
export function choisirEditions(disques, editions = []) {
  return editions.reduce((liste, id) => {
    const voulue = liste.find(p => p.id === id);
    if (!voulue) throw new Error(`édition Deezer ${id} : introuvable chez cet artiste`);
    const memes = liste.filter(p => p.record_type !== 'single' && base(p.title) === base(voulue.title));
    const date = memes.map(p => p.release_date).sort()[0];
    return liste
      .filter(p => p === voulue || !memes.includes(p))
      .map(p => (p === voulue ? { ...p, release_date: date } : p));
  }, disques);
}

/** `ajouts` d'un disque Deezer : quelques titres pris sur une autre parution, mis à la suite. */
export function ajouter(pistes, autres, titres) {
  const plus = titres.map((titre, i) => {
    const t = autres.find(x => slug(texte(x.title)) === slug(titre));
    if (!t) throw new Error(`« ${titre} » introuvable sur l’autre parution`);
    return { ...t, disk_number: pistes.at(-1)?.disk_number, track_position: pistes.length + i + 1 };
  });
  return [...pistes, ...plus];
}

/** « 3:07 », à partir d'un nombre entier de secondes. */
const duree = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Durée d'un titre donnée en millisecondes (MusicBrainz), null si inconnue. On arrondit à la seconde avant de découper,
 * sinon les 59,6 s de 3 min 59,6 s deviennent « 00 » sans que la minute avance (« 3:00 » au lieu de « 4:00 »). */
export const dureeMs = ms => (ms ? duree(Math.round(ms / 1000)) : null);

/**
 * Complète un disque recensé sur MusicBrainz avec le même disque sur Deezer (`complement` dans artistes.json) : sa pochette
 * quand Cover Art Archive n'en a pas, et les durées que MusicBrainz ne donne pas (titres au même nom). Rien d'autre.
 */
export function completer(album, disque) {
  const siennes = new Map(disque.pistes.map(t => [base(t.title), Math.max(0, Math.round(Number(t.duration) || 0))]));
  if (album.titres.filter(t => siennes.has(base(t.titre))).length * 2 < album.titres.length)
    throw new Error(`« ${album.titre} » : « ${texte(disque.title)} » sur Deezer n’est pas le même disque`);
  // titre rallongé sur Deezer (« Intro - La pression ») : seulement à la même place d’un disque de même longueur
  const aSaPlace = (t, i) => {
    const d = disque.pistes.length === album.titres.length && disque.pistes[i];
    return d && base(d.title).startsWith(base(t.titre) + '-') ? siennes.get(base(d.title)) : 0;
  };
  const titres = album.titres.map((t, i) => {
    const s = !t.duree && (siennes.get(base(t.titre)) || aSaPlace(t, i));
    return s ? { ...t, duree: duree(s), duree_ms: s * 1000 } : t;
  });
  const img = POCHETTE.test(disque.cover_big || '') ? disque.cover_big : null;
  const pochette =
    album.pochette.existe === false && img ? { url_500: img, existe: true, source: 'Deezer' } : album.pochette;
  return { ...album, titres, pochette };
}

/** `nom` est-il un des artistes principaux de ce disque ? Contrôle d'un identifiant saisi à la main (`deezerSeul`). */
export const estSien = (disque, nom) =>
  creditDeezer(disque.contributors, disque.artist?.id).some(c => slug(c.nom) === slug(nom));

/** Une parution Deezer au format des fichiers de sortie/ (lu par vers-catalogue.mjs). */
export function fiche(p) {
  const img = POCHETTE.test(p.cover_big || '') ? p.cover_big : null;
  const disques = new Set(p.pistes.map(t => t.disk_number || 1)).size;
  const duDisque = creditDeezer(p.contributors, p.artist?.id);
  /** Le crédit d'un titre, gardé quand il nomme quelqu'un de plus que le disque. */
  const enPlus = t => {
    const c = creditDeezer(t.contributors, p.artist?.id, ['Main', 'Featured']);
    return c.length > 1 && c.some(x => !duDisque.some(y => y.deezer === x.deezer)) ? { artistes: c } : {};
  };
  return {
    titre: propre(p.title),
    deezer: p.id,
    ...(duDisque.length > 1 ? { artistes: duDisque } : {}),
    type: TYPES[p.record_type],
    date: p.release_date,
    annee: Number(p.release_date.slice(0, 4)),
    pochette: { url_500: img, existe: !!img },
    titres: p.pistes
      .filter(t => Number.isInteger(t.id) && texte(t.title))
      .map((t, i) => {
        const s = Math.max(0, Math.round(Number(t.duration) || 0));
        return {
          disque: disques > 1 ? t.disk_number : undefined,
          n: t.track_position || i + 1,
          titre: propre(t.title),
          duree: s ? duree(s) : null,
          duree_ms: s ? s * 1000 : null,
          deezer: t.id,
          extrait: !!t.preview,
          ...enPlus(t),
        };
      }),
  };
}

/* ---------- réseau ---------- */

/** L'identifiant Deezer d'un artiste : celui d'artistes.json, sinon cherché par son nom. null s'il est introuvable. */
async function trouver({ nom, deezer: fixe }) {
  if (fixe) return { id: fixe, nom: propre((await deezer(`artist/${Number(fixe)}`)).name), autres: [] };
  const { choisi, autres } = choisirArtiste(
    (await deezer(`search/artist?limit=25&q=${encodeURIComponent(nom)}`)).data || [],
    nom
  );
  return choisi ? { id: choisi.id, nom: propre(choisi.name), autres } : null;
}

/** Une parution avec ses pistes, et les crédits de chacune (donnés par leur fiche seulement : une demande par titre). */
async function pistesEtCredits(disque) {
  for (const t of disque.pistes) t.contributors = (await deezer(`track/${Number(t.id)}`)).contributors;
  return disque;
}
const lireDisque = async id => ({
  ...(await deezer(`album/${Number(id)}`)),
  pistes: (await deezer(`album/${Number(id)}/tracks?limit=500`)).data || [],
});

/**
 * Un disque que MusicBrainz n'a pas (`{ titre, deezerSeul: <id d'album Deezer> }` dans artistes.json) : tout vient de
 * Deezer, avec les mêmes identifiants que le repli. Refusé si l'artiste n'en est pas un des principaux.
 */
export async function disqueDeezer(id, nom, ajouts) {
  const disque = await lireDisque(id);
  if (ajouts) disque.pistes = ajouter(disque.pistes, (await lireDisque(ajouts.deezer)).pistes, ajouts.titres);
  if (!estSien(disque, nom) || !disque.pistes.length)
    throw new Error(`disque Deezer ${id} : « ${texte(disque.title)} » n’est pas un disque de ${nom}`);
  return fiche(await pistesEtCredits(disque));
}

/**
 * La discographie d'une entrée d'artistes.json : { id, nom, albums, ecartees, autres, introuvables }, ou null si Deezer ne
 * connaît pas ce nom. `albums` de l'entrée (facultatif) : les titres choisis ; un titre absent est signalé, jamais remplacé.
 * `affiche` (facultatif) : l'écriture du nom à montrer, quand Deezer le colle (« Bello&Dallas »).
 */
export async function discographieDeezer(entree) {
  const a = await trouver(entree);
  if (!a) return null;
  const disques = [];
  for (const p of await parutions(a.id)) disques.push(await lireDisque(p.id));
  const { gardees, ecartees } = trierDisques(choisirEditions(disques, entree.editions), a.id);
  const voulus = entree.albums?.map(x => (typeof x === 'string' ? x : x.titre));
  const choisies = voulus ? gardees.filter(p => voulus.some(t => base(t) === base(p.title))) : gardees;
  for (const p of choisies) await pistesEtCredits(p);
  return {
    id: a.id,
    nom: entree.affiche || a.nom,
    albums: choisies.map(fiche),
    ecartees,
    autres: a.autres.map(x => ({ deezer: x.id, fans: x.nb_fan })),
    introuvables: (voulus || []).filter(t => !gardees.some(p => base(p.title) === base(t))),
  };
}
