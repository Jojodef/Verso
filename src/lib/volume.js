/* Volume des extraits de 30 s : niveau (gardé dans le localStorage, clé `verso-volume`) et muet (le temps de la visite : on ne
   revient pas sur un site muet sans savoir pourquoi). Petit magasin hors du contexte du lecteur, pour que le curseur ne redessine que
   lui-même et pas toute la tracklist. */
import { useSyncExternalStore } from 'react';

const KEY = 'verso-volume';
const LEVEL = 0.8;
const valid = v => Number.isFinite(v) && v > 0 && v <= 1;

const read = () => {
  try {
    const v = Number.parseFloat(localStorage.getItem(KEY));
    return valid(v) ? v : LEVEL;
  } catch {
    return LEVEL;
  }
};
let state = { level: read(), muted: false };
const subs = new Set();
const set = next => {
  state = { ...state, ...next };
  subs.forEach(f => f());
};

/** Règle le niveau (0 à 1). À 0 le son est coupé, et l'ancien niveau est gardé pour « rétablir ». */
export function setLevel(v) {
  if (!valid(v)) return set({ muted: true });
  set({ level: v, muted: false });
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* stockage indisponible : le réglage vaut pour la visite */
  }
}
export const toggleMute = () => set({ muted: !state.muted });

/** Applique le réglage à une balise audio, maintenant et à chaque changement ; renvoie de quoi arrêter. */
export function bindVolume(audio) {
  const apply = () => {
    audio.volume = state.level ** 2; // plus fin dans les petits niveaux, comme l'oreille
    audio.muted = state.muted; // seul réglage que Safari iOS accepte
  };
  apply();
  subs.add(apply);
  return () => subs.delete(apply);
}

const sub = f => {
  subs.add(f);
  return () => subs.delete(f);
};
export const useVolume = () => useSyncExternalStore(sub, () => state);

let locked = null;
/** iPhone et iPad : seuls les boutons de l'appareil règlent le volume, un curseur n'aurait aucun effet. */
export function volumeLocked() {
  if (locked !== null) return locked;
  const n = navigator,
    probe = new Audio();
  probe.volume = 0.5;
  // un iPad récent se présente comme un Mac, mais tactile
  return (locked =
    probe.volume !== 0.5 || /iP(hone|ad|od)/.test(n.userAgent) || (/Mac/.test(n.platform) && n.maxTouchPoints > 1));
}
