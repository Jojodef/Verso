/* Vraie vidéo d'un edit TikTok. L'oEmbed officiel (tiktok.com/oembed) donne la miniature, l'auteur et l'identifiant de la
   vidéo ; la lecture passe par le lecteur intégré officiel (Embed Player), dans une iframe : aucun script de TikTok ne
   s'exécute dans la page. Rien n'est enregistré : l'adresse d'une miniature expire, on la redemande. */
import { useEffect, useRef, useState } from 'react';
import { isVideoId } from './edit-link.js';

const IMAGES = /(^|\.)(tiktokcdn(-[a-z0-9]+)?|muscdn|byteimg|ibyteimg)\.com$/; // serveurs d'images de TikTok
const DUREE = 10 * 60e3;
const texte = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Adresse de miniature acceptée : https, sur un serveur d'images de TikTok. */
function image(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && IMAGES.test(x.hostname) ? x.href : null;
  } catch {
    return null;
  }
}

/** Réponse oEmbed relue : { thumb, vid, author } ; chaque champ peut manquer. Pur (testé). */
export function readOembed(j) {
  if (!j || typeof j !== 'object') return null;
  const vid = String(j.embed_product_id || /data-video-id="(\d+)"/.exec(j.html || '')?.[1] || '');
  return {
    thumb: image(j.thumbnail_url),
    vid: isVideoId(vid) ? vid : null,
    author: texte(j.author_unique_id, 40) || texte(j.author_name, 40),
  };
}

/** Lecteur officiel : démarre seul (on vient de toucher « lecture »), musique et légende affichées, sans suggestions. */
export const tiktokPlayer = vid =>
  `https://www.tiktok.com/player/v1/${vid}?autoplay=1&music_info=1&description=1&rel=0`;

const connus = new Map(); // adresse de la vidéo → { until, promise }

/** oEmbed d'une vidéo : ses infos, { missing: true } si TikTok ne la trouve pas, null s'il ne répond pas. */
export function oembed(url) {
  const hit = connus.get(url);
  if (hit && Date.now() < hit.until) return hit.promise;
  const stop = new AbortController();
  const delai = setTimeout(() => stop.abort(), 8000);
  const promise = fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url), {
    signal: stop.signal,
    referrerPolicy: 'no-referrer',
  })
    .then(async r => {
      if (r.status === 400 || r.status === 404) return { missing: true };
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return readOembed(await r.json());
    })
    .catch(() => {
      connus.delete(url); // on réessaiera au prochain affichage
      return null;
    })
    .finally(() => clearTimeout(delai));
  connus.set(url, { until: Date.now() + DUREE, promise });
  return promise;
}

/**
 * Infos TikTok d'un edit (`url` null : pas un TikTok). `ref` se pose sur l'élément qui les affiche : rien n'est demandé
 * tant qu'il est loin de l'écran. info : undefined pendant la recherche.
 */
export function useTikTok(url) {
  const ref = useRef(null);
  const [res, setRes] = useState({ url: null, info: undefined });
  useEffect(() => {
    if (!url) return;
    let off = false;
    const demander = () => oembed(url).then(info => !off && setRes({ url, info }));
    const el = ref.current;
    let io = null;
    if (el && window.IntersectionObserver) {
      io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          demander();
        },
        { rootMargin: '300px' }
      );
      io.observe(el);
    } else demander();
    return () => {
      off = true;
      io?.disconnect();
    };
  }, [url]);
  return [ref, res.url === url ? res.info : undefined];
}
