/* Médias d'un son : clip YouTube (`youtubeUrl`) et exclu SoundCloud (`soundcloudUrl`).
   Les adresses viennent des données (src/data/medias.js, ou directement dans songs.js) : on les relit toujours avec
   ces fonctions, qui n'acceptent que des adresses https de youtube.com / youtu.be / soundcloud.com bien formées.
   Une adresse invalide est ignorée (pas de badge, pas de bouton), jamais injectée telle quelle dans une iframe. */

const YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const SC_HOSTS = new Set(['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com', 'on.soundcloud.com']);
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

const parse = u => {
  try {
    const x = new URL(String(u).trim());
    return x.protocol === 'https:' && !x.username && !x.password ? x : null;
  } catch {
    return null;
  }
};

/** Identifiant (11 caractères) d'une vidéo YouTube : watch?v=, youtu.be/, /embed/, /shorts/, /live/. null si l'adresse ne convient pas. */
export function youtubeId(url) {
  const x = parse(url);
  if (!x) return null;
  const seg = x.pathname.split('/').filter(Boolean);
  let id = null;
  if (x.hostname === 'youtu.be') id = seg[0];
  else if (YT_HOSTS.has(x.hostname)) {
    if (seg[0] === 'watch') id = x.searchParams.get('v');
    else if (['embed', 'shorts', 'live', 'v'].includes(seg[0])) id = seg[1];
  }
  return id && YT_ID.test(id) ? id : null;
}

/** Adresse de soundcloud.com normalisée (https, sans paramètres de suivi), ou null. Un titre = /artiste/titre. */
export function soundcloudLink(url) {
  const x = parse(url);
  if (!x || !SC_HOSTS.has(x.hostname)) return null;
  const seg = x.pathname.split('/').filter(Boolean);
  if (x.hostname === 'on.soundcloud.com') return seg.length === 1 ? 'https://on.soundcloud.com/' + seg[0] : null;
  if (seg.length < 2 || seg[1] === 'sets' || seg[0] === 'discover' || seg[0] === 'search') return null;
  return 'https://soundcloud.com/' + seg.join('/');
}

/** Iframe YouTube : domaine « sans cookie » (youtube-nocookie.com), pas de vidéos suggérées d'autres chaînes. */
export const youtubeEmbed = id => `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;

/** Iframe SoundCloud (widget officiel), à la couleur d'accent ambre de Verso. */
export const soundcloudEmbed = link =>
  'https://w.soundcloud.com/player/?url=' +
  encodeURIComponent(link) +
  '&color=%23c47a44&auto_play=false&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false&visual=false';

/** Médias d'un son (objet de S) : { yt, ytUrl, sc } ; chaque champ vaut null s'il manque ou s'il est invalide. */
export function mediaOf(s) {
  const yt = s ? youtubeId(s.youtubeUrl) : null;
  const sc = s ? soundcloudLink(s.soundcloudUrl) : null;
  return { yt, ytUrl: yt ? 'https://www.youtube.com/watch?v=' + yt : null, sc };
}

export const hasMedia = s => {
  const m = mediaOf(s);
  return !!(m.yt || m.sc);
};
