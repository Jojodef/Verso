/* Extraits officiels de 30 s : Deezer d'abord (lib/deezer.js), puis l'API publique iTunes Search en secours (aucun fichier
   audio hébergé par Verso). On ne cherche que pour les albums recensés (`reel`).
   Le plus souvent l'identifiant Deezer du titre est connu (data/extraits.js) : on ne demande que l'adresse du moment. Sinon on
   cherche, avec les mêmes règles pour les deux sources : titre ET artiste identiques (casse, accents et ponctuation ignorés) et, quand les deux
   durées sont connues, durée proche : sinon rien (« Extrait indisponible »). On préfère la version de l'album du catalogue à
   celle d'une compilation. Les adresses renvoyées sont revérifiées (https, domaines Deezer ou Apple) avant d'aller dans une
   balise <audio>. */
import { ALIAS_DEEZER } from '../data/alias-deezer.js';
import { EXTRAITS } from '../data/extraits.js';
import { AL, S, artistIdsOf, artistNamesOf, isSolo } from '../data/index.js';
import { searchDeezer, trackDeezer } from './deezer.js';
import { bare, closeEnough, credited, secs, spoken } from './match.js';

const API = 'https://itunes.apple.com/search';
const cache = new Map(); // id du son → { res: Promise<{ url, link, from, until } | null>, until }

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
      artistId: x.artist?.id,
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

/** Identifiant Deezer d'un son : relevé et vérifié (data/extraits.js), ou contenu dans l'id des sons venus de Deezer. */
const deezerId = id => EXTRAITS[id] || Number(/^d\d+-(\d+)$/.exec(id)?.[1]) || 0;

/** Titre Deezer brut → extrait. L'adresse est signée et valable un quart d'heure : jamais écrite dans les données. */
function fromDeezer(x) {
  const url = safe(x?.preview, ['dzcdn.net']);
  return url
    ? {
        url,
        link: safe(x.link, ['deezer.com']),
        from: 'Deezer',
        until: (Number(/exp=(\d+)/.exec(url)?.[1]) || 0) * 1000,
      }
    : null;
}

async function find(id) {
  const s = S[id],
    a = AL[s.al],
    o = override(s);
  // orthographe cherchée et vérifiée : celle d'audioQuery si elle existe, sinon celle de Verso (l'affichage ne change jamais)
  const wTitle = o.title || s.t,
    // projet commun : la source peut donner l'un ou l'autre en principal (les invités d'un son, eux, ne comptent pas) ;
    // son solo, seulement son auteur
    who = isSolo(id) ? id : s.al,
    names = o.artist ? [o.artist] : artistNamesOf(who),
    wArtist = names[0],
    wAlbum = o.album || a.t;
  const title = bare(wTitle),
    album = bare(wAlbum),
    len = secs(s.d);
  // autre compte Deezer du même artiste (data/alias-deezer.js) : reconnu à son numéro, jamais au nom seul
  const alias = len ? artistIdsOf(who).flatMap(x => ALIAS_DEEZER[x] || []) : [];
  const ok = x =>
    x.url &&
    bare(x.title) === title &&
    (names.some(n => credited(x.artist, n)) || alias.some(a => x.artistId === a.id)) &&
    closeEnough(len, x.ms);

  let failed = null;
  // 1) identifiant Deezer déjà vérifié : on demande seulement une adresse fraîche. S'il ne donne plus rien, on cherche.
  const known = deezerId(id);
  if (known) {
    try {
      const r = fromDeezer(await trackDeezer(known));
      if (r) return r;
    } catch {
      /* titre retiré ou Deezer en panne : la recherche ci-dessous le dira */
    }
  }
  try {
    const hit = await first(
      [
        ...names.flatMap(n => [
          () => deezer(`artist:"${field(n)}" track:"${field(wTitle)}"`),
          () => deezer(field(n) + ' ' + field(wTitle)),
        ]),
        // la recherche par champ « artist » ne trouve rien sous un alias : la recherche simple seulement
        ...alias.map(a => () => deezer(field(a.nom) + ' ' + field(wTitle))),
      ],
      ok,
      album
    );
    const r = hit && fromDeezer({ preview: hit.url, link: hit.link });
    if (r) return r;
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
