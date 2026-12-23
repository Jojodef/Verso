/* Pochette, photo d'artiste ou « Ma photo » (entière ou détourée) à la place de l'objet d'un edit. `loadPic` charge l'image avec CORS (sinon le navigateur
   interdirait l'export), `drawPic` la redessine dans la matière du style choisi, avec les couleurs de la palette en cours (C).
   Le résultat est mis en cache par edit25d.js : l'image d'origine n'est relue ni à chaque image de l'aperçu, ni pendant l'export. */
import { C, alpha, canvas, clamp, mix, outline, poly, random, rgb, shadow } from './edit-kit.js';

const images = new Map(); // adresse → Promise<HTMLImageElement | null>
/** Image prête à être dessinée puis exportée, ou null si elle manque, refuse le CORS ou tarde trop (on pourra réessayer). */
export function loadPic(url) {
  if (!images.has(url))
    images.set(
      url,
      new Promise(done => {
        const im = new Image();
        const end = v => {
          clearTimeout(limit);
          if (!v) images.delete(url);
          done(v);
        };
        const limit = setTimeout(() => end(null), 15000);
        im.crossOrigin = 'anonymous'; // sans accord du serveur : erreur de chargement, jamais un canvas bloqué
        im.onload = () => end(im.naturalWidth ? im : null);
        im.onerror = () => end(null);
        im.src = url;
      })
    );
  return images.get(url);
}

/** L'image en carré de n pixels. at = [x, y, côté] : centre (0 à 1) et côté du carré gardé (part du petit côté). */
function square({ img, at = [0.5, 0.5, 1] }, n) {
  const w = img.naturalWidth || img.width, // image chargée, ou canvas (« Ma photo »)
    h = img.naturalHeight || img.height,
    q = Math.min(w, h) * at[2],
    c = canvas(n, n),
    g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(
    img,
    clamp(w * at[0] - q / 2, 0, w - q),
    clamp(h * at[1] - q / 2, 0, h - q),
    q,
    q,
    0,
    0,
    c.width,
    c.width
  );
  return c;
}
/** L'image dans la matière du style, ou telle quelle (« Photo originale », `raw`). */
const press = (P, g, pic, alt, n) => (pic.raw ? put(g, square(pic, n)) : P.art(g, pic, alt, n));
/** Pixels du carré et leur luminance de 0 à 1, étirée pour qu'une image terne ou sombre reste lisible. */
function read(pic, n) {
  const c = square(pic, n),
    im = c.getContext('2d').getImageData(0, 0, c.width, c.width),
    d = im.data,
    l = new Float32Array(d.length / 4),
    count = new Uint32Array(256);
  let seen = 0;
  for (let i = 0; i < l.length; i++) {
    if (d[i * 4 + 3] < 128) continue; // hors du sujet détouré
    seen++;
    l[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
    count[l[i] | 0]++;
  }
  const at = part => {
    let sum = 0,
      v = 0;
    while (v < 255 && (sum += count[v]) < seen * part) v++;
    return v;
  };
  const lo = at(0.03),
    k = 1 / Math.max(40, at(0.97) - lo);
  let sum = 0;
  for (let i = 0; i < l.length; i++) {
    const out = d[i * 4 + 3] < 128;
    l[i] = out && !d[i * 4 + 3] ? 1 : clamp((l[i] - lo) * k);
    if (!out) sum += l[i];
  }
  // photo de concert ou pochette très sombre : on remonte les tons moyens, sans toucher au noir ni au blanc
  // « Ma photo » (`tone`) : une peau claire ou surexposée est aussi assombrie, jusqu'à retrouver des gris
  const own = pic.tone != null,
    up = Math.max(0.82, Math.min(own ? 2.4 : 1.1, Math.log(0.45) / Math.log(clamp(sum / (seen || 1), 0.05, 0.95))));
  for (let i = 0; i < l.length; i++) l[i] **= up;
  if (own) {
    // réglage Contraste : 0 = doux, 50 = normal, 100 = dur, autour du gris moyen
    const c = 0.5 + pic.tone / 100;
    for (let i = 0; i < l.length; i++) l[i] = clamp(0.47 + (l[i] - 0.47) * c);
  }
  return { c, im, l, n: c.width };
}
/** Dégradé de couleurs lu à q (0 à 1) ; `steps` : nombre d'aplats. */
const ramp = (colors, steps = 0) => {
  const list = colors.map(rgb);
  return q => {
    if (steps) q = Math.min(steps - 1, Math.floor(q * steps)) / (steps - 1);
    const x = clamp(q) * (list.length - 1),
      i = Math.min(list.length - 2, Math.floor(x)),
      f = x - i;
    return list[i].map((v, j) => v + (list[i + 1][j] - v) * f);
  };
};
/** Recolore : color(luminance, n° du pixel, x, y) → [r, g, b] ; keep = part de la couleur d'origine conservée. */
function paint(src, color, keep = 0) {
  const { c, im, l, n } = src,
    d = im.data;
  for (let i = 0; i < l.length; i++) {
    const o = color(l[i], i, i % n, (i / n) | 0);
    for (let j = 0; j < 3; j++) d[i * 4 + j] = o[j] * (1 - keep) + d[i * 4 + j] * keep;
  }
  c.getContext('2d').putImageData(im, 0, 0);
  return c;
}
/** Trame de points en quinconce sur 100 × 100 ; size(luminance) = rayon, en part du pas. */
function screen(g, src, step, color, size) {
  const { l, n } = src;
  g.fillStyle = color;
  g.beginPath();
  for (let y = 0, k = 0; y <= 100; y += step / 2, k++)
    for (let x = (k % 2) * (step / 2); x <= 100; x += step) {
      const q = Math.min(n - 1, ((y / 100) * n) | 0) * n + Math.min(n - 1, ((x / 100) * n) | 0),
        r = size(l[q]) * step;
      if (r < step * 0.08) continue;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, 6.3);
    }
  g.fill();
}
const box = (g, color, x, y, w, h = w) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};
const clip = g => {
  g.beginPath();
  g.rect(0, 0, 100, 100);
  g.clip();
};

