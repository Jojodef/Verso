/* Extraits officiels de 30 s : Deezer d'abord (lib/deezer.js), puis l'API publique iTunes Search en secours (aucun fichier
   audio hébergé par Verso). On ne cherche que pour les albums recensés (vrais artistes, `reel`) : un artiste fictif n'a pas
   d'extrait, et chercher son nom risquerait de faire jouer le morceau d'un vrai artiste homonyme sous un faux nom.
   Mêmes règles pour les deux sources : titre ET artiste identiques (casse, accents et ponctuation ignorés) et, quand les deux
   durées sont connues, durée proche : sinon rien (« Extrait indisponible »). On préfère la version de l'album du catalogue à
   celle d'une compilation. Les adresses renvoyées sont revérifiées (https, domaines Deezer ou Apple) avant d'aller dans une
   balise <audio>. */
import { AL, S } from '../data/index.js';
import { searchDeezer } from './deezer.js';
import { nz } from './format.js';

const API = 'https://itunes.apple.com/search';
const cache = new Map(); // id du son → { res: Promise<{ url, link, from, until } | null>, until }

/** MusicBrainz écrit « Khéops ∈ à l'horizon », iTunes « Kheops appartient à l'horizon » : on lit le symbole. */
const spoken = t => String(t).replace(/∈/g, 'appartient');
/** lettres et chiffres seulement */
const key = t => nz(spoken(t)).replace(/[^a-z0-9]+/g, '');
/** Deux écritures d'un même titre : « & » / « et », « Part 3 » / « pt. 3 » (titres seulement, pas les noms d'artistes). */
const sameWords = t => t.replace(/&/g, ' et ').replace(/\b(?:part|pt)\b\.?(?=\s*\d)/gi, 'partie');
/** Titre comparable : on ne retire que les invités (« (feat. X) ») et les mentions d'édition sans effet sur le morceau
 *  (« - Remastered 2012 », « (Album Version) »…). Un remix ou une autre version garde sa mention : il ne doit pas
 *  être confondu avec l'original. */
const NEUTRAL =
  /\b(feat|ft|featuring|remaster(ed|isé|isée)?|album version|version album|radio edit|explicit|clean|mono|stereo|stéréo)(?![a-zà-ÿ])/i; // pas de \b final : « é » n'est pas une lettre pour \b, « (Remasterisé) » serait raté
const bare = t =>
  key(
    sameWords(String(t))
      .replace(/\s*[([]([^)\]]*)[)\]]/g, (m, inner) => (NEUTRAL.test(inner) ? '' : m))
      .replace(/\s+-\s+(.*)$/, (m, tail) => (NEUTRAL.test(tail) ? '' : m))
  );
/** les artistes d'un crédit (« A & B », « A, B », « A feat. B ») */
const credits = t =>
  String(t)
    .split(/\s*(?:&|,|\bfeat\.?|\bft\.?|\bx\b|\bet\b)\s*/i)
    .map(key)
    .filter(Boolean);

const safe = (u, hosts) => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && hosts.some(h => x.hostname === h || x.hostname.endsWith('.' + h)) ? x.href : null;
  } catch {
    return null;
  }
};

/** audioQuery d'un son ({ title, artist, album } facultatifs, du texte court) ou {} : relu comme toute donnée, jamais fait confiance. */
function override(s) {
  const q = s.audioQuery;
  const t = v => (typeof v === 'string' && v.trim() && v.length <= 120 ? v.trim() : undefined);
  return q && typeof q === 'object' ? { title: t(q.title), artist: t(q.artist), album: t(q.album) } : {};
}

/** Le son peut-il avoir un extrait officiel ? Les vrais artistes recensés, ou un son à qui l'on a donné un audioQuery. */
export const canPreview = id => !!(S[id] && (AL[S[id].al]?.reel || Object.values(override(S[id])).some(Boolean)));

