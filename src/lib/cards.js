/* Cartes à partager, dessinées sur <canvas> dans le navigateur, en Story (1080 × 1920) ou en carré (1080 × 1080) :
     carte « profil » : { me, tier: [seuil, vinyle, nom], xp, chiffres: [[valeur, libellé], …], badges: [texte, …] }
     carte « top9 » :   { me, sous, tier, disques: [{ img | null, titre, artiste, cert | null }, …] } (neuf au plus)
     carte « duo » :    { me, ami, score, label, disques: [{ img | null, titre, artiste }, …] } (trois au plus)
     carte « punchline » : { me, line, titre, artiste, img | null }
     carte « avis » :   { u, titre, artiste, v (0 à 5), text, img | null }
   Toutes ont la même ambiance : mur charbon, halo ambré, étagères de bois. En Story, tout ce qui se lit tient entre
   y ≈ 250 et 1520, hors des barres des réseaux. */
import { CERT_HUE } from './certif.js';
import { canvas } from './edit-kit.js';
import { AMBER, CREAM, INK, W, alpha, editFonts, font, grainOf, mix } from './edit25d.js';

/** Les polices des cartes, prêtes avant de dessiner (les citations prennent la graisse 500 de Newsreader). */
export const cardFonts = () =>
  Promise.all([editFonts(), document.fonts.load('500 40px Newsreader', 'AÉ’«“').catch(() => {})]);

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

/** Les ombres d'un canvas se comptent en pixels réels : à multiplier par l'échelle (aperçu 0,5, PNG 1). */
function ombre(g, flou, dx, dy, opacite) {
  const k = g.canvas.width / W;
  g.shadowColor = `rgba(0,0,0,${opacite})`;
  g.shadowBlur = flou * k;
  g.shadowOffsetX = dx * k;
  g.shadowOffsetY = dy * k;
}

const rond = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
};

/** Un dégradé en diagonale d'un carré de centre (x, y) : `stops` = [[position, couleur], …]. */
function biais(g, x, y, r, stops) {
  const d = g.createLinearGradient(x - r, y - r, x + r, y + r);
  stops.forEach(([p, c]) => d.addColorStop(p, c));
  return d;
}

/** Le disque de palier : matière, sillons, puis le relief (chanfrein et reflet). */
function disc(g, x, y, r, kind) {
  const c = g.createConicGradient(0.35, x, y),
    L = DISC[kind];
  L.forEach((v, i) => c.addColorStop(i / (L.length - 1), v));
  g.save();
  ombre(g, r * 0.34, r * 0.05, r * 0.12, 0.65);
  rond(g, x, y, r);
  g.fillStyle = c;
  g.fill();
  g.restore();
  // sillons
  g.lineWidth = 1.5;
  g.strokeStyle = kind === 'none' ? 'rgba(230,225,214,.11)' : 'rgba(20,18,14,.2)';
  for (let q = r * 0.4; q < r - 6; q += Math.max(4, r * 0.032)) {
    rond(g, x, y, q);
    g.stroke();
  }
  // le chanfrein : clair en haut à gauche, sombre en bas à droite
  g.lineWidth = Math.max(3, r * 0.035);
  g.strokeStyle = biais(g, x, y, r, [
    [0, 'rgba(255,255,255,.6)'],
    [0.5, 'rgba(255,255,255,.04)'],
    [1, 'rgba(0,0,0,.55)'],
  ]);
  rond(g, x, y, r - g.lineWidth / 2);
  g.stroke();
  // la lumière de la lampe, en haut à gauche
  const eclat = g.createRadialGradient(x - r * 0.4, y - r * 0.45, 0, x - r * 0.4, y - r * 0.45, r * 0.95);
  eclat.addColorStop(0, `rgba(255,248,232,${kind === 'none' ? 0.16 : 0.3})`);
  eclat.addColorStop(1, 'rgba(255,248,232,0)');
  g.fillStyle = eclat;
  rond(g, x, y, r);
  g.fill();
  // l'étiquette, un peu enfoncée
  [
    [0.35, INK],
    [0.33, AMBER],
    [0.035, INK],
  ].forEach(([q, f]) => {
    rond(g, x, y, r * q);
    g.fillStyle = f;
    g.fill();
  });
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.font = font(r * 0.13);
  if (r > 60) g.fillText('VERSO/', x, y - r * 0.16);
}

