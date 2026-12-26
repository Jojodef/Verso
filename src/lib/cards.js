/* Cartes à partager, dessinées sur <canvas> dans le navigateur, en Story (1080 × 1920) ou en carré (1080 × 1080) :
     carte « profil » : { me, tier: [seuil, vinyle, nom], xp, chiffres: [[valeur, libellé], …], badges: [texte, …] }
     carte « top9 » :   { me, titre, disques: [{ img | null, titre, artiste }, …] } (neuf au plus)
   En Story, tout ce qui se lit tient entre y ≈ 250 et 1520, hors des barres des réseaux. */
import { AMBER, CREAM, INK, W, alpha, font, grainOf, mix } from './edit25d.js';

/** [clé, nom, hauteur] */
export const FORMATS = [
  ['story', 'Story 9:16', 1920],
  ['carre', 'Carré', 1080],
];
export const hauteur = format => FORMATS.find(f => f[0] === format)[2];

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

/** « VERSO/ », à gauche de x, ou fini à x (`droite`). */
function marque(g, x, y, size, droite) {
  g.font = font(size);
  g.textAlign = 'left';
  const w = g.measureText('VERSO').width,
    x0 = droite ? x - w - g.measureText('/').width - 4 : x;
  g.fillStyle = CREAM;
  g.fillText('VERSO', x0, y);
  g.fillStyle = AMBER;
  g.fillText('/', x0 + w + 4, y);
}