const put = (g, c) => g.drawImage(c, 0, 0, 100, 100);
const flat = src => ({ ...src, c: canvas(src.n, src.n) }); // écrit à côté : la trame relit la luminance d'origine

/* Chaque style, dans une boîte de 100 comme les objets : `back` (support), `art` (l'image dans la matière du style, seule partie
   gardée quand le sujet est détouré), `over` (par-dessus). n = côté en pixels réels ; alt = seconde version (reflet, camp opposé).
   `cut` : ce qui remplace le support derrière un sujet détouré, voir `drawCut`. */
const PICS = {
  // panneau de béton peint, avec son épaisseur (la perspective est déjà posée)
  iso: {
    back(g, s, alt) {
      const a = alt ? C.paper : C.a;
      for (let i = 14; i > 0; i--) box(g, mix(a, C.ink, i > 12 ? 0.75 : 0.58), i, i * 0.6, 100);
    },
    art: (g, pic, alt, n) =>
      put(g, paint(read(pic, n), ramp([C.ink, mix(C.a, C.ink, 0.45), mix(C.a, C.paper, 0.3), C.paper]), 0.25)),
    over(g) {
      g.strokeStyle = alpha(C.paper, 0.45);
      g.lineWidth = 0.8;
      g.strokeRect(0, 0, 100, 100);
    },
    cut: () => ({ plates: [9, 7, 5, 3].map(i => [mix(C.a, C.ink, i > 7 ? 0.75 : 0.58), i, i * 0.6]) }),
  },
  // noir et blanc tramé dans une case de bande dessinée
  noir: {
    back(g, s, alt) {
      box(g, C.ink, -7, -7, 114);
      box(g, alt ? C.a : C.paper, -4.5, -4.5, 109);
      box(g, C.ink, -1.5, -1.5, 103);
    },
    art(g, pic, alt, n) {
      const src = read(pic, n),
        [ink, light] = [rgb(C.ink), rgb(alt ? C.a : C.paper)];
      put(
        g,
        paint(flat(src), l => (l < 0.24 ? ink : light))
      );
      screen(g, src, 1.7, C.ink, l => clamp((0.86 - l) / 0.62) ** 0.75 * 0.4);
    },
    cut: () => ({ ring: [C.paper, 2.2] }),
  },
  // photocopie poussée à fond : encre, papier, et des lignes entre les deux
  affiche: {
    back(g) {
      box(g, C.ink, 2, 2, 105);
      box(g, C.ink, -2.5, -2.5, 105);
    },
    art(g, pic, alt, n) {
      const [ink, light] = [rgb(C.ink), rgb(alt ? C.a : C.paper)],
        line = Math.max(2, Math.round(n / 90));
      put(
        g,
        paint(read(pic, n), (l, i, x, y) =>
          l < 0.34 ? ink : l > 0.6 ? light : (y / line) % 2 < (0.6 - l) * 7 ? ink : light
        )
      );
    },
    cut: () => ({ ring: [C.ink, 1.4], plates: [[C.ink, 3, 3]] }),
  },
  // trame de comics : aplats, points de couleur, gros contour et décalage d'impression
  pop: {
    back(g) {
      box(g, C.ink, 1, 1.5, 106);
      box(g, C.ink, -4, -4, 108);
    },
    art(g, pic, alt, n) {
      const mid = alt ? C.c : C.b,
        src = read(pic, n / 2),
        tones = [rgb(C.ink), rgb(mid), rgb(C.paper)];
      put(
        g,
        paint(flat(src), l => tones[l < 0.27 ? 0 : l < 0.5 ? 1 : 2])
      );
      screen(g, src, 2.7, mid, l => (l < 0.5 ? 0 : clamp((0.92 - l) / 0.42) * 0.46));
      screen(g, src, 2.7, C.ink, l => (l < 0.27 || l > 0.5 ? 0 : clamp((0.5 - l) / 0.23) * 0.34));
    },
    cut: () => ({ ring: [C.ink, 2], plates: [[C.ink, 3, 3]] }),
  },
  // tirage photo : couleurs un peu passées, grain, ruban adhésif et contour au feutre
  collage: {
    back(g, s) {
      shadow(g, s, 26, 14, 0.5);
      box(g, '#fffdf8', -5, -5, 110, 118);
    },
    art(g, pic, alt, n) {
      const r = random(17),
        fade = ramp([mix(C.ink, C.b, 0.15), mix(C.ink, C.paper, 0.5), C.paper]);
      put(
        g,
        paint(
          read(pic, n),
          l => {
            const k = (r() - 0.5) * 60; // grain
            return fade(l).map(v => v + k);
          },
          alt ? 0.1 : 0.55
        )
      );
    },
    over(g, s, alt) {
      [
        [16, -5, -0.5],
        [86, -4, 0.42],
      ].forEach(([x, y, a]) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        box(g, alpha(mix(C.c, C.paper, 0.35), 0.86), -13, -4, 26, 8);
        g.restore();
      });
      g.strokeStyle = alpha(alt ? C.a : C.b, 0.85);
      g.lineJoin = 'round';
      [
        [0, 1.5],
        [1.1, 0.9],
      ].forEach(([k, w]) => {
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(-7 + k, -7);
        g.lineTo(107, -6 - k);
        g.lineTo(106 - k, 114);
        g.lineTo(-6, 115 - k);
        g.closePath();
        g.stroke();
      });
    },
    cut: () => ({ ring: ['#fffdf8', 2.6], soft: 0.45 }),
  },
  // couleurs d'origine poussées, plaques d'encre décalées derrière
  maxi: {
    back(g) {
      [C.ink, C.c, C.b].forEach((color, i) => box(g, color, 8.4 - i * 2.8 - 2, 7.2 - i * 2.4 - 2, 104));
      box(g, C.ink, -2.5, -2.5, 105);
    },
    art(g, pic, alt, n) {
      const tone = ramp([C.ink, alt ? C.b : mix(C.a, C.b, 0.5), alt ? C.c : C.a, C.paper]);
      put(g, paint(read(pic, n), tone, alt ? 0.15 : 0.6));
    },
    cut: () => ({
      ring: [C.ink, 1.2],
      plates: [
        [C.ink, 7, 6],
        [C.c, 4.6, 4],
        [C.b, 2.4, 2],
      ],
    }),
  },
  // photocopie découpée aux ciseaux : bord blanc à facettes, bandes de toner
  zine: {
    back(g, s) {
      g.save();
      shadow(g, s, 30, 16, 0.55);
      outline(g, SNIP, '#fbfaf6', 9, 'bevel');
      g.restore();
      poly(g, SNIP, '#fbfaf6');
      g.clip();
    },
    art(g, pic, alt, n) {
      const r = random(23),
        tone = ramp([C.ink, C.ink, mix(C.ink, '#fbfaf6', 0.55), '#fbfaf6', '#fbfaf6']);
      g.drawImage(
        paint(read(pic, n), l => tone(l + (r() - 0.5) * 0.22)), // toner irrégulier
        pic.cut ? 0 : -3,
        pic.cut ? 0 : -3,
        pic.cut ? 100 : 106,
        pic.cut ? 100 : 106
      );
      g.globalCompositeOperation = 'multiply';
      box(g, alpha(alt ? C.a : C.c, alt ? 0.9 : 0.55), -3, alt ? -3 : 62, 106, alt ? 106 : 44);
      g.globalCompositeOperation = 'source-over';
      for (let y = 4; y < 100; y += 9 + r() * 14)
        box(g, alpha('#fbfaf6', 0.35 + r() * 0.3), -3, y, 106, 0.3 + r() * 0.7);
    },
    cut: () => ({ ring: ['#fbfaf6', 3], soft: 0.5 }),
  },
  // photo de presse suisse : noir et blanc dur, sans cadre
  suisse: {
    art: (g, pic, alt, n) =>
      put(
        g,
        paint(
          read(pic, n),
          (
            tone => l =>
              tone(pic.tone != null ? l : smooth(0.1, 0.9, l))
          )(ramp([mix(C.ink, '#000000', 0.5), '#8b8b89', '#fbfbf9']))
        )
      ),
    cut: () => ({}),
  },
  // Polaroid : tirage argentique, gros grain
  planche: {
    back(g, s) {
      shadow(g, s, 34, 14, 0.38);
      box(g, '#fffefa', -6.5, -6.5, 113, 128);
      g.shadowColor = 'transparent';
      g.strokeStyle = alpha(C.ink, 0.12);
      g.lineWidth = 0.3;
      g.strokeRect(-6.5, -6.5, 113, 128);
    },
    art(g, pic, alt, n) {
      const r = random(alt ? 41 : 31),
        tone = ramp([mix(C.ink, '#000000', 0.3), mix(C.ink, C.paper, 0.42), mix(C.paper, '#ffffff', 0.4)]);
      put(
        g,
        paint(read(pic, n), l => {
          const k = (r() + r() - 1) * 0.3;
          return tone(smooth(-0.04, 1, l) + k);
        })
      );
    },
    cut: () => ({ ring: ['#fffefa', 1.8], soft: 0.35 }),
  },
  // tirage d'affiche : noir et blanc contrasté, bords nets
  profondeur: {
    back(g, s) {
      shadow(g, s, 44, 22, 0.42);
      box(g, '#fdfaf2', -3, -3, 106);
    },
    art(g, pic, alt, n) {
      const r = random(53),
        tone = ramp([
          mix(C.ink, '#000000', 0.62),
          mix(C.ink, '#8d8883', pic.cut ? 0.85 : 0.72),
          // sujet détouré : ses blancs restent plus foncés que le papier, sinon la peau semble trouée
          pic.cut ? '#dcd8d1' : '#fbf7ee',
        ]);
      put(
        g,
        paint(read(pic, n), l => tone((pic.cut ? l : smooth(0.06, 0.88, l)) + (r() - 0.5) * 0.09))
      );
    },
    cut: () => ({ soft: 0.5 }),
  },
};
const SNIP = [
  [-1, 2],
  [48, -2],
  [101, 1],
  [98, 47],
  [102, 99],
  [55, 102],
  [1, 98],
  [3, 52],
];
const smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));

