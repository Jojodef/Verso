/* Les couleurs du monde 3D : lues dans les variables --rm-* de studio.css (bloc [data-room]), les mêmes que la pièce
   dessinée. Une ambiance de plus = un bloc de variables là-bas, rien ici. */
const NAMES = [
  'wall-l', 'wall-r', 'wall-top', 'cap-l', 'cap-r', 'floor', 'rug', 'rug-line', 'wood-top', 'wood-front', 'wood-side',
  'leg', 'pouf', 'pouf-side', 'deck-top', 'deck-front', 'deck-side', 'tv-front', 'bezel', 'metal', 'light', 'neon-1',
  'neon-2', 'frame', 'screen', 'osd', 'led', 'led-on', 'vinyl', 'groove', 'leaf-1', 'leaf-2', 'pot',
  's1', 'i1', 's2', 'i2', 's3', 'i3', 's4', 'i4',
]; // prettier-ignore

/** `el` : un élément qui porte data-room. → { 'wall-l': '#383631', …, room, glow } ; une couleur transparente vaut null. */
export function readPalette(el) {
  const css = getComputedStyle(el),
    out = { room: el.dataset.room, glow: parseFloat(css.getPropertyValue('--rm-glow')) || 0.5 };
  for (const n of NAMES) {
    const v = css.getPropertyValue('--rm-' + n).trim();
    out[n] = v.startsWith('#') ? v.slice(0, 7) : null; // sans la transparence : la lumière de la scène s'en charge
  }
  return out;
}
