/* Carte « Profil Collector » 1080 × 1920, dessinée sur <canvas> dans le navigateur (aucune image chargée, aucun envoi).
   data = { me, tier: [seuil, vinyle, nom], ok, votes, best, badges: [texte, …] } : voir store/prestige.js. */
import { AMBER, CREAM, H, INK, W, alpha, font, grainOf, mix } from './edit25d.js';

const DISC = {
  none: ['#262725', '#0c0c0b', '#3a3b38', '#0f0f0e', '#262725'],
  or: ['#a97a22', '#f0d27a', '#9a6e1e', '#e8c765', '#a97a22', '#f4dc8c', '#a97a22'],
  platine: ['#8d9399', '#e6e9ec', '#7e848a', '#d5d9dd', '#8d9399', '#eef0f2', '#8d9399'],
  diamant: ['#dff4ff', '#a9d8f0', '#f4fbff', '#b9c8ff', '#e6fff8', '#a9d8f0', '#dff4ff'],
};
const HUE = { none: CREAM, or: '#E8C765', platine: '#D5D9DD', diamant: '#9FD8FF' };
const ui = (size, weight = 600) => `${weight} ${size}px "Instrument Sans", system-ui, sans-serif`;

function disc(g, x, y, r, kind) {
  const c = g.createConicGradient(0.35, x, y),
    L = DISC[kind];
  L.forEach((v, i) => c.addColorStop(i / (L.length - 1), v));
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = 70 * (g.canvas.width / W);
  g.shadowOffsetY = 26 * (g.canvas.width / W);
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = c;
  g.fill();
  g.restore();
  // sillons
  g.lineWidth = 1.5;
  g.strokeStyle = kind === 'none' ? 'rgba(230,225,214,.09)' : 'rgba(20,18,14,.2)';
  for (let q = r * 0.4; q < r - 6; q += 7) {
    g.beginPath();
    g.arc(x, y, q, 0, 7);
    g.stroke();
  }
  [
    [0.35, INK],
    [0.33, AMBER],
    [0.035, INK],
  ].forEach(([q, f]) => {
    g.beginPath();
    g.arc(x, y, r * q, 0, 7);
    g.fillStyle = f;
    g.fill();
  });
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.font = font(r * 0.13);
  g.fillText('VERSO/', x, y - r * 0.16);
}

/** Réduit le corps jusqu'à ce que le texte tienne dans `max`. */
const fit = (g, make, text, size, max) => {
  do g.font = make(size);
  while (g.measureText(text).width > max && (size -= 2) > 20);
};

export function drawCollector(ctx, d) {
  const g = ctx,
    kind = d.tier[1],
    hue = HUE[kind];
  g.save();
  g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / H, 0, 0);
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  g.fillRect(0, 0, W, H);
  const halo = g.createRadialGradient(W / 2, 600, 80, W / 2, 600, 900);
  halo.addColorStop(0, alpha(AMBER, 0.42));
  halo.addColorStop(0.5, alpha(AMBER, 0.12));
  halo.addColorStop(1, alpha(AMBER, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = alpha(CREAM, 0.18);
  g.lineWidth = 3;
  g.strokeRect(48, 48, W - 96, H - 96);

  // en-tête
  g.textAlign = 'left';
  g.font = font(58);
  g.fillStyle = CREAM;
  g.fillText('VERSO', 110, 160);
  g.fillStyle = AMBER;
  g.fillText('/', 110 + g.measureText('VERSO').width + 4, 160);
  g.textAlign = 'right';
  g.font = ui(32, 700);
  g.fillStyle = mix(CREAM, INK, 0.25);
  g.fillText('PROFIL COLLECTOR', W - 110, 162);

  disc(g, W / 2, 580, 310, kind);

  // identité
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  const name = '@' + d.me;
  fit(g, font, name, 150, 860);
  g.fillText(name, W / 2, 1030);
  g.font = font(62);
  g.fillStyle = hue;
  g.fillText(d.tier[2].toUpperCase(), W / 2, 1150);

  // chiffres validés par la communauté
  g.fillStyle = alpha(CREAM, 0.2);
  g.fillRect(110, 1228, W - 220, 3);
  [
    [d.ok, d.ok > 1 ? 'explications validées' : 'explication validée'],
    [d.votes, d.votes > 1 ? 'votes reçus' : 'vote reçu'],
    [d.best, d.best > 1 ? 'meilleures explications' : 'meilleure explication'],
  ].forEach(([n, label], i) => {
    const x = 110 + ((W - 220) / 6) * (i * 2 + 1);
    g.font = font(96);
    g.fillStyle = AMBER;
    g.fillText(n.toLocaleString('fr-FR'), x, 1318);
    g.fillStyle = mix(CREAM, INK, 0.2);
    fit(g, s => ui(s), label, 28, 268);
    g.fillText(label, x, 1396);
  });
  g.fillStyle = alpha(CREAM, 0.2);
  g.fillRect(110, 1450, W - 220, 3);

  // badges : étiquettes centrées, deux ou trois lignes
  const rows = [[]];
  let w = 0;
  d.badges.forEach(text => {
    fit(g, s => ui(s, 700), text, 36, 780);
    const o = { text, f: g.font, w: g.measureText(text).width + 60 };
    if (w && w + 20 + o.w > W - 200) {
      rows.push([]);
      w = 0;
    }
    rows.at(-1).push(o);
    w += (w ? 20 : 0) + o.w;
  });
  rows.slice(0, 3).forEach((row, i) => {
    let x = (W - row.reduce((t, o) => t + o.w + 20, -20)) / 2;
    const y = 1530 + i * 88;
    row.forEach(o => {
      g.beginPath();
      g.roundRect(x, y - 34, o.w, 68, 10);
      g.fillStyle = alpha(AMBER, 0.16);
      g.fill();
      g.strokeStyle = AMBER;
      g.lineWidth = 2.5;
      g.stroke();
      g.font = o.f;
      g.fillStyle = CREAM;
      g.fillText(o.text, x + o.w / 2, y + 2);
      x += o.w + 20;
    });
  });
  g.font = ui(28, 500);
  g.fillStyle = mix(CREAM, INK, 0.35);
  g.fillText('Réputation validée par la communauté', W / 2, 1806);

  g.fillStyle = g.createPattern(grainOf(1), 'repeat');
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** Image PNG 1080 × 1920. */
export function collectorPng(d) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  drawCollector(c.getContext('2d'), d);
  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('png'))), 'image/png'));
}
