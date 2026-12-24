/* Comment nommer un disque selon son type (AL[…].kd) : « l’album », « l’EP », « le single », « la compilation ». */
const MOTS = {
  Album: { le: 'l’album', ce: 'cet album', du: 'de l’album' },
  EP: { le: 'l’EP', ce: 'cet EP', du: 'de l’EP' },
  Single: { le: 'le single', ce: 'ce single', du: 'du single' },
  Compilation: { le: 'la compilation', ce: 'cette compilation', du: 'de la compilation' },
};
const mots = kd => MOTS[kd] || MOTS.Album;
export const leDisque = kd => mots(kd).le;
export const ceDisque = kd => mots(kd).ce;
export const duDisque = kd => mots(kd).du;

/** « 1 titre », « 2 titres ». */
export const titres = n => `${n} titre${n > 1 ? 's' : ''}`;
