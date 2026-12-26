/* Studio d'écoute du Disquaire : les 10 disques exposés (1 sur la platine, 9 sur les trois étagères), le thème de la
   pièce, ce que la pièce montre (`st.dq`) et le disque qu'on a posé sur la platine (`st.deck`). Le choix des disques et le
   thème sont gardés sur l'appareil (aucune table Supabase pour eux) ; ce qu'on relit est revérifié. */
import { AL, S } from '../data/index.js';
import { CLASSIQUES } from '../data/classiques.js';
import { actuel } from '../data/fusions.js';
import { mediaOf } from '../lib/media.js';
import { EDA, keysOf } from './selectors.js';
import { albumsOf, isRealSong } from './selection.js';

export const STUDIO_KEY = 'verso-studio';
/** Un studio par compte sur le même appareil : celui d'un membre ne doit pas passer au suivant. */
const keyFor = uid => (uid ? STUDIO_KEY + ':' + uid : STUDIO_KEY);
const VERSION = 1;
export const SLOTS = 10;
/** Place de l'emplacement i : la platine, puis les étagères de haut en bas, trois disques chacune. */
export const placeOf = i =>
  i === 0 ? 'Platine' : ['Étagère du haut', 'Étagère du milieu', 'Étagère du bas'][Math.floor((i - 1) / 3)];
export const THEMES = [
  ['charbon', 'Charbon & Ambre'],
  ['neon', 'Nocturne Néon'],
  ['warm', 'Warm Vinyl'],
  ['beton', 'Béton Brut'],
];

/** 'a:<album>' ou 's:<son>' du catalogue, sous son identifiant du moment ; sinon null. */
export function cleanKey(k) {
  if (typeof k !== 'string' || !/^[as]:/.test(k)) return null;
  const id = actuel(k.slice(2));
  return Object.hasOwn(k[0] === 'a' ? AL : S, id) ? k[0] + ':' + id : null;
}
/** L'album d'un disque exposé. */
export const albumOf = k => (k[0] === 'a' ? k.slice(2) : S[k.slice(2)].al);

/** Les dix emplacements d'une liste, dans l'ordre platine, puis étagères. */
const ranger = keys => Array.from({ length: SLOTS }, (_, i) => keys[i] ?? null);
/** Une seule fois chaque pochette : le premier titre ou album rencontré. */
const unDisque = keys => {
  const vus = new Set();
  return keys.filter(k => {
    const a = albumOf(k);
    if (vus.has(a)) return false;
    vus.add(a);
    return true;
  });
};

export const defaultStudio = () => ({ theme: 'charbon', slots: null });
/** `slots` = null : pas encore choisi (la pièce montre la sélection de départ). Sinon dix clés ou null, sans doublon. */
export function cleanStudio(x) {
  const theme = THEMES.some(t => t[0] === x?.theme) ? x.theme : 'charbon';
  if (!Array.isArray(x?.slots)) return { theme, slots: null };
  const vus = new Set();
  const slots = ranger(x.slots.slice(0, SLOTS).map(cleanKey)).map(k => {
    if (!k || vus.has(albumOf(k))) return null;
    vus.add(albumOf(k));
    return k;
  });
  return { theme, slots };
}

export function loadStudio(uid) {
  try {
    // chaque compte a le sien ; à sa première connexion ici, il part de celui fait sans compte
    const d = JSON.parse((uid && localStorage.getItem(keyFor(uid))) || localStorage.getItem(STUDIO_KEY));
    return d?.v === VERSION ? cleanStudio(d) : defaultStudio();
  } catch {
    return defaultStudio();
  }
}
/** Le studio de ce compte a-t-il été enregistré ici sans arriver sur le compte ? */
export function studioWaits(uid) {
  try {
    return JSON.parse(localStorage.getItem(keyFor(uid)))?.wait === true;
  } catch {
    return false;
  }
}
/** true si l'écriture a réussi. `wait` : pas encore arrivé sur le compte. */
export function saveStudio(studio, uid, wait = false) {
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify({ v: VERSION, ...studio, wait }));
    return true;
  } catch {
    return false;
  }
}

/** La sélection de départ, tant qu'on n'a rien choisi : les premiers albums classiques (data/classiques.js). */
export const starter = () =>
  ranger(
    albumsOf('cl')
      .slice(0, SLOTS)
      .map(a => 'a:' + a)
  );

/** Mes notes, pour le Récap : les albums puis les sons, les mieux notés d'abord, à égalité la plus récente. */
export const bestOf = st =>
  keysOf(st, 'r')
    .reverse()
    .map(k => [cleanKey(k), st.r[k]])
    .filter(x => x[0])
    .sort((a, b) => (a[0][0] === 'a' ? 0 : 1) - (b[0][0] === 'a' ? 0 : 1) || b[1] - a[1])
    .map(x => x[0]);

