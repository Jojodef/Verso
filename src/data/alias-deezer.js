/* Autres comptes Deezer sous lesquels des sons d'un artiste sont rangés (clé = identifiant de l'artiste sur Verso).
   L'identifiant du compte est exigé : « H » seul désignerait n'importe qui. Sert à la recherche de secours d'un extrait
   (lib/preview.js, tools/recensement/extraits.mjs), et seulement quand la durée du son est connue. */
export const ALIAS_DEEZER = {
  // les pistes de « 1er Cycle » sont au compte « H », pas à celui de H JeuneCrack
  'h-jeunecrack': { nom: 'H', id: 173508 },
};