/**
 * Sujet détouré : sa silhouette sert d'ombre portée (`soft`), de plaques décalées (`plates` : [couleur, x, y]) et de bord découpé
 * (`ring` : [couleur, largeur]), puis l'image est posée dessus, limitée au sujet.
 */
function drawCut(g, s, P, pic, alt, n) {
  const mask = square(pic, n),
    side = mask.width,
    art = canvas(side, side),
    a = art.getContext('2d'),
    { ring, plates = [], soft } = P.cut();
  a.save();
  a.scale(side / 100, side / 100);
  press(P, a, pic, alt, n);
  a.restore();
  a.globalCompositeOperation = 'destination-in';
  a.drawImage(mask, 0, 0);
  const shape = color => {
    const c = canvas(side, side),
      q = c.getContext('2d');
    q.drawImage(mask, 0, 0);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = color;
    q.fillRect(0, 0, side, side);
    return c;
  };
  plates.forEach(([color, x, y]) => g.drawImage(shape(color), x, y, 100, 100));
  if (ring) {
    const c = shape(ring[0]);
    g.save();
    if (soft) shadow(g, s, 26, 12, soft / 6); // seize passes qui s'additionnent
    for (let i = 0; i < 16; i++)
      g.drawImage(c, Math.cos((i / 8) * Math.PI) * ring[1], Math.sin((i / 8) * Math.PI) * ring[1], 100, 100);
    g.restore();
  } else if (soft) {
    g.save();
    shadow(g, s, 46, 14, soft);
    g.drawImage(shape(C.ink), 0, 0, 100, 100);
    g.restore();
  }
  put(g, art);
}

