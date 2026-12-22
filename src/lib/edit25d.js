/* Rendu des edits 2.5D sur <canvas> : `drawEdit` dessine une image du storyboard (storyboard.js) à un instant donné.
   Le même dessin sert à la carte fixe, à l'aperçu animé et à la vidéo exportée. Tout est tracé ici (aucune image chargée,
   aucun visage), dans la palette de Verso. Les décors sont des couches préparées une fois, puis seulement déplacées. */

export const W = 1080;
export const H = 1920;
const MARGE = 180; // débord des couches : la caméra bouge sans montrer leur bord
const LW = W + 2 * MARGE;
const LH = H + 2 * MARGE;

export const INK = '#181918',
  CREAM = '#E6E1D6',
  AMBER = '#C47A44';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** mélange de deux couleurs de la palette : p = part de b */
export const mix = (a, b, p) => {
  const x = rgb(a),
    y = rgb(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * p)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};
export const alpha = (h, a) => `rgba(${rgb(h).join(',')},${a})`;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = x => 1 - (1 - clamp(x)) ** 3;
const easeInOut = x => ((x = clamp(x)), x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
const back = x => ((x = clamp(x) - 1), 1 + 2.2 * x ** 3 + 1.2 * x ** 2); // dépasse un peu, puis se pose
/** suite pseudo-aléatoire : même graine, même décor */
const random = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ───────── objets : tracés SVG dans une boîte de 100 × 100, trous en « evenodd » ───────── */
const SHAPES = {
  cle: 'M30 26a24 24 0 1 0 22 33h12v11h11V59h7v15h11V43H52A24 24 0 0 0 30 26zM28 42a8 8 0 1 0 .1 0z',
  micro:
    'M50 4a17 17 0 0 1 17 17v24a17 17 0 0 1-34 0V21a17 17 0 0 1 17-17zM22 42h7v4a21 21 0 0 0 42 0v-4h7v4a28 28 0 0 1-24 27.7V86h16v8H30v-8h16V73.7A28 28 0 0 1 22 46z',
  roche: 'M4 96L96 52v44zM40 24a24 24 0 0 1 22 12l2 18-14 17-22 2-13-16 3-22z',
  train:
    'M24 8h52a12 12 0 0 1 12 12v50a12 12 0 0 1-12 12H24a12 12 0 0 1-12-12V20a12 12 0 0 1 12-12zM22 22v24h56V22zM25 57a6 6 0 1 0 .1 0zM75 57a6 6 0 1 0 .1 0zM28 85h10l-8 11H18zM62 85h10l10 11H70z',
  feu: 'M52 4c4 18 28 28 28 56a30 34 0 0 1-60 0c0-14 8-20 12-30 4 6 6 10 6 16 8-10 16-22 14-42zM50 56c-8 10-12 14-12 22a12 12 0 0 0 24 0c0-8-6-14-12-22z',
  contrat: 'M16 4h50l18 18v74H16zM28 30h44v6H28zM28 44h44v6H28zM28 58h28v6H28zM48 76h24v7H48z',
  soleil:
    'M50 28a22 22 0 1 0 .1 0zM46 4h8v15h-8zM46 81h8v15h-8zM4 46h15v8H4zM81 46h15v8H81zM16 22l6-6 10 10-6 6zM68 74l6-6 10 10-6 6zM16 78l10-10 6 6-10 10zM68 26l10-10 6 6-10 10z',
  piece: 'M50 6a44 44 0 1 0 .1 0zM50 15a35 35 0 1 0 .1 0zM50 22a28 28 0 1 0 .1 0zM45 34h10v32H45z',
  vague: 'M2 60c16 0 18-30 44-34 20-2 34 10 34 24-8-10-24-10-26 2-1 8 6 14 14 14 10 0 18-4 30-4v32H2z',
  miroir: 'M50 4a30 34 0 0 1 8 66.500V96H42V70.500A30 34 0 0 1 50 4zM50 12a22 26 0 1 0 .1 0z',
  coeur: 'M50 92C20 68 6 52 6 33A22 22 0 0 1 50 25A22 22 0 0 1 94 33C94 52 80 68 50 92z',
  oeil: 'M2 50S20 20 50 20s48 30 48 30-18 30-48 30S2 50 2 50zM50 32a18 18 0 1 0 .1 0zM50 42a8 8 0 1 0 .1 0z',
  ville:
    'M6 94V44h22v50zM32 94V14h26v80zM62 94V34h16v60zM82 94V56h12v38zM38 24h5v7h-5zM47 24h5v7h-5zM38 40h5v7h-5zM47 40h5v7h-5zM38 56h5v7h-5zM12 54h4v6h-4zM20 54h4v6h-4zM67 44h6v6h-6zM67 60h6v6h-6z',
  route: 'M38 6h24l34 88H4zM47 14h6l1 14h-8zM46 38h8l1 18H45zM44 66h12l1 20H43z',
  brume: 'M28 58a18 18 0 0 1 2-36 24 24 0 0 1 45 4 16 16 0 0 1 1 32zM12 68h64v7H12zM26 82h62v7H26z',
  lune: 'M62 6a44 44 0 1 0 32 62A38 38 0 0 1 62 6z',
  plante: 'M46 96V58C20 58 10 42 10 22c22 0 36 10 40 28C52 28 66 12 90 8c2 26-12 42-36 46v42z',
  barriere: 'M8 44h12v50H8zM22 50L92 14l4 8L24 60z',
  vinyle: 'M50 4a46 46 0 1 0 .1 0zM50 28a22 22 0 1 0 .1 0zM50 34a16 16 0 1 0 .1 0zM50 46a4 4 0 1 0 .1 0z',
  vent: 'M50 46C30 40 30 8 50 8s14 26 4 38zM54 50c6-20 38-20 38 0s-26 14-38 4zM50 54c20 6 20 38 0 38S36 66 46 54zM46 50C40 70 8 70 8 50s26-14 38-4z',
};

/* ───────── petits outils de dessin ───────── */
const canvas = (w, h) =>
  Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const poly = (g, pts, fill) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
};
const linear = (g, y0, y1, ...stops) => {
  const l = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([p, c]) => l.addColorStop(p, c));
  return l;
};
/** ombre du canvas : en pixels réels, d'où l'échelle s */
const shadow = (g, s, blur, y, a) => {
  g.shadowColor = `rgba(12,10,8,${a})`;
  g.shadowBlur = blur * s;
  g.shadowOffsetY = y * s;
};

