/* Couleur d'accent des fiches album et son. Aucune analyse d'image dans le navigateur : l'ambre de Verso, ou la couleur
   écrite en dur dans les données (`accentColor: '#rrggbb'`, facultatif, sur l'album). */
export const ACCENT = '#C47A44';

/** Style à poser sur le conteneur de la fiche. Une couleur mal formée est ignorée. */
export const albumAccent = al => ({
  '--album-accent': /^#[0-9a-f]{6}$/i.test(al.accentColor || '') ? al.accentColor : ACCENT,
});
