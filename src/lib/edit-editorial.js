/* Styles éditoriaux : grille suisse, planche contact, affiche profondeur. Comme ceux d'edit-styles.js, plus `comp` : leur propre
   composition (le texte commence en haut de sa zone, le visuel prend la place qui reste), la même à tous les plans et dans tous les
   formats. Voir `stage` dans edit25d.js. */
import { C, H, LH, LW, MARGE, W, alpha, clamp, font, mix, random, shadow } from './edit-kit.js';

const X0 = -MARGE;
const sans = (size, weight = 600) => `${weight} ${size}px "Instrument Sans", system-ui, sans-serif`;
const hand = size => `700 ${size}px Caveat, "Segoe Print", cursive`;
const paper = (g, color) => {
  g.fillStyle = color;
  g.fillRect(X0, X0, LW, LH);
};
/** Texte sur une ligne, coupé par « … » s'il dépasse. */
const line = (g, text, x, y, max) => {
  let t = String(text ?? '');
  if (g.measureText(t).width > max) {
    while (t && g.measureText(t + '…').width > max) t = t.slice(0, -1);
    t = t.trimEnd() + '…';
  }
  g.fillText(t, x, y);
  return g.measureText(t).width;
};
const verso = (g, x, y, size, ink = C.ink) => {
  g.font = font(size);
  g.textAlign = 'left';
  const w = g.measureText('VERSO').width,
    x0 = x - w - size * 0.32;
  g.fillStyle = ink;
  g.fillText('VERSO', x0, y);
  g.fillStyle = C.a;
  g.fillText('/', x0 + w + size * 0.04, y);
};
/** Crédit d'une photo libre, petit mais toujours lisible : sur un bout de papier. */
const photoCredit = (g, meta, x, y) => {
  if (!meta.pic?.credit) return;
  g.font = sans(20, 500);
  g.textAlign = 'left';
  const w = Math.min(860, g.measureText(meta.pic.credit).width);
  g.fillStyle = C.paper;
  g.fillRect(x - 10, y - 18, w + 20, 36);
  g.fillStyle = C.ink;
  line(g, meta.pic.credit, x, y, 860);
};
/**
 * Place un sujet détouré, coupé par le bas du cadre, le haut de la tête à `head`. Une épaule tranchée par le bord de la photo ferait
 * une arête au milieu de l'image : le sujet est agrandi (1,6 fois au plus) pour que cette coupe passe sous le cadre, ou collé au bord
 * du côté coupé quand ça ne suffit pas. Au-delà de 1240 de large, ses deux bords sortent déjà du cadre : l'agrandir encore ne ferait
 * que couper le visage.
 */
const ZOOM = 1.6;
const bust = ({ h, head, ar, left, right, bleed, x }) => {
  const free = h + bleed - head,
    tall = Math.min(free * Math.min(ZOOM, 1 / Math.max(0.1, Math.min(left, right))), 1240 / ar),
    half = (tall * ar) / 2,
    l = left < 1 / ZOOM,
    r = right < 1 / ZOOM;
  if (l !== r) x = l ? half - 20 : W - half + 20;
  else if (half * 2 > W * 0.8) x = W / 2;
  return {
    x,
    y: Math.max(head, h + bleed - tall) + tall / 2 - (tall * (Math.max(1, ar) - 1)) / 2,
    size: tall * Math.max(1, ar),
  };
};
const two = n => String(n).padStart(2, '0');

/* ───────── grille suisse ───────── */
const PAS = 120; // une ligne de la grille
const suisse = {
  text: {
    font: fs => sans(fs, 700),
    keep: true,
    gap: 0.25,
    pitch: 1.04,
    maxW: 960,
    left: 60,
    size: { hook: 330 },
    body: 220,
  },
  grain: 0,
  sway: 0,
  decor() {
    return [
      {
        d: 0,
        noflip: true,
        draw(g) {
          paper(g, C.paper);
          g.fillStyle = alpha(C.ink, 0.28);
          for (let y = PAS; y < H + MARGE; y += PAS) g.fillRect(X0, y, LW, 1.5);
          g.font = sans(17, 500);
          g.textBaseline = 'middle';
          g.textAlign = 'left';
          g.fillStyle = alpha(C.ink, 0.6);
          for (let y = PAS, i = 1; y < H; y += PAS, i++) g.fillText(two(i), 18, y + 16);
        },
      },
    ];
  },
  comp: {
    maxText: h => h * 0.43,
    bare: h => h - 330,
    place({ h, textH, ar, left, right, cut, bleed }) {
      const top = 168,
        free = h - top - textH - 60;
      // posé sur le bord du bas, à droite
      if (cut) return { top, ...bust({ h, head: h - free, ar, left, right, bleed, x: W - 40 - (free * ar) / 2 }) };
      const size = Math.min(free - 80, 760);
      return { top, x: W - 60 - size / 2, y: h - 80 - size / 2, size };
    },
  },
  object(g, s, p, alt, fill) {
    fill(alt ? C.a : C.ink);
  },
  word(g, o, { x, ty, fs }) {
    g.fillStyle = C.ink;
    g.fillText(o.t, x, ty);
    if (!o.hit) return;
    g.fillStyle = C.a;
    g.fillRect(x, ty + fs * 0.4, o.w, fs * 0.085);
  },
  credits(g, meta, h, { n, total }) {
    g.fillStyle = C.paper;
    g.fillRect(0, 40, W, PAS - 42);
    g.fillStyle = C.ink;
    g.fillRect(60, PAS - 3, 960, 6);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = sans(28, 700);
    line(g, total ? `${two(n + 1)}/${two(total)}` : '01', 60, 82, 110);
    // un nom long (deux artistes) pousse le titre, qui garde sa place tant qu'il y en a
    const titre = Math.max(460, 220 + line(g, meta.artist, 190, 82, 420));
    g.font = sans(28, 500);
    line(g, meta.title, titre, 82, 760 - titre);
    if (meta.year) line(g, meta.year, 780, 82, 80);
    verso(g, 1020, 82, 38);
    photoCredit(g, meta, 60, h - 42);
  },
};