/* ───────── décors : chaque direction renvoie des couches { d: profondeur, draw(g, s) } du fond vers l'avant ───────── */

/** Papier découpé : cadres percés, du plus clair au fond au plus sombre devant, avec une vraie ombre entre chaque feuille. */
function papier(seed) {
  const r = random(seed + 11);
  const hole = (g, rx, ry, cy, rough) => {
    const n = 16,
      pts = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2,
          k = 1 + (r() - 0.5) * rough;
        return [W / 2 + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
      });
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    g.moveTo(...m0);
    pts.forEach((p, i) => g.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % n])));
    g.closePath();
  };
  const sheet = (g, s, color, ...h) => {
    g.save();
    shadow(g, s, 46, 16, 0.55);
    g.beginPath();
    g.rect(-MARGE - 80, -MARGE - 80, LW + 160, LH + 160);
    hole(g, ...h);
    g.fillStyle = color;
    g.fill('evenodd');
    g.restore();
  };
  /** immeubles ou collines découpés, posés en bas d'une feuille */
  const skyline = (g, s, color, base, high) => {
    g.save();
    shadow(g, s, 34, -6, 0.45);
    g.beginPath();
    g.moveTo(-MARGE, H + MARGE);
    let x = -MARGE;
    while (x < W + MARGE) {
      const w = 90 + r() * 130,
        y = base - r() * high;
      g.lineTo(x, y);
      if (r() > 0.6) g.lineTo(x + w / 2, y - 50);
      g.lineTo(x + w, y);
      x += w;
    }
    g.lineTo(W + MARGE, H + MARGE);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.restore();
  };
  const sx = 300 + r() * 480;
  return [
    {
      d: 0.25,
      draw(g, s) {
        g.fillStyle = mix(CREAM, AMBER, 0.14);
        g.fillRect(-MARGE, -MARGE, LW, LH);
        g.save();
        shadow(g, s, 30, 10, 0.35);
        g.beginPath();
        g.arc(sx, 520, 250, 0, 7);
        g.fillStyle = CREAM;
        g.fill();
        g.restore();
        skyline(g, s, mix(CREAM, AMBER, 0.42), 1180, 260);
      },
    },
    {
      d: 0.55,
      draw(g, s) {
        skyline(g, s, mix(AMBER, INK, 0.12), 1360, 240);
        sheet(g, s, mix(CREAM, AMBER, 0.68), 540, 900, 860, 0.36);
      },
    },
    {
      d: 0.95,
      front: true,
      draw(g, s) {
        sheet(g, s, mix(AMBER, INK, 0.5), 620, 980, 900, 0.3);
      },
    },
    {
      d: 1.35,
      front: true,
      draw(g, s) {
        sheet(g, s, INK, 690, 1060, 930, 0.28);
      },
    },
  ];
}

