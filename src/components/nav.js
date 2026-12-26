/* Les quatre onglets, partagés par l'en-tête (tablette et ordinateur) et la barre du bas (téléphone).
   Le profil n'est pas un onglet : c'est la bulle d'avatar en haut à droite. [vue, nom, icône] */
export const NAV = [
  ['home', 'Découvrir', 'co'],
  ['pl', 'Punchlines', 'qt'],
  ['ed', 'Edits', 'vd'],
  ['dq', 'Disquaire', 'tt'],
];
/** « Découvrir » reste allumé sur les pages qu'on ouvre depuis lui. */
export const navOn = (st, v) => (v === 'home' ? ['home', 'al', 'tr', 'ar', 'cat'].includes(st.v) : st.v === v);