/* ───────── planche contact ───────── */
/** trait de crayon gras, un peu tremblé */
const pencil = (g, pts, color, w) => {
  g.strokeStyle = color;
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = w;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const planche = {
  text: { font: hand, keep: true, gap: 0.24, pitch: 0.94, maxW: 800, size: { hook: 380 }, body: 260 },
  tilt: () => -0.02,
  grain: 2,
  sway: 0,
  decor(seed) {
    const r = random(seed + 149);
    return [
      {
        d: 0,
        noflip: true,
        draw(g) {
          paper(g, C.paper);
          // bords de pellicule : perforations, numéros de vue, marque
          [-1, 1].forEach(k => {
            const x = k < 0 ? 0 : W - 92;
            g.fillStyle = C.ink;
            g.fillRect(k < 0 ? X0 : x, X0, 92 + MARGE, LH);
            for (let y = X0 + 20; y < H + MARGE; y += 74) {
              g.beginPath();
              g.roundRect(k < 0 ? 16 : W - 48, y, 32, 44, 7);
              g.fillStyle = C.paper;
              g.fill();
            }
            g.fillStyle = mix(C.a, C.paper, 0.25);
            g.font = sans(22, 700);
            g.textBaseline = 'middle';
            g.textAlign = 'center';
            for (let y = 120, i = 0; y < H; y += 262, i++) {
              g.save();
              g.translate(k < 0 ? 70 : W - 70, y);
              g.rotate((k * Math.PI) / 2);
              g.fillText(i % 2 ? 'VERSO 400' : `▸ ${12 + i + (k > 0 ? 8 : 0)}`, 0, 0);
              g.restore();
            }
          });
          // poussières et rayures du tirage
          for (let i = 0; i < 130; i++) {
            g.fillStyle = alpha(C.ink, 0.1 + r() * 0.25);
            g.fillRect(110 + r() * 860, X0 + r() * LH, 1 + r() * 3, 1 + r() * 3);
          }
          g.strokeStyle = alpha(C.ink, 0.1);
          g.lineWidth = 1.5;
          for (let i = 0; i < 5; i++) {
            const x = 130 + r() * 820,
              y = r() * H;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + r() * 30 - 15, y + 200 + r() * 300);
            g.stroke();
          }
        },
      },
    ];
  },
  comp: {
    textAfter: true, // le texte vient sous la photo
    twin: true, // un second tirage dépasse derrière le premier
    rot: -0.055,
    maxText: h => h * 0.4 - 90,
    bare: h => h - 420,
    place({ h, textH, cut, hero }) {
      const size = h * (hero ? 0.33 : 0.31) * (cut ? 1.2 : 1),
        gap = size * (cut ? 0.02 : 0.2) + 40,
        room = h - 200 - (90 + size + gap + textH), // ce qui reste se partage au-dessus et au-dessous
        y0 = 90 + Math.max(0, room * 0.42);
      return { top: y0 + size + gap, x: W / 2, y: y0 + size / 2, size };
    },
  },
  object(g, s, p, alt, fill) {
    // l'objet photographié : tirage blanc, fond gris, silhouette d'encre
    g.save();
    shadow(g, s, 34, 14, 0.38);
    g.fillStyle = '#fffefa';
    g.fillRect(-6.5, -6.5, 113, 128);
    g.restore();
    g.fillStyle = mix(C.paper, C.ink, alt ? 0.55 : 0.2);
    g.fillRect(0, 0, 100, 100);
    g.save();
    g.translate(18, 18);
    g.scale(0.64, 0.64);
    fill(alt ? C.paper : C.ink);
    g.restore();
  },
  word(g, o, { x, ty, fs }) {
    g.fillStyle = C.ink;
    g.fillText(o.t, x, ty);
    if (!o.hit) return;
    const w = o.w,
      y = ty + fs * 0.36;
    pencil(
      g,
      Array.from({ length: 9 }, (_, i) => [x + (w * i) / 8, y + Math.sin(i * 1.9 + o.n) * fs * 0.022]),
      C.a,
      fs * 0.045
    );
  },
  credits(g, meta, h) {
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = C.ink;
    g.font = hand(54);
    const tout = [meta.artist, meta.title, meta.year].filter(Boolean).join(', ');
    if (g.measureText(tout).width <= 620) line(g, tout, 136, h - 112, 620);
    else {
      // trop long pour une ligne : l'artiste, puis le titre
      g.font = hand(46);
      line(g, meta.artist, 136, h - 138, 620);
      line(g, [meta.title, meta.year].filter(Boolean).join(', '), 136, h - 92, 620);
    }
    verso(g, 944, h - 112, 50);
    photoCredit(g, meta, 146, h - 50);
  },
};