/** Isométrique : blocs de béton ; (x, y) = coin avant du dessus du bloc. */
function iso(seed) {
  const r = random(seed + 29);
  const block = (g, x, y, a, b, h, tone) => {
    const ax = a * 0.866,
      ay = a * 0.5,
      bx = b * 0.866,
      by = b * 0.5;
    poly(
      g,
      [
        [x, y],
        [x - ax, y - ay],
        [x - ax, y - ay + h],
        [x, y + h],
      ],
      mix(tone, INK, 0.38)
    );
    poly(
      g,
      [
        [x, y],
        [x + bx, y - by],
        [x + bx, y - by + h],
        [x, y + h],
      ],
      mix(tone, INK, 0.66)
    );
    poly(
      g,
      [
        [x, y],
        [x - ax, y - ay],
        [x - ax + bx, y - ay - by],
        [x + bx, y - by],
      ],
      tone
    );
    // fentes de fenêtres sur la face éclairée, une seule allumée de temps en temps
    for (let j = 50; j < h - 40; j += 74)
      for (let i = 0.2; i < 0.8; i += 0.3) {
        const u = x - ax * i,
          v = y - ay * i + j;
        poly(
          g,
          [
            [u, v],
            [u - ax * 0.17, v - ay * 0.17],
            [u - ax * 0.17, v - ay * 0.17 + 26],
            [u, v + 26],
          ],
          r() > 0.9 ? AMBER : mix(tone, INK, 0.72)
        );
      }
  };
  return [
    {
      d: 0.25,
      draw(g) {
        g.fillStyle = linear(g, -MARGE, H + MARGE, [0, INK], [0.55, mix(INK, AMBER, 0.3)], [1, INK]);
        g.fillRect(-MARGE, -MARGE, LW, LH);
        g.strokeStyle = alpha(CREAM, 0.06);
        g.lineWidth = 3;
        g.beginPath();
        for (let c = -LH; c < LH * 1.6; c += 120) {
          g.moveTo(-MARGE, c);
          g.lineTo(W + MARGE, c - LW * 0.577);
          g.moveTo(-MARGE, c - LW * 0.577);
          g.lineTo(W + MARGE, c);
        }
        g.stroke();
        for (let i = 0; i < 9; i++)
          block(g, -60 + i * 150 + r() * 40, 620 + (i % 3) * 90 + r() * 80, 90, 90, 900, mix(INK, CREAM, 0.2));
      },
    },
    {
      d: 0.6,
      draw(g) {
        const c = mix(INK, CREAM, 0.42);
        block(g, 90 + r() * 60, 760 + r() * 120, 190, 150, 1300, c);
        block(g, 960 + r() * 60, 700 + r() * 160, 170, 200, 1300, c);
        // socle de l'objet
        block(g, 540, 1240, 420, 420, 700, mix(INK, CREAM, 0.6));
      },
    },
    {
      d: 1.35,
      front: true,
      draw(g) {
        const c = mix(INK, CREAM, 0.16);
        block(g, 20, 1500 + r() * 80, 260, 240, 900, c);
        block(g, 1040, 1560 + r() * 80, 260, 260, 900, c);
        g.fillStyle = linear(g, 1050, H, [0, alpha(INK, 0)], [0.4, alpha(INK, 0.72)], [1, alpha(INK, 0.95)]);
        g.fillRect(-MARGE, 1050, LW, LH);
      },
    },
  ];
}

