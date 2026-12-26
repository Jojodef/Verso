/* Les lieux du monde. En ajouter un : écrire places/<nom>.js (mêmes champs que disquaire.js, avec sa place `at` dans le
   monde), le mettre dans cette liste, puis l'ouvrir avec `world.focus('<nom>')`. Un module de parts/ ne connaît que le lieu
   qu'on lui donne : tous servent partout. */
import disquaire from './disquaire.js';

export const PLACES = [disquaire];
