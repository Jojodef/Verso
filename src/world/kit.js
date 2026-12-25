/* La boîte à outils des modules (parts/) : formes, matières partagées et textures dessinées. Une matière est nommée d'après
   sa couleur dans la palette (`mat('wood-front')`) : changer d'ambiance change la matière, donc tout ce qui l'utilise. */
import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* rugosité et métal de chaque matière ; `base` : une matière dérivée d'une couleur */
const LOOK = {
  metal: { roughness: 0.32, metalness: 0.75 },
  vinyl: { roughness: 0.28, metalness: 0.1 },
  bezel: { roughness: 0.45 },
  'deck-front': { roughness: 0.5 },
  'tv-front': { roughness: 0.48 },
  'wood-front': { roughness: 0.62 },
  'wood-top': { roughness: 0.55 },
};

export function makeKit() {
  const mats = new Map(), // clé → { m, name, glow }
    trash = new Set(), // tout ce qu'il faudra rendre à la carte graphique
    textures = new Map(),
    painters = []; // à redessiner quand l'ambiance change
  let palette = null,
    fade = null;
  const keep = x => (trash.add(x), x);

  const colorOf = name => new Color(name[0] === '#' ? name : palette[name] || '#000000');

  /** Matière éclairée, d'une couleur de la palette. `opts` : réglages three en plus (une matière à part). */
  const mat = (name, opts, tag = '') => {
    const key = name + '|' + tag;
    if (!mats.has(key))
      mats.set(key, {
        name,
        m: keep(
          new MeshStandardMaterial({ roughness: 0.82, metalness: 0, color: colorOf(name), ...LOOK[name], ...opts })
        ),
      });
    return mats.get(key).m;
  };
  /** Matière qui éclaire d'elle-même (ampoule, écran, néon) : la lumière n'y change rien. */
  const glow = (name, opts, tag = '') => {
    const key = 'glow:' + name + '|' + tag;
    if (!mats.has(key)) mats.set(key, { name, m: keep(new MeshBasicMaterial({ color: colorOf(name), ...opts })) });
    return mats.get(key).m;
  };

  const mesh = (geo, m, [x, y, z] = [0, 0, 0], { cast = true, receive = true } = {}) => {
    const o = new Mesh(keep(geo), m);
    o.position.set(x, y, z);
    o.castShadow = cast;
    o.receiveShadow = receive;
    return o;
  };
  /** Pavé aux arêtes adoucies ; `at` : le milieu de sa base. */
  const box = (w, h, d, m, [x, y, z] = [0, 0, 0], r = 0.012, opts) =>
    mesh(
      r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d),
      m,
      [x, y + h / 2, z],
      opts
    );
  /** Cylindre debout ; `at` : le milieu de sa base. */
  const tube = (r0, r1, h, m, [x, y, z] = [0, 0, 0], n = 32, opts) =>
    mesh(new CylinderGeometry(r1, r0, h, n), m, [x, y + h / 2, z], opts);
  const plane = (w, h, m, at, opts = { cast: false }) => mesh(new PlaneGeometry(w, h), m, at, opts);
  const disk = (r, m, at, opts = { cast: false }) => mesh(new CircleGeometry(r, 48), m, at, opts);
  const group = (...kids) => {
    const g = new Group();
    if (kids.length) g.add(...kids);
    return g;
  };

  /** Ce qui bouge, s'allume ou change : à ne pas fondre avec le décor (voir bake, engine.js). */
  const live = o => ((o.userData.live = true), o);

  /** Texture dessinée sur un canvas : draw(ctx, w, h, palette). `live` : redessinée quand l'ambiance change. */
  const draw = (name, w, h, paint, { live: again = false, repeat } = {}) => {
    if (textures.has(name)) return textures.get(name);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = keep(new CanvasTexture(c));
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.repeat.set(...repeat);
    }
    t.redraw = () => {
      const x = c.getContext('2d');
      x.clearRect(0, 0, w, h);
      x.save();
      paint(x, w, h, palette);
      x.restore();
      t.needsUpdate = true;
    };
    t.redraw();
    if (again) painters.push(t);
    textures.set(name, t);
    return t;
  };
  /** Voile sombre posé sur une surface (coin d'un mur, pied d'un meuble) : une ombre dessinée, qui ne coûte rien. */
  const shade = (w, h, name, paint, at) => {
    const m = new MeshBasicMaterial({
      map: draw('ombre-' + name, 256, 256, paint),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const o = plane(w, h, keep(m), at, { cast: false, receive: false });
    o.renderOrder = 1;
    return o;
  };

  return {
    mat,
    glow,
    mesh,
    box,
    tube,
    plane,
    disk,
    group,
    draw,
    shade,
    live,
    keep,
    DoubleSide,
    get palette() {
      return palette;
    },
    /** Change d'ambiance : tout de suite la première fois (ou `now`), sinon en fondu (voir tick). */
    setPalette(p, now) {
      const first = !palette;
      palette = p;
      for (const t of painters) t.redraw();
      fade = { t: first || now ? 1 : 0, from: new Map([...mats.values()].map(x => [x, x.m.color.clone()])) };
      if (fade.t === 1) this.tick(0);
    },
    /** Les textures dessinées avec du texte, une fois les polices arrivées. */
    repaint() {
      for (const t of painters) t.redraw();
    },
    /** Avance le fondu des couleurs ; vrai tant qu'il dure. */
    tick(dt) {
      if (!fade) return false;
      fade.t = Math.min(1, fade.t + dt / 0.45);
      const k = fade.t * fade.t * (3 - 2 * fade.t);
      for (const [x, from] of fade.from) x.m.color.lerpColors(from, colorOf(x.name), k);
      if (fade.t < 1) return true;
      fade = null;
      return false;
    },
    dispose() {
      for (const x of trash) x.dispose();
      trash.clear();
      mats.clear();
      textures.clear();
    },
  };
}

/** Rapproche `o[k]` de `to` (part/s) ; vrai tant qu'il en reste. */
export function ease(o, k, to, dt, speed = 12) {
  const d = to - o[k];
  if (Math.abs(d) < 0.002) {
    o[k] = to;
    return false;
  }
  o[k] += d * (1 - Math.exp(-speed * dt));
  return true;
}
