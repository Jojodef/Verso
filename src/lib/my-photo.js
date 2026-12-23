/* « Ma photo » : une image choisie sur l'appareil, lue, réduite et détourée dans le navigateur. Elle n'est jamais envoyée ni gardée :
   tout disparaît quand on la retire ou qu'on ferme la fenêtre « Créer un visuel ». Détourage : `cutter` (lib/cutout.js), chargé
   seulement au premier besoin. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { NO_CUT as NONE } from './cutout.js';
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

let count = 0;

/**
 * { photo: { key, name, img, at }, cut: { step, pct, pic }, loading, open, retry, remove }. step : 'idle' → 'load' (moteur, `pct` %) → 'work' →
 * 'ok', 'empty' (personne sur la photo) ou 'fail'.
 */
export function useMyPhoto(cutter, onFail) {
  const [photo, setPhoto] = useState(null);
  const [cut, setCut] = useState(NONE);
  const [loading, setLoading] = useState(false);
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
    };
  }, [drop]);

  const run = useCallback(async () => {
    const key = cur.current,
      mine = () => cur.current === key;
    try {
      const r = await cutter.cut(shot.current, s => mine() && setCut(c => ({ ...c, pic: null, ...s })));
      if (!mine()) return;
      if (!r) return setCut({ ...NONE, step: 'empty' });
      const { at, ...pic } = r;
      setCut({ step: 'ok', pct: 100, pic: { ...pic, key: key + ':cut', cut: true } });
      // photo entière : le carré se centre sur la personne
      setPhoto(p => p && { ...p, key: key + ':vu', at: [...at, 1] });
    } catch {
      if (mine()) setCut({ ...NONE, step: 'fail' });
    }
  }, [cutter]);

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
  return { photo, cut, loading, open, remove, retry: run };
}