/** Roman graphique : ciel tramé, ville à l'encre, premier plan en contre-jour. */
function noir(seed) {
  const r = random(seed + 47);
  const skyline = (g, base, high, lit) => {
    let x = -MARGE;
    while (x < W + MARGE) {
      const w = 110 + r() * 150,
        y = base - r() * high;
      g.fillStyle = INK;
      g.fillRect(x, y, w + 2, H + MARGE - y);
      if (r() > 0.55) g.fillRect(x + w * 0.4, y - 90, 10, 92);
      if (lit)
        for (let j = y + 40; j < base + 260; j += 62)
          for (let i = x + 24; i < x + w - 34; i += 46)
            if (r() > 0.72) {
              g.fillStyle = r() > 0.35 ? AMBER : CREAM;
              g.fillRect(i, j, 18, 28);
            }
      x += w;
    }
  };
  return [
    {
      d: 0.25,
      draw(g) {
        g.fillStyle = mix(CREAM, INK, 0.08);
        g.fillRect(-MARGE, -MARGE, LW, LH);
        g.fillStyle = INK;
        g.beginPath();
        for (let y = -MARGE, k = 0; y < 1300; y += 22, k++)
          for (let x = -MARGE + (k % 2) * 11; x < W + MARGE; x += 22) {
            // points plus gros en haut et sur les bords : la lumière reste derrière l'objet
            const q = Math.hypot((x - W / 2) / 700, (y - 720) / 820);
            const rad = clamp((q - 0.42) * 14, 0, 13);
            if (rad > 0.8) {
              g.moveTo(x + rad, y);
              g.arc(x, y, rad, 0, 6.3);
            }
          }
        g.fill();
      },
    },
    { d: 0.6, draw: g => skyline(g, 1180, 330, true) },
    {
      d: 1.35,
      front: true,
      draw(g) {
        const x = r() > 0.5 ? 60 : 1000,
          k = x < 500 ? 1 : -1;
        g.fillStyle = INK;
        // lampadaire et câbles au premier plan
        g.fillRect(x - 13, 260, 26, H);
        g.fillRect(k > 0 ? x : x - 210, 250, 210, 20);
        poly(
          g,
          [
            [x + k * 130, 270],
            [x + k * 230, 270],
            [x + k * 205, 312],
            [x + k * 155, 312],
          ],
          INK
        );
        g.fillStyle = AMBER;
        g.fillRect(x + k * 180 - 24, 312, 48, 12);
        g.strokeStyle = INK;
        g.lineWidth = 7;
        [80, 150].forEach(y => {
          g.beginPath();
          g.moveTo(-MARGE, y);
          g.quadraticCurveTo(W / 2, y + 190, W + MARGE, y - 40);
          g.stroke();
        });
        skyline(g, 1720, 120, false);
      },
    },
  ];
}
const DECORS = { papier, iso, noir };

/* couches et objets déjà dessinés, par direction, graine et échelle ; les plus anciens sont oubliés */
const cache = new Map();
const LIMIT = 40;
function cached(key, make) {
  let v = cache.get(key);
  if (!v) v = make();
  cache.delete(key);
  cache.set(key, v);
  if (cache.size > LIMIT) cache.delete(cache.keys().next().value);
  return v;
}
/** Oublie les images d'une échelle (les couches pleine définition de l'export pèsent lourd). */
export const freeScale = s => [...cache.keys()].forEach(k => k.endsWith('@' + s) && cache.delete(k));

const layersOf = (da, seed, s) =>
  cached(`${da}|${seed}@${s}`, () =>
    DECORS[da](seed).map(({ d, front, draw }) => {
      const c = canvas(LW * s, LH * s),
        g = c.getContext('2d');
      g.scale(s, s);
      g.translate(MARGE, MARGE);
      draw(g, s);
      return { c, d, front };
    })
  );

