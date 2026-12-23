/* Pochette typographique de secours (aucun visage), partagée par vers-catalogue.mjs et scripts/sync-frise.mjs. */

/* fond de pochette, étiquette de vinyle, texte : toujours une couleur de la charte */
export const PALETTE = [
  ['#E8A23A', '#E8590C', '#1A1713'],
  ['#F2A06B', '#E8438A', '#1A1713'],
  ['#7DB9DE', '#3A6EA5', '#1A1713'],
  ['#7FCB9B', '#2F8F83', '#1A1713'],
  ['#B24BD8', '#7A5CC2', '#FBF9F4'],
  ['#C47A44', '#8A4B27', '#FBF9F4'],
];
export const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Coupe un titre en lignes de 14 caractères au plus (4 lignes maximum). */
function lignes(titre) {
  const mots = titre.toUpperCase().split(/\s+/);
  const out = [];
  let cur = '';
  for (const m of mots) {
    if (cur && (cur + ' ' + m).length > 14) {
      out.push(cur);
      cur = m;
    } else cur = cur ? cur + ' ' + m : m;
  }
  if (cur) out.push(cur);
  if (out.length > 4) out.splice(3, out.length - 3, out.slice(3).join(' ').slice(0, 14) + '…');
  return out;
}

/** Pochette typographique en SVG (data URI) : aucun fichier, aucun visage. */
export function pochette(titre, artiste, annee, [bg, , fg]) {
  const L = lignes(titre);
  const long = Math.max(...L.map(l => l.length));
  const taille = long <= 8 ? 78 : long <= 11 ? 62 : 50;
  const y0 = 150;
  const texte = L.map(
    (l, i) => `<text x="36" y="${y0 + i * taille * 1.05}" font-size="${taille}" font-weight="700">${xml(l)}</text>`
  ).join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">` +
    `<rect width="500" height="500" fill="${bg}"/><rect x="0" y="420" width="500" height="80" fill="${fg}" opacity=".12"/>` +
    `<g fill="${fg}" font-family="Impact,'Arial Narrow',Arial,sans-serif">${texte}</g>` +
    `<g fill="${fg}" font-family="Arial,sans-serif"><text x="36" y="462" font-size="26" font-weight="700">${xml(artiste.toUpperCase())}</text>` +
    `<text x="464" y="462" font-size="26" text-anchor="end">${annee || ''}</text></g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
