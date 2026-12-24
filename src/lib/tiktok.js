/* Vraie vidéo d'un edit TikTok avec le lecteur intégré officiel (Embed Player), en iframe : en pause il sert de miniature
   sur la carte, puis de lecteur dans la fenêtre. Aucun script de TikTok ne s'exécute dans la page. L'oEmbed officiel
   (tiktok.com/oembed) ne donne plus ni miniature ni auteur (vérifié en 2026) : il ne sert qu'à savoir si TikTok répond à
   ce navigateur avant de poser un lecteur sur une carte. */
import { useEffect, useRef, useState } from 'react';
import { editLink } from './edit-link.js';

const player = (vid, params) => `https://www.tiktok.com/player/v1/${vid}?${params}&rel=0`;
/** Dans la fenêtre : démarre seul (on vient de toucher la carte), musique et légende affichées. */
export const tiktokPlayer = vid => player(vid, 'autoplay=1&music_info=1&description=1');
/** Sur la carte : en pause, il montre l'image de la vidéo. */
export const tiktokThumb = vid => player(vid, 'autoplay=0');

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

let probe = null;
/** TikTok répond-il à ce navigateur ? Une seule demande par visite tant qu'il répond. */
function reachable(url) {
  probe ||= fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url), {
    signal: within(8000),
    referrerPolicy: 'no-referrer',
  })
    .then(r => {
      if (r.status >= 500) throw new Error('HTTP ' + r.status);
      return true;
    })
    .catch(() => {
      probe = null; // on redemandera au prochain affichage
      return false;
    });
  return probe;
}

/**
 * `ref` se pose sur la carte : rien n'est demandé à TikTok tant qu'elle est loin de l'écran (`url` null : jamais).
 * true quand le lecteur peut y être posé.
 */
export function useReachable(url) {
  const ref = useRef(null);
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!url) return;
    let off = false;
    const ask = () => reachable(url).then(r => !off && setOk(r));
    const el = ref.current;
    let io = null;
    if (el && window.IntersectionObserver) {
      io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          ask();
        },
        { rootMargin: '300px' }
      );
      io.observe(el);
    } else ask();
    return () => {
      off = true;
      io?.disconnect();
    };
  }, [url]);
  return [ref, ok];
}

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