const OBJ = 900; // côté de l'image d'un objet (dessin de 700 + marge pour l'ombre et l'épaisseur)
/** Un objet dans la matière de la direction choisie. alt = seconde couleur (reflet, camp opposé). */
const objectOf = (da, name, alt, s) =>
  cached(`${da}:${name}:${alt ? 1 : 0}@${s}`, () => {
    const p = new Path2D(SHAPES[name]),
      c = canvas(OBJ * s, OBJ * s),
      g = c.getContext('2d'),
      fill = (color, dx = 0, dy = 0) => {
        g.save();
        g.translate(dx, dy);
        g.fillStyle = color;
        g.fill(p, 'evenodd');
        g.restore();
      };
    g.scale(s, s);
    g.lineJoin = 'round';
    if (da === 'iso') {
      // panneau dressé, vu de biais, avec son épaisseur
      g.translate(130, 235);
      g.transform(6.3, -1.9, 0, 6.3, 0, 0);
      for (let i = 14; i > 0; i--) fill(mix(alt ? CREAM : AMBER, INK, i > 12 ? 0.75 : 0.58), i, i * 0.6);
      fill(alt ? CREAM : AMBER);
      g.strokeStyle = alpha(CREAM, 0.45);
      g.lineWidth = 0.7;
      g.stroke(p);
      return c;
    }
    g.translate(100, 100);
    g.scale(7, 7);
    if (da === 'papier') {
      const color = alt ? INK : AMBER;
      g.save();
      shadow(g, s, 34, 20, 0.55);
      g.strokeStyle = g.fillStyle = CREAM; // bord blanc du papier découpé
      g.lineWidth = 6;
      g.stroke(p);
      g.restore();
      fill(mix(color, INK, 0.35));
      g.save();
      g.clip(p, 'evenodd');
      shadow(g, s, 10, 6, 0.5);
      fill(color, -1.6, -1.8); // seconde feuille, un peu décalée
      g.restore();
      return c;
    }
    // noir : disque clair, silhouette à l'encre, liseré de lumière sur un bord
    g.beginPath();
    g.arc(50, 50, 60, 0, 7);
    g.fillStyle = alt ? AMBER : CREAM;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    g.save();
    g.translate(50, 50);
    g.scale(0.78, 0.78);
    g.translate(-50, -50);
    g.clip(p, 'evenodd');
    g.fillStyle = alt ? CREAM : AMBER;
    g.fillRect(0, 0, 100, 100);
    fill(INK, 3.4, 2.6);
    g.restore();
    return c;
  });

export const grainOf = s =>
  cached(`grain@${s}`, () => {
    const c = canvas(256, 256),
      g = c.getContext('2d'),
      im = g.createImageData(256, 256),
      r = random(5);
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = im.data[i + 1] = im.data[i + 2] = r() > 0.5 ? 255 : 0;
      im.data[i + 3] = r() * 22;
    }
    g.putImageData(im, 0, 0);
    return c;
  });

/* ───────── texte ───────── */
export const font = fs => `400 ${fs}px Anton, Impact, sans-serif`;
const wide = (fs, da) => fs * (da === 'iso' ? 0.24 : 0.32); // espace entre deux mots (marges des étiquettes comprises)

/** Met les mots en lignes au plus grand corps qui tient dans la zone sûre. Mémorisé sur la scène, par direction. */
function layout(g, sc, da) {
  const memo = (sc.lay ||= {});
  if (memo[da]) return memo[da];
  const sig = sc.role === 'signature',
    maxW = 880,
    maxH = sig ? 880 : 500;
  for (let fs = sc.role === 'hook' ? 260 : sig ? 124 : 176; ; fs -= 6) {
    g.font = font(fs);
    const lines = [];
    let line = { w: 0, words: [] },
      over = false;
    for (const o of sc.words) {
      const t = o.t.toUpperCase(),
        w = g.measureText(t).width;
      if (w > maxW) over = true;
      if (line.words.length && line.w + wide(fs, da) + w > maxW) {
        lines.push(line);
        line = { w: 0, words: [] };
      }
      const x = line.words.length ? line.w + wide(fs, da) : 0;
      line.words.push({ ...o, t, x, w });
      line.w = x + w;
    }
    lines.push(line);
    if ((!over && lines.length * fs * 1.36 <= maxH) || fs <= 50) return (memo[da] = { fs, lines });
  }
}

