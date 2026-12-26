/* Cartes à partager, dessinées sur <canvas> dans le navigateur, en Story (1080 × 1920) ou en carré (1080 × 1080) :
     carte « profil » : { me, tier: [seuil, vinyle, nom], xp, chiffres: [[valeur, libellé], …], badges: [texte, …] }
     carte « top9 » :   { me, sous, tier, disques: [{ img | null, titre, artiste, cert | null }, …] } (neuf au plus)
   Les deux ont la même ambiance : mur charbon, halo ambré, étagères de bois. En Story, tout ce qui se lit tient entre
   y ≈ 250 et 1520, hors des barres des réseaux. */
import { CERT_HUE } from './certif.js';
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

export function drawCard(ctx, carte, d, format) {
  const g = ctx,
    h = hauteur(format);
  g.save();
  g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / h, 0, 0);
  g.textBaseline = 'middle';
  const P = carte === 'top9' ? TOP9[format] : PROFIL[format];
  fond(g, h, carte === 'top9' ? P.rangs[1] - P.c / 2 : P.disque[0]); // la lampe, derrière le mur ou le disque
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
