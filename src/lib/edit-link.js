/* Lien d'un edit posté : quelle plateforme, quelle adresse garder, quelle vidéo TikTok. Pur (sans navigateur) : le
   formulaire et le reducer relisent le lien avec la même fonction, et seule une adresse https d'un domaine connu passe. */
import { youtubeId } from './media.js';

const TIKTOK = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']);
const TIKTOK_COURT = new Set(['vm.tiktok.com', 'vt.tiktok.com']); // liens « Partager » : l'identifiant n'y est pas
const INSTAGRAM = new Set(['instagram.com', 'www.instagram.com']);
const YOUTUBE = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
/** Identifiant d'une vidéo TikTok : des chiffres. */
export const isVideoId = v => /^\d{8,25}$/.test(String(v));

function tiktok(x) {
  const seg = x.pathname.split('/').filter(Boolean);
  const garde = 'https://' + x.hostname + x.pathname; // sans les paramètres de suivi
  if (TIKTOK_COURT.has(x.hostname)) return seg.length === 1 ? { url: garde, vid: null } : null;
  if (seg.length === 2 && seg[0] === 't') return { url: garde, vid: null };
  // /@pseudo/video/<id>, /@pseudo/photo/<id>, /v/<id>.html, /embed/v2/<id>, /player/v1/<id>
  const i = seg.findIndex(s => ['video', 'photo', 'v', 'v2', 'v1'].includes(s));
  const vid = i < 0 ? '' : String(seg[i + 1] || '').replace(/\.html$/, '');
  return isVideoId(vid) ? { url: garde, vid } : null;
}

/** Code d'un lien court : des lettres et des chiffres, rien d'autre. */
export const isShortCode = c => /^[A-Za-z0-9]{5,16}$/.test(c);

/** Code d'un lien court (vm. ou vt.tiktok.com/<code>, tiktok.com/t/<code>), ou null. */
export function shortCode(url) {
  try {
    const x = new URL(url),
      seg = x.pathname.split('/').filter(Boolean);
    const code =
      TIKTOK_COURT.has(x.hostname) && seg.length === 1
        ? seg[0]
        : TIKTOK.has(x.hostname) && seg.length === 2 && seg[0] === 't'
          ? seg[1]
          : '';
    return isShortCode(code) ? code : null;
  } catch {
    return null;
  }
}

/** Pseudo écrit dans l'adresse d'une vidéo (/@pseudo/video/…), ou ''. */
export const tiktokAuthor = url => /^https:\/\/[^/]+\/@([\w.-]{1,40})\//.exec(url || '')?.[1] || '';

/**
 * Le lien collé → { p: 'TikTok' | 'Reels' | 'Shorts', url, vid }. null : lien non reconnu. `url` null : lien TikTok qui
 * n'est pas celui d'une vidéo (profil, recherche…). `vid` : identifiant TikTok quand le lien le contient.
 */
export function editLink(raw) {
  let x;
  try {
    x = new URL(
      String(raw || '')
        .trim()
        .split(/\s+/)[0]
    );
  } catch {
    return null;
  }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password || x.port) return null;
  x.protocol = 'https:';
  if (TIKTOK.has(x.hostname) || TIKTOK_COURT.has(x.hostname)) {
    const t = tiktok(x);
    return { p: 'TikTok', url: t?.url ?? null, vid: t?.vid ?? null };
  }
  if (INSTAGRAM.has(x.hostname)) return { p: 'Reels', url: 'https://' + x.hostname + x.pathname, vid: null };
  if (YOUTUBE.has(x.hostname)) {
    const id = youtubeId(x.href);
    return {
      p: 'Shorts',
      url: id ? 'https://www.youtube.com/shorts/' + id : 'https://' + x.hostname + x.pathname,
      vid: null,
    };
  }
  return null;
}
