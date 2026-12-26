/* Le moteur du monde 3D : une scène, une caméra en orbite, et une boucle d'images qui ne tourne que si quelque chose bouge.
   Il ne sait rien de Verso ni du Disquaire : les lieux (places/) sont des listes de modules (parts/), et l'application lui
   parle par `set(état)` et reçoit `onPick`. Chargé à la demande avec three.js (voir World3D.jsx). */
import {
  BoxGeometry,
  BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCovers } from './covers.js';
import { ease, makeKit } from './kit.js';
import { goHome, makeOrbit, pan, step, turn, wallUp, zoomBy } from './orbit.js';

const FOV = 24; // longue focale : la pièce garde l'allure de la maquette isométrique

/** Fond les pièces fixes d'un groupe qui ont la même matière : quelques dessins au lieu de centaines. */
function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(),
    lots = new Map(),
    walk = o => {
      if (o.userData.live || o.userData.hit) return;
      if (o.isMesh) {
        const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
        if (!lots.has(key)) lots.set(key, []);
        lots.get(key).push(o);
      }
      o.children.forEach(walk);
    };
  root.children.forEach(walk);
  const made = [];
  for (const list of lots.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!g.attributes.uv)
        g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      return g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    });
    const one = new Mesh(mergeGeometries(geos), list[0].material);
    one.castShadow = list[0].castShadow;
    one.receiveShadow = list[0].receiveShadow;
    one.renderOrder = list[0].renderOrder;
    for (const o of list) o.removeFromParent();
    for (const g of geos) g.dispose();
    root.add(one);
    made.push(one.geometry);
  }
  return made;
}

/**
 * canvas ; places : les lieux ; palette : les couleurs de l'ambiance ; onLost() : la carte graphique nous a lâchés.
 * fixed (le film, film.js) : { width, height, lift, margin }, un canvas hors de la page, dessiné à la demande seulement
 * (`advance`, `shoot`) ; `lift` monte l'image (pixels), `margin` recule la caméra.
 * Lève une erreur si WebGL n'est pas là : l'appelant montre alors la pièce dessinée.
 */