function fond(g, h) {
  g.fillStyle = INK;
  g.fillRect(0, 0, W, h);
  const halo = g.createRadialGradient(W / 2, h * 0.3, 80, W / 2, h * 0.3, 900);
  halo.addColorStop(0, alpha(AMBER, 0.34));
  halo.addColorStop(0.5, alpha(AMBER, 0.1));
  halo.addColorStop(1, alpha(AMBER, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, W, h);
  g.strokeStyle = alpha(CREAM, 0.16);
  g.lineWidth = 3;
  g.strokeRect(36, 36, W - 72, h - 72);
}

/* ── carte « profil » ── */

const PROFIL = {
  story: { tete: 290, disque: [575, 215], nom: 912, palier: 1032, xp: 1112, ligne: 1175, badges: 1432 },
  carre: { tete: 100, disque: [338, 172], nom: 622, palier: 725, xp: 798, ligne: 852, badges: 0 },
};

function profil(g, d, format) {
  const P = PROFIL[format],
    kind = d.tier[1];
  marque(g, 92, P.tete, 58);
  g.textAlign = 'right';
  g.font = ui(30, 700);
  g.fillStyle = mix(CREAM, INK, 0.25);
  g.fillText('MON PALIER', W - 92, P.tete + 2);
  disc(g, W / 2, P.disque[0], P.disque[1], kind);

  g.textAlign = 'center';
  g.fillStyle = CREAM;
  fit(g, font, '@' + d.me, 128, 880);
  g.fillText('@' + d.me, W / 2, P.nom);
  g.fillStyle = HUE[kind];
  fit(g, font, d.tier[2].toUpperCase(), 62, 880);
  g.fillText(d.tier[2].toUpperCase(), W / 2, P.palier);
  g.fillStyle = CREAM;
  g.font = ui(46, 700);
  g.fillText(`${d.xp.toLocaleString('fr-FR')} XP`, W / 2, P.xp);

  // chiffres clés
  g.fillStyle = alpha(CREAM, 0.2);
  g.fillRect(92, P.ligne, W - 184, 3);
  g.fillRect(92, P.ligne + 186, W - 184, 3);
  d.chiffres.forEach(([n, label], i) => {
    const pas = (W - 184) / d.chiffres.length,
      x = 92 + pas * (i + 0.5);
    g.font = font(84);
    g.fillStyle = AMBER;
    g.fillText(String(n), x, P.ligne + 74);
    g.fillStyle = mix(CREAM, INK, 0.2);
    fit(g, s => ui(s), label, 28, pas - 20);
    g.fillText(label, x, P.ligne + 146);
  });

  if (!P.badges) return;
  // badges : étiquettes centrées, deux lignes au plus
  const rows = [[]];
  let w = 0;
  d.badges.forEach(text => {
    fit(g, s => ui(s, 700), text, 32, 780);
    const o = { text, f: g.font, w: g.measureText(text).width + 56 };
    if (w && w + 18 + o.w > W - 180) {
      rows.push([]);
      w = 0;
    }
    rows.at(-1).push(o);
    w += (w ? 18 : 0) + o.w;
  });
  rows.slice(0, 2).forEach((row, i) => {
    if (!row.length) return;
    let x = (W - row.reduce((t, o) => t + o.w + 18, -18)) / 2;
    const y = P.badges + i * 76;
    row.forEach(o => {
      g.beginPath();
      g.roundRect(x, y - 30, o.w, 60, 10);
      g.fillStyle = alpha(AMBER, 0.16);
      g.fill();
      g.strokeStyle = AMBER;
      g.lineWidth = 2.5;
      g.stroke();
      g.font = o.f;
      g.fillStyle = CREAM;
      g.fillText(o.text, x + o.w / 2, y + 2);
      x += o.w + 18;
    });
  });
}

/* ── carte « top 9 » ── */

const TOP9 = {
  story: { titre: 292, x: 60, y: 372, cote: 960, pied: 1412 },
  carre: { titre: 100, x: 141, y: 160, cote: 798, pied: 0 },
};

/** Découpe un texte en lignes de `max` de large, `n` au plus (la dernière finit par « … » s'il en reste). */
function lignes(g, texte, max, n) {
  const out = [];
  for (const mot of texte.split(' ')) {
    const essai = out.length ? out.at(-1) + ' ' + mot : mot;
    if (out.length && g.measureText(essai).width <= max) out[out.length - 1] = essai;
    else out.push(mot);
  }
  if (out.length > n) {
    out.length = n;
    out[n - 1] += '…';
  }
  return out.map(l => {
    while (g.measureText(l).width > max && l.length > 2) l = l.slice(0, -2) + '…';
    return l;
  });
}

/** Une pochette, entière et nue ; sans image, le titre et l'artiste écrits ; place vide en pointillés. */
function pochette(g, d, x, y, c) {
  g.save();
  g.beginPath();
  g.roundRect(x, y, c, c, 6);
  if (!d) {
    g.setLineDash([12, 10]);
    g.strokeStyle = alpha(CREAM, 0.22);
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    return;
  }
  g.clip();
  if (d.img) {
    const k = Math.max(c / d.img.naturalWidth, c / d.img.naturalHeight),
      w = d.img.naturalWidth * k,
      h = d.img.naturalHeight * k;
    g.drawImage(d.img, x + (c - w) / 2, y + (c - h) / 2, w, h);
  } else {
    g.fillStyle = '#262C27';
    g.fillRect(x, y, c, c);
    g.textAlign = 'center';
    g.fillStyle = CREAM;
    g.font = ui(c * 0.11, 700);
    const t = lignes(g, d.titre, c - 30, 3);
    t.forEach((l, i) => g.fillText(l, x + c / 2, y + c * 0.45 + (i - (t.length - 1) / 2) * c * 0.14));
    g.fillStyle = mix(CREAM, INK, 0.3);
    g.font = ui(c * 0.075, 500);
    g.fillText(lignes(g, d.artiste, c - 30, 1)[0], x + c / 2, y + c * 0.85);
  }
  g.restore();
}

function top9(g, d, format) {
  const P = TOP9[format],
    gap = 12,
    c = (P.cote - gap * 2) / 3;
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  fit(g, font, d.titre.toUpperCase(), 70, 880);
  g.fillText(d.titre.toUpperCase(), W / 2, P.titre);
  for (let i = 0; i < 9; i++)
    pochette(g, d.disques[i], P.x + (i % 3) * (c + gap), P.y + Math.floor(i / 3) * (c + gap), c);
  if (P.pied) {
    g.textAlign = 'center';
    g.fillStyle = CREAM;
    fit(g, font, '@' + d.me, 62, 880);
    g.fillText('@' + d.me, W / 2, P.pied);
    g.font = font(44);
    const demi = (g.measureText('VERSO/').width + 4) / 2;
    marque(g, W / 2 - demi, P.pied + 82, 44);
  } else {
    const y = P.y + P.cote + 44;
    g.textAlign = 'left';
    g.fillStyle = CREAM;
    fit(g, font, '@' + d.me, 40, 520);
    g.fillText('@' + d.me, P.x, y);
    marque(g, P.x + P.cote, y, 40, true);
  }
}

/* ── « ma pièce » : le Disquaire en 3D (world/film.js), habillé. { me, palier, titre, artiste } ── */

/** La place laissée à la scène : montée en Story (la légende tient dessous), reculée en carré. */
export const PIECE = { story: { lift: 70, margin: 1.09 }, carre: { lift: 6, margin: 1.34 } };
const HABIT = {
  story: { tete: 285, pseudo: 366, legende: 1400, titre: 1452, sous: 1506 },
  carre: { tete: 82, pseudo: 152, legende: 926, titre: 972, sous: 1022 },
};

/** Un voile sombre sous le texte : dense du bord de l'image jusqu'à `plein`, éteint à `fin`. */
function voile(g, bord, plein, fin) {
  const v = g.createLinearGradient(0, bord, 0, fin);
  v.addColorStop(0, alpha(INK, 0.95));
  v.addColorStop((plein - bord) / (fin - bord), alpha(INK, 0.82));
  v.addColorStop(1, alpha(INK, 0));
  g.fillStyle = v;
  g.fillRect(0, Math.min(bord, fin), W, Math.abs(fin - bord));
}

export function drawPiece(g, scene, d, format) {
  const h = hauteur(format),
    P = HABIT[format];
  g.save();
  g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / h, 0, 0);
  g.textBaseline = 'middle';
  fond(g, h);
  g.drawImage(scene, 0, 0, W, h);
  voile(g, 0, P.pseudo - 30, P.pseudo + 90);
  voile(g, h, P.legende + 30, P.legende - 90);

  marque(g, 92, P.tete, 58);
  g.textAlign = 'right';
  g.font = ui(30, 700);
  g.fillStyle = mix(CREAM, INK, 0.2);
  g.fillText('MON DISQUAIRE', W - 92, P.tete + 2);
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  fit(g, font, '@' + d.me, 68, 880);
  g.fillText('@' + d.me, W / 2, P.pseudo);

  g.fillStyle = AMBER;
  g.font = ui(28, 700);
  g.fillText(d.titre ? 'SUR LA PLATINE' : 'AU MUR', W / 2, P.legende);
  g.fillStyle = CREAM;
  const titre = d.titre || d.palier;
  fit(g, font, titre, 58, 880);
  g.fillText(lignes(g, titre, 880, 1)[0], W / 2, P.titre);
  const sous = d.titre ? `${d.artiste} · ${d.palier}` : '';
  g.fillStyle = mix(CREAM, INK, 0.2);
  fit(g, s => ui(s, 500), sous, 32, 880);
  g.fillText(lignes(g, sous, 880, 1)[0] || '', W / 2, P.sous);
  g.restore();
}

export function drawCard(ctx, carte, d, format) {
  const g = ctx,
    h = hauteur(format);
  g.save();
  g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / h, 0, 0);
  g.textBaseline = 'middle';
  fond(g, h);
  if (carte === 'top9') top9(g, d, format);
  else profil(g, d, format);
  g.globalAlpha = 0.6;
  g.fillStyle = g.createPattern(grainOf(1), 'repeat');
  g.fillRect(0, 0, W, h);
  g.restore();
}

/** Image PNG de 1080 de large. */
export function cardPng(carte, d, format) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = hauteur(format);
  drawCard(c.getContext('2d'), carte, d, format);
  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('png'))), 'image/png'));
}
