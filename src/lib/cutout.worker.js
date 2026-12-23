/* Détourage d'une personne, dans un worker : la fenêtre reste fluide et la photo ne quitte pas l'appareil. Modèle MODNet
   (portrait matting, licence Apache 2.0) exécuté par ONNX Runtime Web ; moteur et modèle sont servis par Verso, chargés au premier
   besoin seulement. Messages reçus : { load: true } ou { id, bitmap } ; envoyés : { pct }, { ready }, { id, w, h, mask } (mask : opacité de
   0 à 255, null si personne), { id, error }. */
import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import modelUrl from '../assets/models/modnet.onnx?url';

const SIZES = [14.9e6, 6.7e6]; // poids attendus, pour la progression quand le serveur n'annonce pas la taille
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

/** Garde le plus grand morceau et ceux qui comptent (15 % au moins de sa taille) : les taches isolées disparaissent. */
function clean(a, w, h) {
  const tag = new Int32Array(w * h),
    sizes = [0],
    stack = [];
  for (let i = 0; i < a.length; i++) {
    if (tag[i] || a[i] < 0.5) continue;
    const n = sizes.length;
    let size = 0;
    stack.push(i);
    tag[i] = n;
    while (stack.length) {
      const p = stack.pop(),
        x = p % w;
      size++;
      for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (q >= 0 && q < a.length && !tag[q] && a[q] >= 0.5) {
          tag[q] = n;
          stack.push(q);
        }
    }
    sizes.push(size);
  }
  const best = Math.max(...sizes);
  if (best < w * h * 0.015) return false;
  const keep = sizes.map(v => v >= best * 0.15);
  // un pixel de bord (opacité faible) suit le morceau qu'il touche : on ne retire que ce qui est loin de tout morceau gardé
  const near = new Uint8Array(w * h),
    R = 10;
  for (let y = 0; y < h; y++)
    for (let x = 0, run = -99; x < w; x++) {
      if (keep[tag[y * w + x]] && tag[y * w + x]) run = x;
      if (x - run <= R) near[y * w + x] = 1;
    }
  for (let y = 0; y < h; y++)
    for (let x = w - 1, run = 1e9; x >= 0; x--) {
      if (keep[tag[y * w + x]] && tag[y * w + x]) run = x;
      if (run - x <= R) near[y * w + x] = 1;
    }
  const v = new Uint8Array(near);
  for (let x = 0; x < w; x++) {
    for (let y = 0, run = -99; y < h; y++) {
      if (near[y * w + x]) run = y;
      if (y - run <= R) v[y * w + x] = 1;
    }
    for (let y = h - 1, run = 1e9; y >= 0; y--) {
      if (near[y * w + x]) run = y;
      if (run - y <= R) v[y * w + x] = 1;
    }
  }
  for (let i = 0; i < a.length; i++) if (!v[i]) a[i] = 0;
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
