/* Les pochettes du monde 3D, en textures. L'image vient de la même adresse que partout ailleurs, demandée avec l'accord du
   serveur (`crossOrigin`) : s'il refuse, ou hors ligne, on dessine la pochette typographique aux tons de l'ambiance, comme
   Sleeve.jsx. Rien d'autre n'est jamais dessiné sur une pochette. */
import { CanvasTexture, SRGBColorSpace } from 'three';
import { AL } from '../data/index.js';

const SIZE = 512;
const tone = id => 1 + ([...id].reduce((h, c) => h + c.charCodeAt(0), 0) % 4); // le même ton que Sleeve.jsx

function lines(x, words, max) {
  const out = [];
  for (const w of words) {
    const last = out.at(-1);
    if (last && x.measureText(last + ' ' + w).width <= max) out[out.length - 1] = last + ' ' + w;
    else out.push(w);
  }
  return out;
}

/** La pochette typographique : fond uni, titre en Anton (quatre lignes au plus), un sillon dans le coin. */
function typographic(x, al, p) {
  const n = tone(al),
    M = SIZE * 0.08;
  x.fillStyle = p['s' + n];
  x.fillRect(0, 0, SIZE, SIZE);
  x.strokeStyle = x.fillStyle = p['i' + n];
  x.globalAlpha = 0.12;
  x.lineWidth = SIZE * 0.017;
  for (const r of [0.26, 0.226]) {
    x.beginPath();
    x.arc(SIZE * 0.9, SIZE * 0.9, SIZE * r, 0, 7);
    x.stroke();
  }
  x.globalAlpha = 1;
  const words = AL[al].t.toUpperCase().split(/\s+/),
    max = SIZE - 2 * M;
  let px = SIZE * 0.2,
    list;
  for (; px > 20; px -= 4) {
    x.font = `400 ${px}px Anton, Impact, sans-serif`;
    list = lines(x, words, max);
    if (list.length <= 4 && list.every(l => x.measureText(l).width <= max)) break;
  }
  x.textBaseline = 'alphabetic';
  list.forEach((l, i) => x.fillText(l, M, M + px * (0.98 + i * 1.22)));
}

/** makeCovers(anisotropy, done) : `done()` est appelé quand une image est arrivée (il faut redessiner la scène). */
export function makeCovers(anisotropy, done) {
  const all = new Map(), // album → { tex, x, ok, dead }
    pending = new Set(); // les images encore attendues
  let palette = null;

  const paint = (al, c) => {
    if (c.ok) return;
    typographic(c.x, al, palette);
    c.tex.needsUpdate = true;
  };
  const fetchImage = (al, c) => {
    const src = AL[al].img;
    if (src.startsWith('data:')) return; // pochette de secours du catalogue : la typographique va mieux à la pièce
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    let fini;
    const attente = new Promise(ok => (fini = ok));
    pending.add(attente);
    attente.then(() => pending.delete(attente));
    im.onerror = fini; // la typographique est déjà là
    im.onload = () => {
      fini();
      if (c.dead) return;
      const k = Math.max(SIZE / im.naturalWidth, SIZE / im.naturalHeight),
        w = im.naturalWidth * k,
        h = im.naturalHeight * k;
      c.x.drawImage(im, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
      c.ok = true;
      c.tex.needsUpdate = true;
      done();
    };
    im.src = src;
  };

  return {
    ready: () => Promise.all(pending),
    /** Texture de la pochette d'un album : la typographique tout de suite, l'image dès qu'elle arrive. */
    get(al) {
      let c = all.get(al);
      if (!c) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIZE;
        const tex = new CanvasTexture(canvas);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = anisotropy;
        c = { tex, x: canvas.getContext('2d'), ok: false, dead: false };
        all.set(al, c);
        paint(al, c);
        fetchImage(al, c);
      }
      return c.tex;
    },
    /** Oublie les pochettes qui ne sont plus exposées. */
    keepOnly(set) {
      for (const [al, c] of all)
        if (!set.has(al)) {
          c.dead = true;
          c.tex.dispose();
          all.delete(al);
        }
    },
    setPalette(p) {
      palette = p;
      for (const [al, c] of all) paint(al, c);
    },
    /** La police arrive parfois après le premier dessin. */
    repaint() {
      for (const [al, c] of all) paint(al, c);
    },
    dispose() {
      this.keepOnly(new Set());
    },
  };
}
