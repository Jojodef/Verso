/* Vraie vidéo d'un edit TikTok avec le lecteur intégré officiel (Embed Player), en iframe. **Rien n'est demandé à TikTok
   avant un clic annoncé** (RGPD, et la page reste légère) : la carte montre une façade, le lecteur n'est posé que dans la
   fenêtre. Aucun script de TikTok ne s'exécute dans la page. Pas de miniature : l'oEmbed officiel n'en donne plus
   (vérifié en 2026). */
import { useEffect, useRef, useState } from 'react';
import { editLink } from './edit-link.js';

/** Lecteur de la fenêtre : démarre seul (on vient de demander la vidéo), musique et légende affichées. */
export const tiktokPlayer = vid =>
  `https://www.tiktok.com/player/v1/${vid}?autoplay=1&music_info=1&description=1&rel=0`;

/** Ce que dit un message du lecteur : 'ready', 'refused' (il ne peut pas montrer cette vidéo) ou null. Pur (testé). */
export function playerEvent(d) {
  if (!d || typeof d !== 'object' || d['x-tiktok-player'] !== true) return null;
  if (d.type === 'onPlayerReady') return 'ready';
  // 1001 = INVALID_VIDEO : supprimée, privée, ou que TikTok ne laisse pas lire hors de chez lui
  return d.type === 'onPlayerError' && d.value?.errorCode === 1001 ? 'refused' : null;
}

/** `frame` se pose sur l'iframe du lecteur ; state suit ses messages ('ready', 'refused' ou null). */
export function usePlayerState() {
  const frame = useRef(null);
  const [state, setState] = useState(null);
  useEffect(() => {
    const hear = e => {
      if (e.origin !== 'https://www.tiktok.com' || e.source !== frame.current?.contentWindow) return;
      const s = playerEvent(e.data);
      if (s) setState(old => (old === 'refused' ? old : s));
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, []);
  return [frame, state];
}

const within = ms => {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return stop.signal;
};

/**
 * Lien court (« Copier le lien » de l'appli) → { url, vid } par la fonction `api/tiktok-lien.js` ; { missing: true } s'il ne
 * mène à aucune vidéo ; null si on n'a pas pu le lire (hors ligne, `npm run dev` sans la fonction).
 */
export async function resolveShort(code) {
  try {
    const r = await fetch('/api/tiktok-lien?code=' + encodeURIComponent(code), { signal: within(8000) });
    const json = r.headers.get('content-type')?.includes('json') ? await r.json() : null;
    if (r.status === 404 && json) return { missing: true };
    const link = r.ok ? editLink(json?.url) : null;
    return link?.vid ? { url: link.url, vid: link.vid } : null;
  } catch {
    return null;
  }
}
