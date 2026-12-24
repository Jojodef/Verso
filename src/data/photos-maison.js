/* Photos d'artistes fournies par le propriétaire de Verso (hors Wikimedia Commons), saisies à la main : clé = slug de l'artiste.
   Elles s'affichent en tête de la page de l'artiste et servent au visuel « Artiste » du studio.
   img : fichier dans public/artistes/, détouré, au format 4:5 · at = [x, y, côté] : cadrage carré du studio (comme photos.js)
   credit : à remplir dès que le photographe est connu, affiché sous la photo et sur les images exportées · page : lien du crédit */
export const PHOTOS_MAISON = {
  jolagreen23: { img: '/artistes/jolagreen23.webp', at: [0.48, 0.36, 0.82], credit: '', page: '' },
};
