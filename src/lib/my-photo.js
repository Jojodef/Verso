/* « Ma photo » : une image choisie sur l'appareil, lue, réduite et détourée dans le navigateur. Elle n'est jamais envoyée ni gardée :
   tout disparaît quand on la retire ou qu'on ferme la fenêtre « Créer un visuel ». Détourage : cutout.worker.js, chargé seulement
   quand on choisit « Ma photo ». */
import { useCallback, useEffect, useRef, useState } from 'react';
import { canvas, freePic } from './edit-kit.js';

export const PHOTO_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
const MAX_BYTES = 40e6,
  MAX_SIDE = 1800;
export const PHOTO_FAIL = {
  type: 'Choisis une image .jpg, .png ou .webp',
  size: 'Image trop lourde : 40 Mo au maximum',
  decode: 'Ton navigateur n’arrive pas à lire cette image : essaie en .jpg ou .png',
};

/** Fichier → canvas à l'endroit (orientation de l'appareil photo comprise), 1800 px de côté au plus. */
async function openPhoto(file) {
  if (!/\.(jpe?g|png|webp)$/i.test(file.name) && !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('type');
  if (file.size > MAX_BYTES) throw new Error('size');
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode().catch(() => {
      throw new Error('decode');
    });
    const k = Math.min(1, MAX_SIDE / Math.max(im.naturalWidth, im.naturalHeight)),
      c = canvas(Math.max(1, im.naturalWidth * k), Math.max(1, im.naturalHeight * k)),
      g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Applique le masque : le sujet seul, posé en bas d'un carré transparent. ar = largeur / hauteur du sujet ;
 * left, right : hauteur où le bord de la photo le coupe (1 = jamais). */
export function applyMask(img, { w, h, mask }) {
  const m = canvas(w, h),
    im = new ImageData(w, h);
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let i = 0; i < mask.length; i++) {
    im.data[i * 4 + 3] = mask[i];
    if (mask[i] < 100) continue;
    const x = i % w,
      y = (i / w) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + 1);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y + 1);
  }
  m.getContext('2d').putImageData(im, 0, 0);
  const kx = img.width / w,
    ky = img.height / h,
    [sw, sh] = [(x1 - x0) * kx, (y1 - y0) * ky],
    side = Math.max(sw, sh),
    c = canvas(side, side),
    g = c.getContext('2d'),
    at = [(side - sw) / 2 - x0 * kx, side - sh - y0 * ky, img.width, img.height];
  g.drawImage(img, ...at);
  g.globalCompositeOperation = 'destination-in';
  g.imageSmoothingQuality = 'high';
  g.drawImage(m, ...at);
  // à quelle hauteur du sujet (0 = tête, 1 = bas) le bord de la photo commence-t-il à le couper, à gauche et à droite ?
  const cutAt = x => {
    for (let y = y0; y < y1; y++)
      if (mask[y * w + x] > 128 && mask[Math.min(h - 1, y + 4) * w + x] > 128) return (y - y0) / (y1 - y0);
    return 1;
  };
  return {
    img: c,
    ar: sw / sh,
    left: cutAt(1),
    right: cutAt(w - 2),
    at: [(((x0 + x1) / 2) * kx) / img.width, (y0 * ky + Math.min(img.width, img.height) * 0.42) / img.height],
  };
}

let count = 0;
const NONE = { step: 'idle', pct: 0, pic: null };

/**
 * { photo: { key, name, img, at }, cut: { step, pct, pic }, loading, warm, open, retry, remove }. step : 'idle' → 'load' (moteur, `pct` %) → 'work' →
 * 'ok', 'empty' (personne sur la photo) ou 'fail'. `warm()` prépare le détourage pendant qu'on choisit la photo.
 */
export function useMyPhoto(onFail) {
  const [photo, setPhoto] = useState(null);
  const [cut, setCut] = useState(NONE);
  const [loading, setLoading] = useState(false);
  const worker = useRef(null);
  const ready = useRef(false);
  const cur = useRef(null); // clé de la photo affichée : une réponse en retard est ignorée
  const shot = useRef(null);
  const gone = useRef(false);

  const drop = useCallback(() => {
    const key = cur.current;
    cur.current = shot.current = null;
    if (key) freePic(key);
  }, []);
  useEffect(() => {
    gone.current = false; // en développement, React monte la fenêtre deux fois
    return () => {
      gone.current = true;
      drop();
      worker.current?.terminate();
      worker.current = null;
      ready.current = false;
    };
  }, [drop]);

  const engine = useCallback(() => {
    if (worker.current) return worker.current;
    const w = (worker.current = new Worker(new URL('./cutout.worker.js', import.meta.url), { type: 'module' }));
    const fail = () => cur.current && setCut({ ...NONE, step: 'fail' });
    w.onerror = () => {
      w.terminate();
      if (worker.current === w) worker.current = null;
      fail();
    };
    w.onmessage = ({ data }) => {
      if (data.pct) return setCut(c => (c.step === 'load' ? { ...c, pct: data.pct } : c));
      if (data.ready) {
        ready.current = true;
        return setCut(c => (c.step === 'load' ? { ...c, step: 'work' } : c));
      }
      if (data.error) return fail();
      if (data.id !== cur.current || !shot.current) return;
      if (!data.mask) return setCut({ ...NONE, step: 'empty' });
      const { at, ...pic } = applyMask(shot.current, data);
      setCut({ step: 'ok', pct: 100, pic: { ...pic, key: data.id + ':cut', cut: true } });
      // photo entière : le carré se centre sur la personne
      setPhoto(p => p && { ...p, key: data.id + ':vu', at: [...at, 1] });
    };
    return w;
  }, []);

  const run = useCallback(async () => {
    const key = cur.current;
    setCut({ ...NONE, step: ready.current ? 'work' : 'load' });
    try {
      const bitmap = await createImageBitmap(shot.current);
      if (cur.current === key) engine().postMessage({ id: key, bitmap }, [bitmap]);
    } catch {
      if (cur.current === key) setCut({ ...NONE, step: 'fail' });
    }
  }, [engine]);

  const open = async file => {
    setLoading(true);
    try {
      const img = await openPhoto(file);
      if (gone.current) return;
      drop();
      cur.current = `moi${++count}.`;
      shot.current = img;
      setPhoto({ key: cur.current, name: file.name, img, at: [0.5, 0.4, 1] });
      run();
    } catch (e) {
      onFail(PHOTO_FAIL[e.message] || PHOTO_FAIL.decode);
    }
    setLoading(false);
  };
  const remove = () => {
    drop();
    setPhoto(null);
    setCut(NONE);
  };
  return { photo, cut, loading, open, remove, retry: run, warm: () => engine().postMessage({ load: true }) };
}