function drawText(g, sc, da, t) {
  if (!sc.words.length) return;
  const { fs, lines } = layout(g, sc, da),
    pitch = fs * 1.36,
    cy = sc.role === 'signature' ? 1000 : 1290;
  g.font = font(fs);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  lines.forEach((l, i) => {
    const y0 = cy + (i - (lines.length - 1) / 2) * pitch,
      x0 = (W - l.w) / 2;
    l.words.forEach((o, j) => {
      const p = (t - o.at) / 0.24;
      if (p <= 0) return;
      const e = easeOut(p),
        tilt = da === 'papier' ? (((i * 3 + j * 5) % 5) - 2) * 0.011 : 0,
        padX = da === 'iso' ? 0 : fs * 0.13,
        hh = fs * 0.62;
      g.save();
      g.globalAlpha = clamp(p * 1.6);
      g.translate(x0 + o.x + o.w / 2, y0 + (1 - e) * fs * 0.55);
      g.rotate(tilt + (1 - e) * (j % 2 ? 0.05 : -0.05));
      const k = o.hit ? 0.82 + 0.18 * back(p) : 1;
      g.scale(k, k);
      const x = -o.w / 2,
        ty = fs * 0.04;
      if (da === 'iso') {
        g.fillStyle = o.hit ? mix(AMBER, INK, 0.62) : mix(INK, CREAM, 0.2);
        for (let d = 7; d > 0; d--) g.fillText(o.t, x + d * fs * 0.009, ty + d * fs * 0.011);
        g.fillStyle = o.hit ? AMBER : CREAM;
      } else {
        if (da === 'papier') {
          g.fillStyle = 'rgba(12,10,8,.42)';
          g.fillRect(x - padX + 7, -hh + 11, o.w + padX * 2, hh * 2);
        } else {
          g.fillStyle = INK;
          g.fillRect(x - padX - 6, -hh - 6, o.w + padX * 2 + 12, hh * 2 + 12);
        }
        g.fillStyle = o.hit ? AMBER : CREAM;
        g.fillRect(x - padX, -hh, o.w + padX * 2, hh * 2);
        g.fillStyle = INK;
      }
      g.fillText(o.t, x, ty);
      g.restore();
    });
  });
}

/** Artiste, titre et marque : seulement sur le dernier plan. */
function drawCredits(g, meta, t) {
  const p = easeOut((t - 0.35) / 0.4);
  if (p <= 0) return;
  g.save();
  g.globalAlpha = p;
  g.fillStyle = INK;
  g.fillRect(80, 1492, W - 160, 148);
  g.fillStyle = AMBER;
  g.fillRect(80, 1492, 10, 148);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const fit = (text, size, weight, y) => {
    do g.font = `${weight} ${size}px "Instrument Sans", system-ui, sans-serif`;
    while (g.measureText(text).width > 610 && --size > 20);
    g.fillText(text, 124, y);
  };
  g.fillStyle = CREAM;
  fit(meta.artist, 42, 700, 1542);
  fit(meta.title, 36, 500, 1594);
  g.font = font(58);
  g.textAlign = 'right';
  g.fillText('VERSO', W - 146, 1570);
  g.fillStyle = AMBER;
  g.fillText('/', W - 116, 1570);
  g.restore();
}

/* ───────── caméra et image complète ───────── */
function cameraOf(sc, t) {
  const q = clamp(t / sc.dur),
    e = easeInOut(q),
    m = 95 * (2 * e - 1);
  const c = {
    avant: { x: 0, y: 0, z: 1.03 + 0.15 * q },
    recul: { x: 0, y: 0, z: 1.18 - 0.14 * q },
    gauche: { x: m, y: 0, z: 1.08 },
    droite: { x: -m, y: 0, z: 1.08 },
    haut: { x: 0, y: -m * 0.8, z: 1.08 },
  }[sc.cam];
  if (sc.fx === 'tension') c.z = 1.02 + [0, 0.14, 0.32][Math.min(2, Math.floor(q * 3))] + 0.03 * q; // à-coups
  c.z += 0.09 * (1 - easeOut(t / 0.28)); // petit choc à chaque coupe
  return c;
}