/** « 4:27 » → 267 (secondes) ; 0 si inconnue (les titres sans durée dans MusicBrainz valent « 0:00 »). */
const secs = d => {
  const m = /^(\d+):(\d{2})$/.exec(String(d));
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
/** Écart de durée acceptable : 20 s ou 12 %. Une version live, un remix ou un enregistrement refait s'en écartent presque toujours. */
const closeEnough = (mine, ms) => !mine || !ms || Math.abs(mine - ms / 1000) <= Math.max(20, mine * 0.12);

/** iTunes, au format commun : { title, artist, album, ms, url, link }. */
async function itunes(term) {
  const q = new URLSearchParams({ term, entity: 'song', limit: '25', country: 'FR', media: 'music' });
  const r = await fetch(API + '?' + q, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return ((await r.json()).results || [])
    .filter(x => x.kind === 'song') // une chanson, pas un clip, un album ou un livre audio
    .map(x => ({
      title: x.trackName,
      artist: x.artistName,
      album: x.collectionName,
      ms: x.trackTimeMillis,
      url: x.previewUrl,
      link: x.trackViewUrl,
    }));
}
/** Deezer, au même format. */
const deezer = async q =>
  (await searchDeezer(q))
    .filter(x => x && typeof x === 'object')
    .map(x => ({
      title: x.title,
      artist: x.artist?.name,
      album: x.album?.title,
      ms: Number(x.duration) * 1000,
      url: x.preview,
      link: x.link,
    }));
/** guillemets retirés : ils délimitent les champs de la recherche Deezer */
const field = t => spoken(t).replace(/["«»“”]/g, ' ');

/** Première recherche qui donne un résultat accepté par `ok`, version de l'album `album` de préférence. */
async function first(searches, ok, album) {
  for (const search of searches) {
    const hits = (await search()).filter(ok);
    if (hits.length) return hits.find(x => bare(x.album) === album) || hits[0];
  }
  return null;
}

async function find(id) {
  const s = S[id],
    a = AL[s.al],
    o = override(s);
  // orthographe cherchée et vérifiée : celle d'audioQuery si elle existe, sinon celle de Verso (l'affichage ne change jamais)
  const wTitle = o.title || s.t,
    wArtist = o.artist || a.ar,
    wAlbum = o.album || a.t;
  const artist = key(wArtist),
    title = bare(wTitle),
    album = bare(wAlbum),
    len = secs(s.d);
  const ok = x => x.url && bare(x.title) === title && credits(x.artist).includes(artist) && closeEnough(len, x.ms);

  let failed = null;
  try {
    const hit = await first(
      [
        () => deezer(`artist:"${field(wArtist)}" track:"${field(wTitle)}"`),
        () => deezer(field(wArtist) + ' ' + field(wTitle)),
      ],
      ok,
      album
    );
    const url = hit && safe(hit.url, ['dzcdn.net']);
    if (url)
      return {
        url,
        link: safe(hit.link, ['deezer.com']),
        from: 'Deezer',
        until: (Number(/exp=(\d+)/.exec(url)?.[1]) || 0) * 1000, // adresse signée, valable un quart d'heure
      };
  } catch (e) {
    failed = e; // Deezer en panne ou bloqué : iTunes prend le relais
  }
  // 1) artiste + titre + album : écarte les compilations et aide quand le titre porte le nom de l'artiste ;
  // 2) artiste + titre seulement, si l'album est inconnu d'iTunes ou nommé autrement
  const hit = await first(
    [() => itunes(spoken(wArtist + ' ' + wTitle + ' ' + wAlbum)), () => itunes(spoken(wArtist + ' ' + wTitle))],
    ok,
    album
  );
  const url = hit && safe(hit.url, ['apple.com', 'mzstatic.com']);
  if (url) return { url, link: safe(hit.link, ['apple.com']), from: 'Apple Music', until: Infinity };
  if (failed) throw failed; // on n'a pas pu tout chercher : « réessaie », pas « indisponible »
  return null;
}

/**
 * Extrait officiel d'un son : { url, link, from } (link = page du titre chez `from`, à afficher), ou null s'il n'y en a pas.
 * Une adresse Deezer est oubliée une minute avant son expiration ; une erreur réseau n'est pas gardée : on pourra réessayer.
 */
export async function lookupPreview(id) {
  if (!canPreview(id)) return null;
  const old = cache.get(id);
  if (old && old.until > Date.now() + 60000) return old.res;
  const entry = { res: find(id), until: Infinity };
  cache.set(id, entry);
  try {
    const r = await entry.res;
    if (r) entry.until = r.until;
    return r;
  } catch (e) {
    forgetPreview(id);
    throw e;
  }
}
/** L'adresse gardée ne marche plus : la prochaine lecture refera la recherche. */
export const forgetPreview = id => cache.delete(id);