/** Dessine l'image dans la matière du style `da`, dans une boîte de 100 × 100. px = côté réel de cette boîte, en pixels. */
export function drawPic(g, s, da, pic, alt, px) {
  const n = Math.max(24, Math.min(1400, Math.round(px))),
    P = PICS[da];
  g.save();
  if (pic.cut) drawCut(g, s, P, pic, alt, n);
  else {
    P.back?.(g, s, alt);
    g.shadowColor = 'transparent';
    g.save();
    clip(g);
    press(P, g, pic, alt, n);
    g.restore();
    P.over?.(g, s, alt);
  }
  g.restore();
}

/** Version pixel art : n × n cases, tramées en damier entre les couleurs de la palette, avec un cadre de jeu. */
export function pixelPic(pic, n, alt) {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
    tones = [C.ink, mix(C.ink, C.b, 0.6), alt ? C.c : C.b, alt ? mix(C.c, C.paper, 0.4) : C.a, C.paper].map(rgb),
    c = canvas(n + 8, n + 8),
    g = c.getContext('2d');
  if (pic.cut) {
    // sujet détouré : bord franc, contour d'une case
    const a = read(pic, n).im.data,
      full = (x, y) => x >= 0 && y >= 0 && x < n && y < n && a[(y * n + x) * 4 + 3] > 127;
    g.fillStyle = C.ink;
    for (let y = -1; y <= n; y++)
      for (let x = -1; x <= n; x++)
        if (!full(x, y) && (full(x + 1, y) || full(x - 1, y) || full(x, y + 1) || full(x, y - 1)))
          g.fillRect(x + 4, y + 4, 1, 1);
  } else {
    box(g, C.ink, 0, 0, n + 8);
    box(g, C.paper, 2, 2, n + 4);
  }
  const art = canvas(n, n),
    q = art.getContext('2d');
  q.drawImage(
    pic.raw
      ? square(pic, n)
      : paint(read(pic, n), (l, i, x, y) => {
          const v = l * (tones.length - 1) + (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.47);
          return tones[clamp(Math.round(v), 0, tones.length - 1)];
        }),
    0,
    0
  );
  if (pic.cut) {
    const im = q.getImageData(0, 0, n, n);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 127 ? 255 : 0;
    q.putImageData(im, 0, 0);
  }
  g.drawImage(art, 4, 4);
  return c;
}