/** Une étagère de bois ambré, de x à x + w ; les objets se posent à la hauteur y. */
function etagere(g, x, y, w) {
  const creux = 12; // profondeur vue du dessus
  // ce qu'elle assombrit sur le mur
  const bas = g.createLinearGradient(0, y + 24, 0, y + 72);
  bas.addColorStop(0, 'rgba(0,0,0,.5)');
  bas.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bas;
  g.beginPath();
  g.moveTo(x + 4, y + 24);
  g.lineTo(x + w - 4, y + 24);
  g.lineTo(x + w - 26, y + 72);
  g.lineTo(x + 26, y + 72);
  g.fill();
  // le dessus, en perspective
  const dessus = g.createLinearGradient(0, y - creux, 0, y + 8);
  dessus.addColorStop(0, '#6b3d1f');
  dessus.addColorStop(1, '#b4743f');
  g.fillStyle = dessus;
  g.beginPath();
  g.moveTo(x + 16, y - creux);
  g.lineTo(x + w - 16, y - creux);
  g.lineTo(x + w, y + 8);
  g.lineTo(x, y + 8);
  g.fill();
  // le chant
  g.save();
  ombre(g, 22, 0, 12, 0.5);
  const chant = g.createLinearGradient(0, y + 8, 0, y + 26);
  chant.addColorStop(0, '#9a5c2f');
  chant.addColorStop(1, '#55301a');
  g.fillStyle = chant;
  g.fillRect(x, y + 8, w, 18);
  g.restore();
  g.fillStyle = 'rgba(255,214,160,.55)';
  g.fillRect(x, y + 8, w, 2);
  // le fil du bois
  g.fillStyle = 'rgba(40,20,8,.18)';
  for (let i = 0; i < 7; i++)
    g.fillRect(x + 24 + ((i * 211) % (w - 180)), y + 13 + ((i * 5) % 10), 60 + ((i * 37) % 90), 1.5);
}

