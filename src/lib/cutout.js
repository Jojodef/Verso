/* Détourage d'une personne dans le navigateur : pilote cutout.worker.js, chargé seulement au premier besoin. Sert à « Ma photo »
   (lib/my-photo.js) et à la photo d'artiste (`useArtistCut`). Rien n'est envoyé. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canvas } from './edit-kit.js';

/** Applique le masque : le sujet seul, posé en bas d'un carré transparent. ar = largeur / hauteur du sujet ;
 * left, right : hauteur où le bord de la photo le coupe (1 = jamais). */
function applyMask(img, { w, h, mask }) {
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

/** { warm, cut, stop }. cut(img, onStep) → le sujet (voir applyMask) ou null si personne ; rejette en cas d'échec.
 * onStep : { step: 'load', pct } pendant le chargement du moteur, puis { step: 'work' }. */
function createCutter() {
  let worker = null,
    ready = false,
    count = 0;
  const jobs = new Map(); // n° → { img, onStep, ok, ko }
  const failAll = () => {
    const all = [...jobs.values()];
    jobs.clear();
    all.forEach(j => j.ko(new Error('cutout')));
  };
  const stop = () => {
    worker?.terminate();
    worker = null;
    ready = false;
    failAll();
  };
  const engine = () => {
    if (worker) return worker;
    worker = new Worker(new URL('./cutout.worker.js', import.meta.url), { type: 'module' });
    worker.onerror = stop;
    worker.onmessage = ({ data }) => {
      if (data.pct) return jobs.forEach(j => j.onStep({ step: 'load', pct: data.pct }));
      if (data.ready) {
        ready = true;
        return jobs.forEach(j => j.onStep({ step: 'work' }));
      }
      const j = jobs.get(data.id);
      if (!j) return;
      jobs.delete(data.id);
      if (data.error) j.ko(new Error('cutout'));
      else j.ok(data.mask ? applyMask(j.img, data) : null);
    };
    return worker;
  };
  return {
    stop,
    warm: () => engine().postMessage({ load: true }),
    async cut(img, onStep) {
      onStep({ step: ready ? 'work' : 'load', pct: 0 });
      const bitmap = await createImageBitmap(img),
        id = ++count;
      return new Promise((ok, ko) => {
        jobs.set(id, { img, onStep, ok, ko });
        engine().postMessage({ id, bitmap }, [bitmap]);
      });
    },
  };
}

/** Un seul moteur par fenêtre, arrêté quand elle se ferme. */
export function useCutter() {
  const cutter = useMemo(createCutter, []);
  useEffect(() => cutter.stop, [cutter]);
  return cutter;
}

export const NO_CUT = { step: 'idle', pct: 0, pic: null };

const done = new Map(); // adresse de la photo → sujet détouré (ou null : personne), gardé jusqu'au rechargement de la page
const KEEP = 6;
/** Le carré réglé à la main (data/photos.js), un peu plus large et prolongé vers le bas : l'artiste avec son buste, sans la foule autour. */
function crop({ img, at }) {
  const w = img.naturalWidth,
    h = img.naturalHeight,
    [x, y, k] = at || [0.5, 0.5, 1],
    side = Math.min(w, h) * k,
    top = Math.max(0, Math.min(h - side, h * y - side / 2)),
    cw = Math.min(w, side * 1.25),
    ch = Math.min(h - top, side * 1.5),
    c = canvas(cw, ch);
  c.getContext('2d').drawImage(
    img,
    Math.max(0, Math.min(w - cw, w * x - cw / 2)),
    top,
    cw,
    ch,
    0,
    0,
    c.width,
    c.height
  );
  return c;
}

/** Photo d'artiste détourée quand `on` : { step, pct, pic, retry }. step : 'idle', 'load', 'work', 'ok', 'empty' ou 'fail'. */
export function useArtistCut(cutter, photo, on) {
  const [state, setState] = useState(NO_CUT);
  const [again, setAgain] = useState(0);
  const cur = useRef(null);
  useEffect(() => {
    const url = on && photo?.url;
    cur.current = url || null;
    if (!url) return setState(NO_CUT);
    const show = r =>
      setState(
        r
          ? {
              step: 'ok',
              pct: 100,
              pic: {
                ...r,
                url,
                key: url + ':cut',
                cut: true,
                page: photo.page,
                credit: photo.credit?.replace('recadrée', 'détourée'),
              },
            }
          : { ...NO_CUT, step: 'empty' }
      );
    if (done.has(url)) return show(done.get(url));
    const mine = () => cur.current === url;
    cutter
      .cut(crop(photo), s => mine() && setState(c => ({ ...c, pic: null, ...s })))
      .then(r => {
        const pic = r && { img: r.img, ar: r.ar, left: r.left, right: r.right };
        done.set(url, pic);
        if (done.size > KEEP) done.delete(done.keys().next().value);
        if (mine()) show(pic);
      })
      .catch(() => mine() && setState({ ...NO_CUT, step: 'fail' }));
    return () => {
      if (mine()) cur.current = null;
    };
  }, [cutter, photo, on, again]);
  const retry = useCallback(() => setAgain(n => n + 1), []);
  return { ...state, retry };
}