/* ───────── affiche profondeur ───────── */
const HAUT = 1.34; // Anton étirée en hauteur : ultra-condensée
const profondeur = {
  text: { gap: 0.17, pitch: 1.26, maxW: 850, size: { hook: 470 }, body: 330 },
  grain: 2,
  sway: 0,
  decor(seed) {
    const r = random(seed + 163);
    return [
      {
        d: 0.15,
        noflip: true,
        draw(g) {
          paper(g, C.paper);
          for (let i = 0; i < 1100; i++) {
            const x = X0 + r() * LW,
              y = X0 + r() * LH;
            g.strokeStyle = alpha(r() > 0.5 ? C.b : '#ffffff', 0.12 + r() * 0.12);
            g.lineWidth = 1 + r();
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 24);
            g.stroke();
          }
          // plis d'une affiche rangée en quatre
          const fold = (x, y, w, h, vertical) => {
            const l = vertical ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
            l.addColorStop(0, alpha(C.b, 0));
            l.addColorStop(0.48, alpha(C.b, 0.2));
            l.addColorStop(0.52, alpha('#ffffff', 0.5));
            l.addColorStop(1, alpha('#ffffff', 0));
            g.fillStyle = l;
            g.fillRect(x, y, w, h);
          };
          fold(500, X0, 60, LH, true);
          fold(X0, 930, LW, 60, false);
        },
      },
    ];
  },
  comp: {
    front: true, // le visuel passe devant la phrase
    maxText: h => h * (h < 1500 ? 0.45 : 0.52),
    bare: h => h - 260,
    place({ h, textH, last, ar, left, right, cut, bleed }) {
      const y0 = bleed ? 170 : 100; // en vidéo, la caméra zoome : de la place pour les accents
      const over = last * (cut ? 0.42 : 0.14); // il mord sur le bas de la dernière ligne : le haut des lettres reste lisible
      if (cut) {
        // sujet plus large que haut : il ne monte pas assez, c'est la phrase qui descend
        const top = Math.max(y0, h - 1240 / ar - textH + over);
        return { top, ...bust({ h, head: top + textH - over, ar, left, right, bleed, x: W / 2 }) };
      }
      const size = Math.min(h - y0 - textH + over - 70, 760),
        top = Math.max(y0, (h - textH - size + over) / 2);
      return { top, x: W / 2, y: top + textH - over + size / 2, size };
    },
    rot: 0,
  },
  object(g, s, p, alt, fill) {
    g.save();
    shadow(g, s, 34, 16, 0.4);
    g.strokeStyle = C.paper;
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.stroke(p);
    g.restore();
    fill(alt ? C.a : mix(C.ink, '#000000', 0.55));
  },
  word(g, o, { x, ty }) {
    g.scale(1, HAUT);
    g.fillStyle = o.hit ? C.a : C.ink;
    g.fillText(o.t, x, ty);
  },
  credits(g, meta, h, { n, total }) {
    // tampons et mentions, à la verticale dans les marges
    const edge = (x, a, draw) => {
      g.save();
      g.translate(x, 110);
      g.rotate(a);
      g.textBaseline = 'middle';
      draw();
      g.restore();
    };
    const stamp = (text, x, size = 22) => {
      g.font = sans(size, 700);
      g.textAlign = 'left';
      const w = g.measureText(text).width;
      g.strokeStyle = C.ink;
      g.lineWidth = 2.5;
      g.strokeRect(x, -19, w + 22, 38);
      g.fillStyle = C.ink;
      g.fillText(text, x + 11, 1);
      return w + 22;
    };
    const long = clamp(h * 0.46, 420, 760);
    edge(54, Math.PI / 2, () => {
      const w = stamp(total ? `N° ${two(n + 1)}` : 'N° 01', 0);
      g.font = sans(25, 700);
      g.fillStyle = C.ink;
      const a = line(g, meta.artist, w + 22, 1, long * 0.45);
      g.font = sans(25, 500);
      line(g, meta.title, w + 44 + a, 1, long - w - 44 - a);
    });
    edge(W - 54, Math.PI / 2, () => {
      const w = meta.year ? stamp(String(meta.year), 0) + 22 : 0;
      g.font = font(38);
      g.textAlign = 'left';
      g.fillStyle = C.ink;
      g.fillText('VERSO', w, 1);
      const v = g.measureText('VERSO').width;
      g.fillStyle = C.a;
      g.fillText('/', w + v + 3, 1);
    });
    photoCredit(g, meta, 70, h - 46);
  },
};

export const EDITORIAL = { suisse, planche, profondeur };
