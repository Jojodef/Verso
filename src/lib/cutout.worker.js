/* Détourage d'une personne, dans un worker : la fenêtre reste fluide et la photo ne quitte pas l'appareil. Modèle MODNet
   (portrait matting, licence Apache 2.0), en précision 16 bits : la version 8 bits, deux fois plus légère, perdait le cou et les
   épaules des peaux claires. Il est exécuté par ONNX Runtime Web ; moteur et modèle sont servis par Verso, chargés au premier
   besoin seulement. Messages reçus : { load: true } ou { id, bitmap } ; envoyés : { pct }, { ready }, { id, w, h, mask } (mask : opacité de
   0 à 255, null si personne), { id, error }. */
import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import modelUrl from '../assets/models/modnet.onnx?url';

const SIZES = [14.9e6, 13e6]; // poids attendus, pour la progression quand le serveur n'annonce pas la taille
const got = [0, 0];
async function grab(url, i) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const parts = [],
    reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got[i] += value.length;
    postMessage({ pct: Math.min(99, Math.round(((got[0] + got[1]) / (SIZES[0] + SIZES[1])) * 100)) });
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

let session = null;
const load = () =>
  (session ||= (async () => {
    const [wasm, model] = await Promise.all([grab(wasmUrl, 0), grab(modelUrl, 1)]);
    ort.env.wasm.wasmBinary = wasm.buffer;
    ort.env.wasm.numThreads = 1; // plusieurs fils demanderaient un site isolé (en-têtes COOP / COEP)
    const s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
    postMessage({ ready: true });
    return s;
  })());

/** Morceaux d'un seul tenant des pixels où `on(i)` est vrai : tag[i] = n° du morceau (0 = aucun), sizes[n] = sa taille. */
function pieces(w, h, on) {
  const tag = new Int32Array(w * h),
    sizes = [0],
    stack = [];
  for (let i = 0; i < tag.length; i++) {
    if (tag[i] || !on(i)) continue;
    const n = sizes.length;
    let size = 0;
    stack.push(i);
    tag[i] = n;
    while (stack.length) {
      const p = stack.pop(),
        x = p % w;
      size++;
      for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (q >= 0 && q < tag.length && !tag[q] && on(q)) {
          tag[q] = n;
          stack.push(q);
        }
    }
    sizes.push(size);
  }
  return { tag, sizes };
}
/** Distance de chaque pixel (à peu près euclidienne) au pixel le plus proche où `on(i)` est vrai. */
function distance(w, h, on) {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = on(i) ? 0 : 1e6;
  const pass = (i, x, dx, dy) => {
    const side = dx < 0 ? x > 0 : x < w - 1,
      back = dx < 0 ? x < w - 1 : x > 0,
      row = i + dy * w,
      inside = row >= 0 && row < d.length;
    let v = d[i];
    if (side) v = Math.min(v, d[i + dx] + 1);
    if (inside) {
      v = Math.min(v, d[row] + 1);
      if (side) v = Math.min(v, d[row + dx] + 1.41);
      if (back) v = Math.min(v, d[row - dx] + 1.41);
    }
    d[i] = v;
  };
  for (let i = 0; i < d.length; i++) pass(i, i % w, -1, -1);
  for (let i = d.length - 1; i >= 0; i--) pass(i, i % w, 1, 1);
  return d;
}

/**
 * Nettoie l'opacité donnée par le modèle ; renvoie false s'il n'y a personne. Dans l'ordre : taches isolées retirées, trous de la
 * silhouette bouchés, petites entailles refermées là où le modèle hésite, intérieur rendu tout à fait opaque. Seul le bord (cheveux)
 * garde une transparence.
 */
function clean(a, w, h) {
  const subject = i => a[i] >= 0.5;
  const { tag, sizes } = pieces(w, h, subject),
    best = Math.max(...sizes);
  if (best < w * h * 0.015) return false;
  // le plus grand morceau et ceux qui comptent (15 % de sa taille), avec leur bord flou
  const far = distance(w, h, i => tag[i] && sizes[tag[i]] >= best * 0.15);
  for (let i = 0; i < a.length; i++) if (far[i] > 10) a[i] = 0;

  // un vide qui ne touche ni le haut ni les côtés est un trou ; un grand vide très net reste (bras sur la hanche, jambes écartées)
  const gaps = pieces(w, h, i => !subject(i)),
    sum = new Float64Array(gaps.sizes.length),
    outside = new Uint8Array(gaps.sizes.length);
  for (let i = 0; i < a.length; i++) {
    const n = gaps.tag[i],
      x = i % w;
    sum[n] += a[i];
    if (i < w || x === 0 || x === w - 1) outside[n] = 1;
  }
  const hole = n => n && !outside[n] && (gaps.sizes[n] < best * 0.02 || sum[n] / gaps.sizes[n] > 0.12);
  for (let i = 0; i < a.length; i++) if (hole(gaps.tag[i])) a[i] = 1;

  // fermeture : dilatation puis érosion
  const R = 5,
    out = distance(w, h, subject),
    back = distance(w, h, i => out[i] > R);
  for (let i = 0; i < a.length; i++) if (a[i] > 0.08 && back[i] > R) a[i] = Math.max(a[i], 0.95);

  const deep = distance(w, h, i => !subject(i));
  for (let i = 0; i < a.length; i++) if (deep[i] > 4) a[i] = 1;
  return true;
}

async function cut(bitmap) {
  const s = await load(),
    k = 512 / Math.min(bitmap.width, bitmap.height),
    // le modèle veut des côtés multiples de 32 ; un panorama est limité à 1024
    side = v => Math.max(32, Math.min(1024, Math.round((v * k) / 32) * 32)),
    w = side(bitmap.width),
    h = side(bitmap.height),
    c = new OffscreenCanvas(w, h),
    g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const d = g.getImageData(0, 0, w, h).data,
    n = w * h,
    x = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) x[j * n + i] = d[i * 4 + j] / 127.5 - 1;
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w]) }),
    a = Float32Array.from(out[s.outputNames[0]].data);
  if (!clean(a, w, h)) return { w, h, mask: null };
  const mask = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) {
    const q = Math.min(1, Math.max(0, (a[i] - 0.2) / 0.7)); // bord un peu resserré : pas de liseré de l'ancien fond
    mask[i] = q * q * (3 - 2 * q) * 255;
  }
  return { w, h, mask };
}

onmessage = async ({ data }) => {
  try {
    if (data.load) await load();
    else postMessage({ id: data.id, ...(await cut(data.bitmap)) });
  } catch (e) {
    session = null; // on pourra réessayer
    got.fill(0);
    postMessage({ id: data.id, error: String(e?.message || e) });
  }
};