/** Applique caméra et profondeur : plus une couche est proche (d grand), plus elle bouge. C'est la parallaxe. */
const move = (g, cam, d) => {
  const z = 1 + (cam.z - 1) * d;
  g.translate(W / 2 - cam.x * d, H / 2 - cam.y * d);
  g.scale(z, z);
  g.translate(-W / 2, -H / 2);
};

function drawObject(g, da, s, name, alt, x, y, size, t, turn = 1, delay = 0) {
  const p = (t - delay) / 0.38;
  if (p <= 0) return;
  g.save();
  g.translate(x, y + (1 - easeOut(p)) * 90);
  g.rotate(Math.sin(t * 1.7 + x) * (da === 'papier' ? 0.03 : 0.008));
  if (da === 'papier') {
    // fil du diorama
    g.strokeStyle = alpha(INK, 0.55);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, -size * 0.3);
    g.lineTo(0, -H);
    g.stroke();
  }
  const k = (size / 700) * (0.72 + 0.28 * back(p));
  g.globalAlpha = clamp(p * 2.5);
  g.scale(k * turn, k);
  g.drawImage(objectOf(da, name, alt, s), -OBJ / 2, -OBJ / 2, OBJ, OBJ);
  g.restore();
}

function drawSubject(g, sc, da, s, t) {
  const q = clamp(t / sc.dur);
  if (sc.role === 'signature') return drawObject(g, da, s, sc.img, false, 540, 400, 380, t + 0.2);
  if (sc.role === 'hook') return drawObject(g, da, s, sc.img, false, 540, 690, 760, t + 0.16);
  if (!sc.fx) return drawObject(g, da, s, sc.img, false, 540, 700, 600, t + 0.1);
  if (sc.fx === 'opposition') {
    drawObject(g, da, s, sc.img, false, 330, 640, 500, t);
    return drawObject(g, da, s, sc.img2 || sc.img, true, 750, 1130, 500, t, sc.img2 ? 1 : -1, 0.3);
  }
  if (sc.fx === 'double') {
    drawObject(g, da, s, sc.img, false, 540, 620, 540, t);
    g.save();
    g.translate(0, 2 * 910);
    g.scale(1, -1); // reflet sous la ligne d'eau
    drawObject(g, da, s, sc.img, true, 540, 620, 540, t, 1, 0.28);
    g.restore();
    return;
  }
  if (sc.fx === 'metaphore') {
    const a = easeInOut((q - 0.32) / 0.4) * Math.PI, // demi-tour : on voit l'autre objet au dos
      second = a > Math.PI / 2;
    return drawObject(
      g,
      da,
      s,
      second ? sc.img2 || sc.img : sc.img,
      second,
      540,
      800,
      740,
      t,
      Math.abs(Math.cos(a)) + 0.02
    );
  }
  drawObject(g, da, s, sc.img, false, 540, 800, 640, t);
}

/** Plan « opposition » : une diagonale assombrit la moitié du bas. */
function drawSplit(g, t) {
  const p = easeOut((t - 0.22) / 0.3);
  if (p <= 0) return;
  const x = W * 1.2 * p;
  poly(
    g,
    [
      [W, H],
      [W, 760],
      [W - x, 760 + x * 0.36],
      [W - x, H],
    ],
    alpha(INK, 0.86)
  );
  poly(
    g,
    [
      [W, 748],
      [W, 768],
      [W - x, 768 + x * 0.36],
      [W - x, 748 + x * 0.36],
    ],
    AMBER
  );
}

function drawRain(g, t) {
  g.strokeStyle = alpha(CREAM, 0.5);
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i < 46; i++) {
    const v = 1500 + (i % 7) * 160,
      y = ((i * 379 + t * v) % (H + 300)) - 150,
      x = ((i * 241) % (W + 300)) - 60 - (y / H) * 160;
    g.moveTo(x, y);
    g.lineTo(x - 11, y + 90);
  }
  g.stroke();
}

/** Instant qui résume l'edit : le dernier plan, tous les mots posés. */
export const posterTime = board => board.dur - 0.05;

