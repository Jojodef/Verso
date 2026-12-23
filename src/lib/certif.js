/** Certifications (type SNEP) d'un album ou d'un single : champ facultatif `certification` dans les données. */
export const CERTIFS = {
  none: '',
  or: 'OR',
  'double-or': '2× OR', // ancien palier du SNEP
  platine: 'PLATINE',
  'double-platine': '2× PLATINE',
  'triple-platine': '3× PLATINE',
  diamant: 'DIAMANT',
  'double-diamant': '2× DIAMANT',
  'triple-diamant': '3× DIAMANT',
  'quadruple-diamant': '4× DIAMANT',
};

/** Valeur valide et différente de « none », sinon null (une valeur inconnue est ignorée). */
export const certOf = x => (typeof x === 'string' && x !== 'none' && Object.hasOwn(CERTIFS, x) ? x : null);

/** Couleur du vinyle de chaque certification (halo de l'en-tête et pastille des métadonnées). */
export const CERT_HUE = {
  or: '#e8c765',
  'double-or': '#e8c765',
  platine: '#d5d9dd',
  'double-platine': '#d5d9dd',
  'triple-platine': '#d5d9dd',
  diamant: '#9fd8ff',
  'double-diamant': '#9fd8ff',
  'triple-diamant': '#c9a0ff',
  'quadruple-diamant': '#c47a44',
};