/** Ce que la pièce peut montrer : [clé de `st.dq`, nom]. */
export const SHELVES_OF = [
  ['a', 'Vitrine'],
  ['f', 'Favoris'],
  ['l', 'Écoutés'],
  ['q', 'Ma liste'],
  ['w', 'Mon top'],
];

/**
 * Ce que la pièce montre pour `tab` (une clé de SHELVES_OF) : { source, slots }.
 * Favoris et Écoutés : les plus récents, le dernier sur la platine. Ma liste : sur les étagères, la platine reste libre. Récap : mes mieux notés, albums puis sons. Ailleurs : ma vitrine (source 'mine', ou 'classics').
 */
export function roomOf(st, tab) {
  const recents = m => unDisque(keysOf(st, m).reverse().map(cleanKey).filter(Boolean));
  if (tab === 'f' || tab === 'l') return { source: tab, slots: ranger(recents(tab)) };
  if (tab === 'q') return { source: 'q', slots: ranger([null, ...recents('q')]) };
  if (tab === 'w') return { source: 'w', slots: ranger(unDisque(bestOf(st))) };
  const mine = st.studio.slots;
  return mine ? { source: 'mine', slots: mine } : { source: 'classics', slots: starter() };
}

/** Poser le disque de l'emplacement i sur la platine : il échange sa place avec celui qui y était. */
export function swap(slots, i) {
  const out = [...slots];
  [out[0], out[i]] = [out[i], out[0]];
  return out;
}

/** La pièce telle qu'on la voit : la source choisie, le disque posé à la main venu sur la platine. */
export function slotsOf(st) {
  const draft = st.studioEdit;
  if (draft) return { source: 'draft', slots: draft.slots || starter() };
  const room = roomOf(st, st.dq),
    i = st.deck ? room.slots.indexOf(st.deck) : -1;
  return i > 0 ? { source: room.source, slots: swap(room.slots, i) } : room;
}

/** Le titre qu'on écoute pour un disque : le son lui-même, sinon de l'album mon favori, mon mieux noté, son classique. */
export function trackFor(st, key) {
  if (!key) return null;
  if (key[0] === 's') return key.slice(2);
  const al = key.slice(2),
    tr = AL[al].tr,
    note = t => st.r['s:' + t] || 0;
  return (
    tr.find(t => st.f['s:' + t]) ||
    tr.filter(t => note(t) >= 4).sort((a, b) => note(b) - note(a))[0] ||
    CLASSIQUES.sons.flat().find(([t]) => S[t]?.al === al)?.[0] ||
    tr.find(isRealSong) ||
    tr[0]
  );
}

/** Le titre de la platine : celui de ce disque déjà chargé (`playing`), sinon `trackFor`. Des notes ou des favoris qui
    arrivent du compte pendant l'écoute ne doivent pas la couper. */
export function platterTrack(st, key, playing) {
  return key?.[0] === 'a' && playing && S[playing]?.al === key.slice(2) ? playing : trackFor(st, key);
}

/** Ce que l'écran de la télé affiche, selon ce qu'elle peut ouvrir : une seule ligne courte, l'écran est petit. */
export const OSD = { off: 'CH --', clip: '▶CLIP', edit: '▶EDIT', none: 'CH 00' };

/**
 * Ce que la télé peut ouvrir pour un disque : le clip officiel s'il est dans les données, sinon les edits publiés sur ce
 * disque (ceux du titre posé d'abord), sinon rien. Jamais de vidéo inventée.
 */
export function tvOf(st, key) {
  if (!key) return { kind: 'off' };
  const al = albumOf(key),
    track = trackFor(st, key);
  const clip = [track, ...(key[0] === 'a' ? AL[al].tr : [])].find(t => mediaOf(S[t]).yt);
  if (clip) return { kind: 'clip', s: clip };
  const list = EDA(st)
    .filter(e => e.al === al)
    .sort((a, b) => (b.s === track) - (a.s === track));
  return list.length ? { kind: 'edit', edit: list[0], list: list.map(e => e.id) } : { kind: 'none', al, s: track };
}

/** Pose un album à la place `at` du brouillon (sinon à la première libre) : { slots, at } avec la place suivante à
    remplir, ou la même quand on en remplace un (on peut en essayer plusieurs d'affilée). Null s'il n'y a pas de place. */
export function place(slots, al, at) {
  const i = at ?? slots.indexOf(null);
  if (i < 0 || slots.some(k => k && albumOf(k) === al)) return null;
  const next = slots.map((k, j) => (j === i ? 'a:' + al : k)),
    free = next.indexOf(null);
  return { slots: next, at: at === null || at === undefined ? null : slots[i] ? i : free < 0 ? i : free };
}