/** Dessine l'edit à l'instant t (secondes) sur un canvas de n'importe quelle taille en 9:16. meta = { artist, title }. */
export function drawEdit(ctx, board, da, meta, t) {
  const s = Math.round((ctx.canvas.width / W) * 1000) / 1000,
    sc = board.scenes.findLast(x => t >= x.start) || board.scenes[0],
    lt = t - sc.start,
    cam = cameraOf(sc, lt),
    layers = layersOf(da, board.seed, s),
    // un plan sur deux est retourné : le même décor donne un autre cadre
    flip = board.scenes.indexOf(sc) % 2 ? -1 : 1;
  const layer = ({ c, d }) => {
    ctx.save();
    move(ctx, cam, d);
    ctx.translate(W / 2, 0);
    ctx.scale(flip, 1);
    ctx.drawImage(c, -W / 2 - MARGE, -MARGE, LW, LH);
    ctx.restore();
  };
  ctx.save();
  ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  layers.filter(l => !l.front).forEach(layer);
  if (sc.fx === 'opposition') drawSplit(ctx, lt);
  ctx.save();
  move(ctx, cam, 0.85);
  drawSubject(ctx, sc, da, s, lt);
  ctx.restore();
  if (da === 'noir') drawRain(ctx, t);
  layers.filter(l => l.front).forEach(layer);
  drawText(ctx, sc, da, lt);
  if (sc.role === 'signature') drawCredits(ctx, meta, lt);
  if (da === 'noir') {
    // case de bande dessinée
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 52;
    ctx.strokeRect(0, 0, W, H);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeRect(30, 30, W - 60, H - 60);
  }
  // grain, déplacé 12 fois par seconde
  const n = Math.floor(t * 12),
    gx = (n * 97) % 256,
    gy = (n * 61) % 256;
  ctx.translate(-gx, -gy);
  ctx.fillStyle = ctx.createPattern(grainOf(1), 'repeat');
  ctx.fillRect(gx, gy, W, H);
  ctx.restore();
}

/** Les polices du site doivent être prêtes avant de mesurer le texte (sinon repli sur Impact). */
let fonts;
export const editFonts = () =>
  (fonts ||= Promise.all(
    ['400 100px Anton', '500 40px "Instrument Sans"', '700 40px "Instrument Sans"'].map(f =>
      document.fonts.load(f, 'AÉ’').catch(() => {})
    )
  ));

/* ───────── export vidéo ───────── */
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
/** Format vidéo que ce navigateur sait enregistrer (MP4 de préférence), ou null. */
export const videoType = () =>
  typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream
    ? null
    : TYPES.find(t => MediaRecorder.isTypeSupported(t)) || null;

/**
 * Enregistre l'edit en 1080 × 1920, dans le navigateur et en temps réel. `signal` annule. Renvoie { blob, ext }.
 * L'onglet doit rester affiché : caché, le navigateur ne dessine plus et la vidéo serait figée (erreur « hidden »).
 */
export async function exportEdit(board, da, meta, { onProgress, signal }) {
  const type = videoType();
  if (!type) throw new Error('unsupported');
  await editFonts();
  const c = canvas(W, H),
    ctx = c.getContext('2d', { alpha: false });
  board.scenes.forEach(x => drawEdit(ctx, board, da, meta, x.start + x.dur - 0.01)); // prépare décors et objets
  drawEdit(ctx, board, da, meta, 0);
  const stream = c.captureStream(30),
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12_000_000 }),
    parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const stopped = new Promise((ok, ko) => {
    rec.onstop = ok;
    rec.onerror = e => ko(e.error || new Error('recorder'));
  });
  let onHide;
  try {
    rec.start(500);
    await new Promise((ok, ko) => {
      const t0 = performance.now();
      const step = now => {
        if (signal.aborted) return ko(new DOMException('annulé', 'AbortError'));
        const t = Math.max(0, (now - t0) / 1000);
        if (t >= board.dur) return ok();
        drawEdit(ctx, board, da, meta, t);
        onProgress(t / board.dur);
        requestAnimationFrame(step);
      };
      onHide = () => document.hidden && ko(new Error('hidden'));
      document.addEventListener('visibilitychange', onHide);
      requestAnimationFrame(step);
    });
    rec.stop();
    await stopped;
  } finally {
    document.removeEventListener('visibilitychange', onHide);
    if (rec.state !== 'inactive') rec.stop();
    stream.getTracks().forEach(x => x.stop());
    freeScale(1);
  }
  return { blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
}