/** Des lettres écartées, centrées sur x (`letterSpacing` n'existe pas sur tous les navigateurs). */
function espace(g, texte, x, y, ecart) {
  const lettres = [...texte],
    larges = lettres.map(c => g.measureText(c).width);
  let p = x - (larges.reduce((a, b) => a + b, 0) + ecart * (lettres.length - 1)) / 2;
  g.textAlign = 'left';
  lettres.forEach((c, i) => {
    g.fillText(c, p, y);
    p += larges[i] + ecart;
  });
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

/** Le mur : charbon, une lampe ambrée centrée à la hauteur `cy`, les coins qui s'éteignent. */
function fond(g, h, cy = h * 0.42) {
  g.fillStyle = INK;
  g.fillRect(0, 0, W, h);
  const halo = g.createRadialGradient(W / 2, cy, 40, W / 2, cy, 800);
  halo.addColorStop(0, alpha(AMBER, 0.46));
  halo.addColorStop(0.34, alpha(AMBER, 0.22));
  halo.addColorStop(0.68, alpha(AMBER, 0.06));
  halo.addColorStop(1, alpha(AMBER, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, W, h);
  const coins = g.createRadialGradient(W / 2, h / 2, h * 0.3, W / 2, h / 2, Math.hypot(W, h) / 2);
  coins.addColorStop(0, 'rgba(0,0,0,0)');
  coins.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = coins;
  g.fillRect(0, 0, W, h);
}

/* ── carte « profil » ── */

const PROFIL = {
  story: { tete: 290, disque: [558, 208], nom: 924, palier: 1040, xp: 1116, ligne: 1180, badges: 1434 },
  carre: { tete: 100, disque: [322, 162], nom: 628, palier: 726, xp: 798, ligne: 844, badges: 0 },
};

function profil(g, d, format) {
  const P = PROFIL[format],
    kind = d.tier[1];
  marque(g, 92, P.tete, 58);
  g.textAlign = 'right';
  g.font = ui(30, 700);
  g.fillStyle = mix(CREAM, INK, 0.25);
  g.fillText('MON PALIER', W - 92, P.tete + 2);
  // le disque, posé sur son étagère
  const [cy, r] = P.disque;
  etagere(g, W / 2 - r - 110, cy + r - 2, 2 * r + 220);
  disc(g, W / 2, cy, r, kind);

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

  // chiffres clés : une plaque chacun
  const pas = (W - 184 - 40) / d.chiffres.length;
  d.chiffres.forEach(([n, label], i) => {
    const x = 92 + i * (pas + 20);
    g.save();
    ombre(g, 30, 0, 14, 0.45);
    g.beginPath();
    g.roundRect(x, P.ligne, pas, 182, 14);
    g.fillStyle = '#232422';
    g.fill();
    g.restore();
    g.strokeStyle = alpha(CREAM, 0.14);
    g.lineWidth = 2;
    g.stroke();
    g.textAlign = 'center';
    g.font = font(84);
    g.fillStyle = AMBER;
    g.fillText(String(n), x + pas / 2, P.ligne + 74);
    g.fillStyle = mix(CREAM, INK, 0.2);
    fit(g, s => ui(s), label, 28, pas - 20);
    g.fillText(label, x + pas / 2, P.ligne + 142);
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

/* titre et sous-titre ; `c` : côté d'une pochette ; x : bord gauche du mur ; `rangs` : le bas de chaque rangée */
const TOP9 = {
  story: { titre: 292, sous: 350, c: 272, gap: 44, x: 88, rangs: [690, 1032, 1374], pied: 1476, r: 34 },
  carre: { titre: 70, sous: 112, c: 224, gap: 44, x: 160, rangs: [378, 658, 938], pied: 1014, r: 30 },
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

/** La couleur d'un disque certifié, en reflets ; sans certification, le vinyle noir. */
function matiere(g, x, y, cert) {
  const c = g.createConicGradient(0.2, x, y),
    hue = cert && CERT_HUE[cert];
  const tons = hue
    ? [mix(hue, INK, 0.45), hue, mix(hue, '#ffffff', 0.45), hue, mix(hue, INK, 0.45), mix(hue, '#ffffff', 0.3)]
    : ['#0f0f0e', '#3a3b38', '#111110', '#0f0f0e', '#31322f', '#111110'];
  [...tons, tons[0]].forEach((v, i) => c.addColorStop(i / tons.length, v));
  return c;
}

/** Le vinyle à moitié sorti, derrière la pochette, par le coin haut droit. */
function galette(g, x, y, c, cert) {
  const cx = x + c / 2 + 40,
    cy = y + c / 2 - 16,
    r = c * 0.49;
  g.save();
  ombre(g, 18, 4, 8, 0.55);
  rond(g, cx, cy, r);
  g.fillStyle = matiere(g, cx, cy, cert);
  g.fill();
  g.restore();
  g.lineWidth = 1.2;
  g.strokeStyle = cert ? 'rgba(20,18,14,.3)' : alpha(CREAM, 0.2);
  for (let q = r - 4; q > r - 34; q -= 6) {
    rond(g, cx, cy, q);
    g.stroke();
  }
  rond(g, cx, cy, r);
  g.strokeStyle = alpha(CREAM, cert ? 0.45 : 0.28);
  g.stroke();
}

/**
 * Une pochette posée : ombre sur le mur, tranche (haut et droite), image entière, reflet du plastique et fil clair sur le
 * bord. Rien n'est écrit dessus ; sans image, le titre et l'artiste ; place vide en pointillés.
 */
function pochette(g, d, x, y, c, noir) {
  if (!d) {
    g.save();
    g.beginPath();
    g.roundRect(x, y, c, c, 4);
    g.setLineDash([12, 10]);
    g.strokeStyle = alpha(CREAM, 0.22);
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    return;
  }
  if (d.cert || noir) galette(g, x, y, c, d.cert);
  const e = 9; // épaisseur de la pochette

  g.save();
  ombre(g, 38, 14, 18, 0.65);
  g.fillStyle = '#141413';
  g.fillRect(x, y, c, c);
  g.restore();
  const tranche = (pts, couleur) => {
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.closePath();
    g.fillStyle = couleur;
    g.fill();
  };
  tranche([[x, y], [x + e, y - e], [x + c + e, y - e], [x + c, y]], '#6d6a61'); // prettier-ignore
  tranche([[x + c, y], [x + c + e, y - e], [x + c + e, y + c - e], [x + c, y + c]], '#2b2a27'); // prettier-ignore

  g.save();
  g.beginPath();
  g.rect(x, y, c, c);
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
  // le plastique : un voile de lumière en haut à gauche et un trait de brillance
  g.fillStyle = biais(g, x + c / 2, y + c / 2, c / 2, [
    [0, 'rgba(255,255,255,.17)'],
    [0.3, 'rgba(255,255,255,.04)'],
    [0.44, 'rgba(255,255,255,0)'],
    [0.485, 'rgba(255,255,255,.09)'],
    [0.53, 'rgba(255,255,255,0)'],
    [1, 'rgba(0,0,0,.12)'],
  ]);
  g.fillRect(x, y, c, c);
  g.restore();
  g.lineWidth = 2;
  g.strokeStyle = biais(g, x + c / 2, y + c / 2, c / 2, [
    [0, 'rgba(255,255,255,.55)'],
    [0.5, 'rgba(255,255,255,.14)'],
    [1, 'rgba(255,255,255,.22)'],
  ]);
  g.strokeRect(x + 1, y + 1, c - 2, c - 2);
}

/** Le pied d'une carte, de x à x + large : le disque de palier en miniature, le pseudo, le palier et la marque. */
function pied(g, d, x, large, y, r) {
  disc(g, x + r, y, r, d.tier[1]);
  g.textAlign = 'left';
  g.fillStyle = CREAM;
  fit(g, font, '@' + d.me, r * 1.3, large - 320);
  g.fillText('@' + d.me, x + 2 * r + 20, y - r * 0.36);
  g.fillStyle = mix(HUE[d.tier[1]], INK, 0.25);
  g.font = ui(r * 0.68, 600);
  g.fillText(d.tier[2], x + 2 * r + 20, y + r * 0.68);
  marque(g, x + large, y, r * 1.2, true);
}

/** Le titre d'une carte en lettres écartées, et son sous-titre ambré. */
function entete(g, titre, sous, P, story) {
  g.fillStyle = CREAM;
  g.font = font(story ? 54 : 44);
  espace(g, titre, W / 2, P.titre, story ? 16 : 13);
  g.fillStyle = mix(AMBER, CREAM, 0.3);
  g.font = ui(story ? 27 : 23, 700);
  espace(g, sous.toUpperCase(), W / 2, P.sous, 5);
}

function top9(g, d, format) {
  const P = TOP9[format],
    { c, gap, x } = P,
    large = 3 * c + 2 * gap;

  entete(g, 'MON TOP 9', d.sous, P, format === 'story');

  P.rangs.forEach((bas, rang) => {
    etagere(g, x - 36, bas, large + 72);
    // de droite à gauche : la tranche d'une pochette passe devant le vinyle de sa voisine
    for (let col = 0; col < 3; col++) {
      const i = rang * 3 + col;
      pochette(g, d.disques[i], x + col * (c + gap), bas - c, c, i === 2 || i === 3 || i === 7);
    }
  });

  pied(g, d, x - 36, large + 72, P.pied, P.r);
}

/* ── « ma pièce » : le Disquaire en 3D (world/film.js), dans le même habit que les cartes. { me, tier, titre, artiste } ── */

/** La place laissée à la scène : `lift` la monte (pixels de l'image), `margin` recule la caméra. */
export const PIECE = { story: { lift: 46, margin: 1.11 }, carre: { lift: -22, margin: 1.36 } };
/* titre, sous-titre et ligne de la platine en haut ; le pied en bas */
const HABIT = {
  story: { titre: 290, sous: 348, platine: 396, pied: 1476, r: 34, x: 52 },
  carre: { titre: 68, sous: 110, platine: 152, pied: 1014, r: 30, x: 124 },
};

/** Un voile sombre sous le texte : dense du bord de l'image jusqu'à `plein`, éteint à `fin`. */
function voile(g, bord, plein, fin) {
  const v = g.createLinearGradient(0, bord, 0, fin);
  v.addColorStop(0, alpha(INK, 0.94));
  v.addColorStop((plein - bord) / (fin - bord), alpha(INK, 0.76));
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
  fond(g, h, h / 2 - PIECE[format].lift); // la lampe, derrière la pièce
  g.drawImage(scene, 0, 0, W, h);
  // le grain passe sous le texte et la scène reste nette entre les deux voiles
  g.globalAlpha = 0.45;
  g.fillStyle = g.createPattern(grainOf(1), 'repeat');
  g.fillRect(0, 0, W, h);
  g.globalAlpha = 1;
  voile(g, 0, P.platine, P.platine + 80);
  voile(g, h, P.pied - P.r - 20, P.pied - P.r - 110);

  entete(g, 'MON DISQUAIRE', d.titre ? 'Sur la platine' : d.tier[2], P, format === 'story');
  if (d.titre) {
    const ligne = `${d.titre} · ${d.artiste}`,
      large = W - 2 * P.x - 40;
    g.textAlign = 'center';
    g.fillStyle = CREAM;
    fit(g, s => ui(s, 600), ligne, format === 'story' ? 36 : 30, large);
    g.fillText(lignes(g, ligne, large, 1)[0], W / 2, P.platine);
  }
  pied(g, d, P.x, W - 2 * P.x, P.pied, P.r);
  g.restore();
}

/* ── cartes « duo », « punchline » et « avis » ── */

const lyr = (size, weight = 500) => `${weight} ${size}px Newsreader, Georgia, serif`;

/** Un avatar à initiales, cerclé d'ambre. */
function avatar(g, u, x, y, r) {
  g.save();
  ombre(g, 30, 0, 14, 0.55);
  rond(g, x, y, r);
  g.fillStyle = '#262C27';
  g.fill();
  g.restore();
  g.lineWidth = r * 0.08;
  g.strokeStyle = AMBER;
  rond(g, x, y, r);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  g.font = font(r * 0.8);
  g.fillText(u.slice(0, 2).toUpperCase(), x, y + r * 0.04);
}

const DUO = {
  story: { titre: 290, av: [516, 108], nom: 676, an: [908, 168], label: 1134, c: 224, bas: 1420, logo: 1512 },
  carre: { titre: 62, av: [190, 76], nom: 298, an: [472, 138], label: 648, c: 210, bas: 940, logo: 1018 },
};

function duo(g, d, format) {
  const P = DUO[format],
    [ay, ar] = P.av,
    [cy, r] = P.an;
  g.fillStyle = mix(AMBER, CREAM, 0.3);
  g.font = ui(format === 'story' ? 30 : 26, 700);
  espace(g, 'CARTE DUO', W / 2, P.titre, 7);

  // les deux avatars et le fil pointillé
  g.save();
  g.setLineDash([3, 16]);
  g.lineCap = 'round';
  g.lineWidth = 6;
  g.strokeStyle = alpha(AMBER, 0.85);
  g.beginPath();
  g.moveTo(290 + ar, ay);
  g.lineTo(W - 290 - ar, ay);
  g.stroke();
  g.restore();
  [
    [d.me, 290],
    [d.ami, W - 290],
  ].forEach(([u, x]) => {
    avatar(g, u, x, ay, ar);
    g.textAlign = 'center';
    g.fillStyle = CREAM;
    fit(g, s => ui(s, 700), '@' + u, 36, 420);
    g.fillText('@' + u, x, P.nom);
  });

  // l'anneau lumineux
  g.lineWidth = r * 0.11;
  g.strokeStyle = alpha(CREAM, 0.12);
  rond(g, W / 2, cy, r);
  g.stroke();
  if (d.score) {
    g.save();
    g.shadowColor = alpha(AMBER, 0.85);
    g.shadowBlur = 34 * (g.canvas.width / W);
    g.strokeStyle = mix(AMBER, CREAM, 0.12);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(W / 2, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * d.score) / 100);
    g.stroke();
    g.restore();
  }
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  g.font = font(r * 0.62);
  g.fillText(`${d.score} %`, W / 2, cy - r * 0.09);
  g.fillStyle = mix(AMBER, CREAM, 0.35);
  g.font = ui(r * 0.135, 700);
  espace(g, 'COMPATIBILITÉ', W / 2, cy + r * 0.38, 3);

  g.textAlign = 'center';
  g.fillStyle = CREAM;
  g.font = ui(format === 'story' ? 52 : 40, 700);
  g.fillText(d.label, W / 2, P.label);

  // les disques en commun, sur leur étagère
  const n = d.disques.length,
    c = P.c,
    gap = 66,
    large = n * c + (n - 1) * gap,
    x0 = (W - large) / 2 - 12;
  if (n) {
    etagere(g, W / 2 - (3 * c + 2 * gap) / 2 - 44, P.bas, 3 * c + 2 * gap + 88);
    for (let i = 0; i < n; i++) pochette(g, d.disques[i], x0 + i * (c + gap), P.bas - c, c, true);
  }
  g.font = font(48);
  const w = g.measureText('VERSO /').width;
  g.textAlign = 'left';
  g.fillStyle = CREAM;
  g.fillText('VERSO ', (W - w) / 2, P.logo);
  g.fillStyle = AMBER;
  g.fillText('/', (W - w) / 2 + g.measureText('VERSO ').width, P.logo);
}

/** La pochette en fond, très floue : réduite à quelques pixels puis agrandie (`ctx.filter` n'existe pas partout). */
function floute(g, img, h) {
  const petit = canvas(18, Math.round((18 * h) / W)),
    moyen = canvas(120, Math.round((120 * h) / W));
  const p = petit.getContext('2d'),
    m = moyen.getContext('2d');
  p.imageSmoothingQuality = m.imageSmoothingQuality = g.imageSmoothingQuality = 'high';
  const k = Math.max(petit.width / img.naturalWidth, petit.height / img.naturalHeight),
    w = img.naturalWidth * k,
    t = img.naturalHeight * k;
  p.drawImage(img, (petit.width - w) / 2, (petit.height - t) / 2, w, t);
  m.drawImage(petit, 0, 0, moyen.width, moyen.height);
  g.drawImage(moyen, 0, 0, W, h);
  g.fillStyle = alpha(INK, 0.7);
  g.fillRect(0, 0, W, h);
  const vignette = g.createRadialGradient(W / 2, h / 2, W * 0.3, W / 2, h / 2, Math.hypot(W, h) / 2);
  vignette.addColorStop(0, alpha(AMBER, 0));
  vignette.addColorStop(0.62, alpha(AMBER, 0.16));
  vignette.addColorStop(1, 'rgba(12,8,5,.82)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, W, h);
}

/** Le texte au plus grand corps qui tient en `large` × `haut` ; au plus petit, il est coupé par « … ». */
function bloc(g, texte, large, haut, max, min, face = lyr) {
  let size = max,
    l;
  for (;;) {
    g.font = face(size);
    l = lignes(g, texte, large, 99);
    if (l.length * size * 1.32 <= haut || size <= min) break;
    size -= 2;
  }
  const n = Math.max(1, Math.floor(haut / (size * 1.32)));
  // lignes équilibrées : on resserre tant que le nombre de lignes ne change pas, pour ne pas laisser un mot seul
  if (l.length > 1 && l.length <= n)
    for (let w = large - 20; w > large * 0.6; w -= 20) {
      if (lignes(g, texte, w, 99).length > l.length) break;
      large = w;
    }
  return { size, pas: size * 1.32, l: lignes(g, texte, large, n) };
}

/** « titre — artiste » en deux lignes, puis le pseudo et la marque, centrés. */
function signature(g, d, u, { titre, artiste, pseudo, logo }) {
  g.textAlign = 'center';
  if (titre) {
    g.fillStyle = CREAM;
    fit(g, s => ui(s, 700), d.titre, 44, 900);
    g.fillText(lignes(g, d.titre, 900, 1)[0], W / 2, titre);
    g.fillStyle = mix(CREAM, INK, 0.25);
    g.font = ui(32, 500);
    g.fillText(lignes(g, '— ' + d.artiste, 900, 1)[0], W / 2, artiste);
  }
  g.textAlign = 'center';
  g.fillStyle = mix(AMBER, CREAM, 0.3);
  fit(g, s => ui(s, 700), '@' + u, 34, 800);
  g.fillText('@' + u, W / 2, pseudo);
  g.font = font(46);
  const w = g.measureText('VERSO /').width;
  g.textAlign = 'left';
  g.fillStyle = CREAM;
  g.fillText('VERSO ', (W - w) / 2, logo);
  g.fillStyle = AMBER;
  g.fillText('/', (W - w) / 2 + g.measureText('VERSO ').width, logo);
}

const CITATION = {
  story: { zone: [460, 1180], titre: 1302, artiste: 1356, pseudo: 1430, logo: 1502 },
  carre: { zone: [180, 720], titre: 812, artiste: 862, pseudo: 932, logo: 1008 },
};

function punchline(g, d, format) {
  const P = CITATION[format],
    [haut, bas] = P.zone,
    t = bloc(g, d.line, 840, bas - haut - 200, format === 'story' ? 88 : 72, 34),
    total = t.l.length * t.pas,
    y0 = (haut + bas - total) / 2 + t.pas / 2;
  g.fillStyle = AMBER;
  g.font = lyr(240);
  g.textAlign = 'left';
  g.fillText('“', 96, y0 - t.pas / 2 - 30);
  g.textAlign = 'right';
  g.fillText('”', W - 96, y0 + total - t.pas / 2 + 130);
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  g.font = lyr(t.size);
  g.save();
  ombre(g, 18, 0, 4, 0.6);
  t.l.forEach((l, i) => g.fillText(l, W / 2, y0 + i * t.pas));
  g.restore();
  signature(g, d, d.me, P);
}

const AVIS = {
  story: {
    pochette: [270, 520],
    titre: 852,
    artiste: 902,
    notes: [996, 40],
    zone: [1066, 1390],
    pseudo: 1444,
    logo: 1508,
  },
  carre: { pochette: [56, 372], titre: 484, artiste: 530, notes: [612, 34], zone: [672, 900], pseudo: 944, logo: 1014 },
};

/** La note en cinq vinyles : ambre pour les pleins, la moitié gauche pour un demi-point, un contour pour le reste. */
function vinyles(g, v, y, r) {
  const gap = r * 0.45;
  for (let i = 0; i < 5; i++) {
    const x = W / 2 + (i - 2) * (2 * r + gap),
      part = Math.max(0, Math.min(1, v - i));
    rond(g, x, y, r);
    g.fillStyle = alpha(CREAM, 0.1);
    g.fill();
    if (part) {
      g.save();
      g.beginPath();
      g.rect(x - r, y - r, part < 1 ? r : 2 * r, 2 * r);
      g.clip();
      rond(g, x, y, r);
      g.fillStyle = AMBER;
      g.fill();
      g.restore();
    }
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(12,10,8,.4)';
    [0.82, 0.66, 0.5].forEach(q => {
      rond(g, x, y, r * q);
      g.stroke();
    });
    g.lineWidth = 2;
    g.strokeStyle = alpha(part ? AMBER : CREAM, part ? 0.9 : 0.35);
    rond(g, x, y, r);
    g.stroke();
    [
      [0.34, INK],
      [0.08, part ? AMBER : alpha(CREAM, 0.5)],
    ].forEach(([q, f]) => {
      rond(g, x, y, r * q);
      g.fillStyle = f;
      g.fill();
    });
  }
}

function avis(g, d, format) {
  const P = AVIS[format],
    [py, c] = P.pochette,
    x = (W - c) / 2 - c * 0.14;
  // le vinyle noir dépasse à droite, derrière la pochette
  const cx = x + c * 0.8,
    cy = py + c / 2,
    r = c * 0.48;
  g.save();
  ombre(g, 30, 8, 16, 0.6);
  rond(g, cx, cy, r);
  g.fillStyle = matiere(g, cx, cy, null);
  g.fill();
  g.restore();
  g.lineWidth = 1.2;
  g.strokeStyle = alpha(CREAM, 0.14);
  for (let q = r - 6; q > r * 0.42; q -= 10) {
    rond(g, cx, cy, q);
    g.stroke();
  }
  [
    [0.34, AMBER],
    [0.03, INK],
  ].forEach(([q, f]) => {
    rond(g, cx, cy, r * q);
    g.fillStyle = f;
    g.fill();
  });
  pochette(g, d, x, py, c);

  g.textAlign = 'center';
  g.fillStyle = CREAM;
  fit(g, s => ui(s, 700), d.titre, 46, 920);
  g.fillText(lignes(g, d.titre, 920, 1)[0], W / 2, P.titre);
  g.fillStyle = mix(CREAM, INK, 0.25);
  g.font = ui(30, 500);
  g.fillText(lignes(g, d.artiste, 920, 1)[0], W / 2, P.artiste);

  const [ny, nr] = P.notes,
    [haut, bas] = P.zone;
  // sans avis écrit, la note prend le milieu de la place
  if (d.v) vinyles(g, d.v, d.text ? ny : (ny + bas) / 2, d.text ? nr : nr * 1.35);
  if (d.text) {
    const t = bloc(g, `«\u00a0${d.text.replace(/\s+/g, ' ')}\u00a0»`, 900, bas - haut, 46, 28),
      y0 = (d.v ? (haut + bas) / 2 : (ny + bas) / 2) - (t.l.length * t.pas) / 2 + t.pas / 2;
    g.textAlign = 'center';
    g.fillStyle = CREAM;
    g.font = lyr(t.size);
    t.l.forEach((l, i) => g.fillText(l, W / 2, y0 + i * t.pas));
  }
  signature(g, d, d.u, { pseudo: P.pseudo, logo: P.logo });
}

/** La scène de chaque carte : le mur, puis son contenu. */
function scene(g, carte, d, format) {
  const h = hauteur(format);
  if (carte === 'top9') {
    fond(g, h, TOP9[format].rangs[1] - TOP9[format].c / 2);
    top9(g, d, format);
  } else if (carte === 'duo') {
    fond(g, h, DUO[format].an[0]);
    duo(g, d, format);
  } else if (carte === 'punchline') {
    fond(g, h, h * 0.42);
    if (d.img) floute(g, d.img, h);
    punchline(g, d, format);
  } else if (carte === 'avis') {
    fond(g, h, AVIS[format].pochette[0] + AVIS[format].pochette[1] / 2);
    avis(g, d, format);
  } else {
    fond(g, h, PROFIL[format].disque[0]); // la lampe, derrière le disque
    profil(g, d, format);
  }
}

export function drawCard(ctx, carte, d, format) {
  const g = ctx,
    h = hauteur(format);
  g.save();
  g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / h, 0, 0);
  g.textBaseline = 'middle';
  scene(g, carte, d, format);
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