export function makeWorld({ canvas, places, palette, still = false, onLost, fixed }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene(),
    camera = new PerspectiveCamera(FOV, 1, 0.5, 40),
    kit = makeKit(),
    covers = makeCovers(Math.min(8, renderer.capabilities.getMaxAnisotropy()), () => wake()),
    themed = [],
    stated = [],
    ticks = [],
    rooms = [],
    ghost = kit.keep(new MeshBasicMaterial({ visible: false })),
    baked = [];
  kit.setPalette(palette, true);
  covers.setPalette(palette);

  let state = { discs: [] },
    dirty = true,
    raf = 0,
    last = 0,
    shown = true,
    dead = false,
    fit = 8;
  // vue de plus haut, la pièce s'étale : on recule un peu pour qu'elle tienne
  const distance = () =>
    fit * (fixed?.margin || 1) * orbit.zoom * (1 + 0.12 * Math.max(0, orbit.pitch - here.place.view.pitch));
  const wake = () => {
    dirty = true;
    if (!raf && shown && !dead && !fixed) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const shadows = () => (renderer.shadowMap.needsUpdate = true);

  /* --- les lieux --- */
  for (const place of places) {
    const root = new Group();
    root.position.set(place.at[0], 0, place.at[1]);
    scene.add(root);
    const room = { place, root, walls: {}, hits: [], spots: new Map() },
      ctx = {
        kit,
        covers,
        ghost,
        shadows,
        size: place.size,
        height: place.height,
        walls: room.walls,
        hits: room.hits,
        spots: room.spots,
        add: (...o) => root.add(...o),
        /** Image sans lumière : la pochette telle qu'elle est. */
        flat: (color, map = null) => kit.keep(new MeshBasicMaterial({ color, map })),
        pad: (w, h, d) => new BoxGeometry(w, h, d),
        onTheme: f => themed.push(f), // (nom de l'ambiance)
        onState: f => stated.push(f), // (état, premier passage)
        onTick: f => ticks.push(f), // (dt, état, sans animation) → vrai, ou 'slow', tant que ça bouge
      };
    for (const [part, options] of place.parts) part(ctx, options);
    // les murs se couchent un par un : chacun est fondu à part
    for (const w of Object.values(room.walls)) w.g.userData.live = true;
    baked.push(...bake(root));
    for (const w of Object.values(room.walls)) baked.push(...bake(w.g));
    rooms.push(room);
  }
  let here = rooms[0];
  const centre = new Vector3(),
    orbit = makeOrbit(here.place.view);
  const settleIn = () => {
    const { at, size, height } = here.place;
    centre.set(at[0] + size[0] / 2, height * 0.47, at[1] + size[1] / 2);
  };
  settleIn();
  for (const f of themed) f(palette.room);

  /* --- la caméra --- */
  const eye = new Vector3(),
    look = new Vector3(),
    direction = (yaw, pitch) =>
      eye.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const aim = (dist, o) => {
    look.set(centre.x + o.x, centre.y + o.y, centre.z + o.z);
    camera.position.copy(direction(o.yaw, o.pitch)).multiplyScalar(dist).add(look);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  };
  /** La distance à laquelle tout le lieu tient dans le cadre, vu de la position de départ. */
  const measure = () => {
    const { at, size, height, view } = here.place,
      v = new Vector3();
    let a = 2,
      b = 40;
    for (let i = 0; i < 24; i++) {
      const mid = (a + b) / 2;
      aim(mid, { ...view, x: 0, y: 0, z: 0 });
      let out = 0;
      for (const x of [-0.08, size[0] + 0.08])
        for (const y of [-0.12, height])
          for (const z of [-0.08, size[1] + 0.08]) {
            v.set(at[0] + x, y, at[1] + z).project(camera);
            out = Math.max(out, Math.abs(v.x), Math.abs(v.y));
          }
      if (out > 0.95) a = mid;
      else b = mid;
    }
    fit = b;
  };
  const maxRatio = () => (fixed ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  let ratio = maxRatio(), // baisse si l'appareil peine (watchSpeed) : seulement pendant le mouvement
    sharp = 0,
    size = '';
  const draw = () => {
    aim(distance(), orbit);
    renderer.render(scene, camera);
  };
  const resize = () => {
    const w = fixed ? fixed.width : canvas.clientWidth,
      h = fixed ? fixed.height : canvas.clientHeight,
      now = w + ' ' + h;
    if (!w || !h || now === size) return;
    const first = !size;
    size = now;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    measure();
    if (fixed?.lift) camera.setViewOffset(w, h, 0, fixed.lift, w, h); // après la mesure, qui suppose l'image centrée
    if (!first) draw(); // changer de taille vide le canvas : on redessine avant qu'il s'affiche
    wake();
  };

  /* --- une image --- */
  let slowCount = 0,
    n = 0,
    skip = false;
  const watchSpeed = ms => {
    // trop lent plusieurs images de suite : on dessine moins de pixels, plutôt que de saccader
    n++;
    if (ms > 24) slowCount++;
    if (n < 30) return;
    if (slowCount > 15 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      renderer.setPixelRatio(ratio);
    }
    n = slowCount = 0;
  };
  /** Fait avancer de dt secondes tout ce qui bouge : caméra, couleurs, murs, modules. */
  function advance(dt) {
    const moving = step(orbit, dt, still);
    let more = moving,
      slow = false;
    if (kit.tick(still ? 1 : dt)) more = true;
    for (const room of rooms)
      for (const [name, w] of Object.entries(room.walls)) {
        const up = wallUp(name, orbit.yaw) ? 1 : 0;
        if (w.up === up) continue;
        if (still) w.up = up;
        else if (ease(w, 'up', up, dt, 10)) more = true;
        w.g.scale.y = Math.max(w.up, 0.001);
        w.g.visible = w.up > 0.01;
        shadows();
      }
    for (const f of ticks) {
      const r = f(dt, state, still);
      if (r === 'slow') slow = true;
      else if (r) more = true;
    }
    return { more, slow };
  }
  function frame(now) {
    raf = 0;
    if (dead || !shown) return;
    if (sharp) {
      clearTimeout(sharp);
      sharp = 0;
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    if (skip) {
      skip = false; // une image sur deux quand seul le disque tourne
      raf = requestAnimationFrame(frame);
      return;
    }
    const { more, slow } = advance(dt);
    if (last && more) watchSpeed(now - last);
    last = now;
    draw();
    dirty = false;
    if (more || slow) {
      skip = !more;
      raf = requestAnimationFrame(frame);
    } else {
      last = 0;
      // à l'arrêt, une dernière image à pleine définition
      if (ratio < maxRatio())
        sharp = setTimeout(() => {
          if (dead || raf) return;
          renderer.setPixelRatio(maxRatio());
          draw();
        }, 160);
    }
  }

  /* --- ce qu'on touche --- */
  const ray = new Raycaster(),
    pt = new Vector2();
  const cast = (x, y) => {
    pt.set(x * 2 - 1, 1 - y * 2);
    ray.setFromCamera(pt, camera);
  };
  const standing = o => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return !Object.values(here.walls).some(w => w.up < 0.6 && w.g.getObjectById(o.id));
  };
  /** Ce qui est sous (x, y), en fractions du cadre : { kind: 'disc', i, empty } | { kind: 'deck' } | { kind: 'tv' } | null. */
  const pick = (x, y) => {
    cast(x, y);
    const list = here.hits.filter(h => standing(h) && !(h.userData.hit.empty && !state.fill));
    return ray.intersectObjects(list, false)[0]?.object.userData.hit || null;
  };
  /** Le point du lieu sous le doigt : on zoome vers lui. */
  const pointAt = (x, y) => {
    cast(x, y);
    const p = ray.ray.at(distance(), new Vector3()).sub(centre),
      r = here.place.size[0] / 2;
    return { x: Math.max(-r, Math.min(r, p.x)), y: Math.max(-1, Math.min(1, p.y)), z: Math.max(-r, Math.min(r, p.z)) };
  };
  const right = new Vector3(),
    up = new Vector3();

  const lost = e => {
    e.preventDefault();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);
  document.fonts?.ready.then(() => {
    if (dead) return;
    covers.repaint();
    kit.repaint();
    wake();
  });

  resize();
  return {
    turn(dx, dy) {
      turn(orbit, dx, dy);
      wake();
    },
    /** L'élan au lâcher, en fractions du cadre par seconde. */
    fling(vx, vy) {
      if (still) return;
      orbit.v.yaw = Math.max(-7, Math.min(7, -vx * Math.PI));
      orbit.v.pitch = Math.max(-2, Math.min(2, vy * Math.PI * 0.55));
      wake();
    },
    hold() {
      orbit.v.yaw = orbit.v.pitch = 0;
      orbit.g.yaw = orbit.yaw;
      orbit.g.pitch = orbit.pitch;
    },
    /** f < 1 rapproche ; renvoie faux si on est déjà au bout. */
    zoom(f, at) {
      const ok = zoomBy(orbit, f, at && pointAt(...at));
      if (ok) wake();
      return ok;
    },
    pan(dx, dy) {
      const h = 2 * distance() * Math.tan((FOV * Math.PI) / 360);
      right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(-dx * h * camera.aspect);
      up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(dy * h);
      pan(orbit, right.add(up), here.place.size[0] / 2);
      wake();
    },
    home() {
      goHome(orbit);
      wake();
    },
    pick,
    advance,
    /** Une image à la demande, la caméra posée en `v` = { yaw, pitch, zoom, x, y, z }, après dt secondes d'animation. */
    shoot(v, dt) {
      Object.assign(orbit, v);
      Object.assign(orbit.g, v);
      advance(dt);
      draw();
    },
    /** Les pochettes demandées sont arrivées (ou ont échoué). */
    ready: () => covers.ready(),
    /** Le mur d'un emplacement est-il debout ? Sinon on y revient. */
    face(i) {
      const spot = here.spots.get(i);
      if (!spot) return;
      const w = Object.values(here.walls).find(x => x.g.getObjectById(spot.id));
      if (
        w &&
        !wallUp(
          Object.keys(here.walls).find(k => here.walls[k] === w),
          orbit.g.yaw
        )
      )
        this.home();
    },
    /** Aller dans un autre lieu (places/index.js). */
    focus(id) {
      const next = rooms.find(r => r.place.id === id);
      if (!next || next === here) return;
      here = next;
      settleIn();
      orbit.home = here.place.view;
      measure();
      this.home();
    },
    set(next, first) {
      state = next;
      for (const f of stated) f(state, first);
      covers.keepOnly(new Set(state.discs.filter(Boolean).map(d => d.al)));
      shadows();
      wake();
    },
    setPalette(p) {
      kit.setPalette(p, still);
      covers.setPalette(p);
      for (const f of themed) f(p.room);
      wake();
    },
    /** Hors de l'écran : plus rien ne tourne. */
    show(yes) {
      shown = yes;
      if (yes) wake();
    },
    resize,
    get stats() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        dirty,
        running: !!raf,
        ratio,
      };
    },
    dispose() {
      clearTimeout(sharp);
      dead = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      covers.dispose();
      kit.dispose();
      for (const g of baked) g.dispose();
      renderer.dispose();
      // rend la mémoire tout de suite, sauf si le même canvas est repris (React le remonte en développement)
      setTimeout(() => {
        if (!canvas.isConnected && !renderer.getContext().isContextLost()) renderer.forceContextLoss();
      });
    },
  };
}
