/* Volet social dans Supabase : amis, blocage, avis des membres, commentaires, « feu », signalements, studio partagé, fil.
   Les droits sont dans supabase-schema.sql (« VOLET SOCIAL »). Chaque lecture lance une erreur si elle échoue ; chaque
   écriture attend la réponse et lance une erreur dont `message` se montre tel quel. */
import { anciensDe } from '../data/fusions.js';
import { toList, toNotif } from '../store/lists.js';
import { likePattern, sansDoublon, toMember, toRelation, toReview } from '../store/social.js';
import { cleanKey, cleanStudio } from '../store/studio.js';
import { supabase } from './supabase.js';

/** La base n'a pas encore reçu la dernière version de supabase-schema.sql (table, colonne ou lien absent). */
export const isOld = e => ['PGRST205', 'PGRST204', 'PGRST200', '42P01', '42703'].includes(e?.code);

async function run(query, messages = {}) {
  const { data, error } = await query;
  if (!error) return data;
  const text =
    messages[error.code] ||
    (isOld(error)
      ? 'La base doit être mise à jour : relance supabase-schema.sql dans Supabase.'
      : error.code === 'P0001'
        ? error.message // écrit par supabase-schema.sql, déjà en français
        : error.code === '42501'
          ? 'Action impossible.' // neutre exprès : on ne dit pas à quelqu'un qu'il est bloqué
          : !error.code
            ? 'La base n’a pas répondu : vérifie ta connexion, puis réessaie.'
            : 'La base a refusé la demande. Réessaie dans un instant.');
  throw Object.assign(new Error(text), { code: error.code });
}

/* ── amis ── */

/** Mes relations, mes blocages et ce que j'ai signalé (identifiants d'avis et de commentaires) : { rel, bl, sig }. */
export async function fetchRelations(uid) {
  const [rel, bl, sig] = await Promise.all([
    run(
      supabase
        .from('friendships')
        .select(
          'id, asker, target, status, created_at, a:profiles!friendships_asker_fkey(id, username, xp), t:profiles!friendships_target_fkey(id, username, xp)'
        )
        .order('created_at', { ascending: false })
        .limit(1000)
    ),
    run(supabase.from('blocks').select('p:profiles!blocks_blocked_fkey(id, username, xp)').limit(1000)),
    run(
      supabase
        .from('social_reports')
        .select('rating_id, comment_id')
        .order('created_at', { ascending: false })
        .limit(1000)
    ),
  ]);
  return {
    rel: rel.map(x => toRelation(x, uid)).filter(Boolean),
    bl: bl.map(x => toMember(x.p)).filter(Boolean),
    sig: sig.map(x => x.rating_id || x.comment_id),
  };
}

/** Membres dont le pseudo contient `q` (12 au plus, ceux qui commencent pareil d'abord). */
export async function searchMembers(q, uid) {
  const p = likePattern(q);
  if (!p) return [];
  const start = p.slice(1, -1).replaceAll('\\', ''),
    from = () => supabase.from('profiles').select('id, username, xp').neq('id', uid);
  // le pseudo exact à part : il pourrait manquer aux 40 premiers
  const [exact, rows] = await Promise.all([
    run(from().eq('username', start)),
    run(from().ilike('username', p).neq('username', start).order('username').limit(40)),
  ]);
  return [...exact, ...rows]
    .map(toMember)
    .filter(Boolean)
    .sort((a, b) => b.u.startsWith(start) - a.u.startsWith(start) || a.u.length - b.u.length)
    .slice(0, 12);
}

export const askFriend = (uid, target) =>
  run(supabase.from('friendships').insert({ asker: uid, target }), {
    23505: 'Une demande existe déjà entre vous : regarde tes demandes.',
  });
export async function acceptFriend(id) {
  const rows = await run(supabase.from('friendships').update({ status: 'accepted' }).eq('id', id).select('id'));
  if (!rows.length) throw new Error('Cette demande n’existe plus.');
}
/** Refuser, annuler une demande ou retirer un ami : la ligne disparaît. */
export const endFriend = id => run(supabase.from('friendships').delete().eq('id', id));
export const block = (uid, id) =>
  run(supabase.from('blocks').insert({ blocker: uid, blocked: id }), { 23505: 'Déjà bloqué.' });
export const unblock = (uid, id) => run(supabase.from('blocks').delete().match({ blocker: uid, blocked: id }));

/** Change le pseudo du compte. */
export async function rename(uid, username) {
  const rows = await run(supabase.from('profiles').update({ username }).eq('id', uid).select('username'), {
    23505: 'Ce pseudo est déjà pris.',
    23514: 'Entre 3 et 20 caractères : lettres sans accent, chiffres ou _.',
  });
  if (!rows.length) throw new Error('Ton compte n’est plus ouvert : recharge la page.');
}

/* ── avis des membres ── */

const RATING =
  'id, item_type, item_id, score, review, reviewed_at, listened_on, created_at, likes_count, comments_count';
/** Mes « feu » parmi ces avis : { <id>: true }. */
async function ownFires(uid, ids) {
  if (!uid || !ids.length) return {};
  const rows = await run(supabase.from('rating_likes').select('rating_id').eq('user_id', uid).in('rating_id', ids));
  return Object.fromEntries(rows.map(x => [x.rating_id, true]));
}

/** Notes et avis de tous sur un album ou un son (`k` = 'a:…' ou 's:…') : { reviews: avis écrits, notes: [notes sur 5],
 *  seulement si `all` }. */
export async function fetchReviews(k, uid, all) {
  const type = k[0] === 'a' ? 'album' : 'single',
    ids = [k.slice(2), ...anciensDe(k.slice(2))]; // un disque fusionné garde ses anciens avis
  const [rows, notes] = await Promise.all([
    run(
      supabase
        .from('ratings')
        .select(`${RATING}, user_id, profiles!ratings_user_id_fkey(username, xp)`)
        .eq('item_type', type)
        .in('item_id', ids)
        .not('review', 'is', null)
        .order('reviewed_at', { ascending: false })
        .limit(50)
    ),
    all &&
      run(
        supabase
          .from('ratings')
          .select('user_id, item_type, item_id, score')
          .eq('item_type', type)
          .in('item_id', ids)
          .not('score', 'is', null)
          .limit(1000)
      ),
  ]);
  const own = await ownFires(
    uid,
    rows.map(x => x.id)
  );
  return {
    reviews: sansDoublon(rows)
      .map(x => toReview(x, own))
      .filter(Boolean),
    notes: sansDoublon(notes || []).map(x => ({ uid: x.user_id, v: Number(x.score) })),
  };
}

/** Un membre par son pseudo : { who, reviews (notes et avis, les plus récents d'abord), studio } ; null s'il n'existe pas.
 *  `studio` reste null si on n'est pas amis : la base ne le rend pas. */
export async function fetchMember(pseudo, uid) {
  const [p] = await run(supabase.from('profiles').select('id, username, xp').eq('username', pseudo).limit(1));
  const who = toMember(p);
  if (!who) return null;
  const [rows, studio] = await Promise.all([
    run(
      supabase
        .from('ratings')
        .select(RATING)
        .eq('user_id', who.id)
        .order('created_at', { ascending: false })
        .limit(1000)
    ),
    uid ? fetchStudio(who.id) : null,
  ]);
  const own = await ownFires(
    uid,
    rows
      .filter(x => x.review)
      .slice(0, 100) // une adresse trop longue serait refusée
      .map(x => x.id)
  );
  return {
    who,
    studio,
    reviews: sansDoublon(rows)
      .map(x => toReview({ ...x, user_id: who.id, profiles: p }, own))
      .filter(Boolean),
  };
}

export const setFire = (uid, id, on) =>
  on
    ? run(supabase.from('rating_likes').insert({ user_id: uid, rating_id: id })).catch(e => {
        if (e.code !== '23505') throw e; // déjà donné, depuis un autre appareil
      })
    : run(supabase.from('rating_likes').delete().match({ user_id: uid, rating_id: id }));

const COMMENT = 'id, user_id, text, created_at, profiles!rating_comments_user_id_fkey(username, xp)';
const toComment = x => {
  const who = toMember({ id: x.user_id, ...x.profiles });
  return who && { id: x.id, who, text: x.text, at: x.created_at };
};
/** Commentaires sous un avis, du plus ancien au plus récent (les 100 derniers). */
export async function fetchComments(id) {
  const rows = await run(
    supabase
      .from('rating_comments')
      .select(COMMENT)
      .eq('rating_id', id)
      .order('created_at', { ascending: false })
      .limit(100)
  );
  return rows.reverse().map(toComment).filter(Boolean);
}
export async function addComment(uid, id, text) {
  const rows = await run(
    supabase.from('rating_comments').insert({ user_id: uid, rating_id: id, text }).select(COMMENT),
    { 23503: 'Cet avis a été supprimé.' }
  );
  return toComment(rows[0]);
}
export async function removeComment(id) {
  const rows = await run(supabase.from('rating_comments').delete().eq('id', id).select('id'));
  if (!rows.length) throw new Error('Ce commentaire est déjà supprimé.');
}
/** `what` : { rating_id } ou { comment_id }. */
export const report = (uid, what) =>
  run(supabase.from('social_reports').insert({ user_id: uid, ...what }), { 23505: 'Tu l’as déjà signalé.' });

/** Les titres que ces membres (mes amis) ont notés `min` et plus : [{ k: 'a:…' | 's:…', v, uid }], les 300 plus
 *  récents. Les notes sont publiques. */
export async function fetchFriendsTop(ids, min) {
  const rows = await run(
    supabase
      .from('ratings')
      .select('user_id, item_type, item_id, score')
      .in('user_id', ids.slice(0, 100)) // une adresse trop longue serait refusée
      .gte('score', min)
      .order('created_at', { ascending: false })
      .limit(300)
  );
  return sansDoublon(rows)
    .map(x => ({
      k: cleanKey((x.item_type === 'album' ? 'a:' : 's:') + x.item_id),
      v: Number(x.score),
      uid: x.user_id,
    }))
    .filter(x => x.k);
}

/* ── studio partagé et fil ── */

/** Le studio d'un membre (le mien, ou celui d'un ami) : { theme, slots }, ou null. */
export async function fetchStudio(id) {
  const [x] = await run(supabase.from('studios').select('theme, slots').eq('user_id', id));
  return x ? cleanStudio(x) : null;
}
/** Enregistre mon studio ; `share` faux : mes amis n'en voient plus les disques. Rend null ou un message (file d'écriture). */
export async function saveStudioOnline(uid, studio, share) {
  const values = { theme: studio.theme, slots: share ? studio.slots : null };
  try {
    // pas d'upsert : il réécrirait user_id, que la base n'autorise pas à modifier
    const rows = await run(supabase.from('studios').update(values).eq('user_id', uid).select('user_id'));
    // un refus s'enregistre aussi : sinon il serait oublié à la visite suivante
    if (!rows.length) await run(supabase.from('studios').insert({ user_id: uid, ...values }));
    return null;
  } catch (e) {
    return e.message;
  }
}

export const FEED_PAGE = 40;
/** L'activité de mes amis : { rows, own } pour toFeed, et `next` : date à passer dans `before` pour la suite, ou null. La
 *  suite reprend à cette date comprise (des disques posés ensemble ont la même) : écarte les lignes déjà lues. */
export async function fetchFeed(uid, before, n = FEED_PAGE) {
  let q = supabase
    .from('activities')
    .select(
      `id, user_id, kind, item, tier, created_at, profiles!activities_user_id_fkey(username, xp), ratings!activities_rating_id_fkey(${RATING})`
    )
    .neq('user_id', uid)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(n);
  if (before) q = q.lte('created_at', before);
  const rows = await run(q);
  const own = await ownFires(uid, rows.map(x => x.ratings?.id).filter(Boolean));
  return { rows, own, next: rows.length === n ? rows.at(-1).created_at : null };
}

/* ── listes personnelles ── */

const LIST =
  'id, user_id, title, description, items, created_at, updated_at, profiles!lists_user_id_fkey(username, xp)';
/** Les listes d'un membre (les miennes, ou celles d'un ami), la dernière modifiée d'abord. La base ne rend rien aux autres. */
export async function fetchLists(uid) {
  const rows = await run(
    supabase.from('lists').select(LIST).eq('user_id', uid).order('updated_at', { ascending: false }).limit(50)
  );
  return rows.map(toList).filter(Boolean);
}
/** Une liste par son identifiant ; null si elle n'existe pas ou ne m'est pas ouverte. */
export async function fetchList(id) {
  const [x] = await run(supabase.from('lists').select(LIST).eq('id', id).limit(1));
  return toList(x);
}
/** Crée (`id` nul) ou modifie une liste ; rend son identifiant. */
export async function saveList(uid, id, values) {
  const q = id
    ? supabase.from('lists').update(values).eq('id', id)
    : supabase.from('lists').insert({ user_id: uid, ...values });
  const rows = await run(q.select('id'));
  if (!rows.length) throw new Error('Cette liste n’existe plus.');
  return rows[0].id;
}
export async function removeList(id) {
  const rows = await run(supabase.from('lists').delete().eq('id', id).select('id'));
  if (!rows.length) throw new Error('Cette liste est déjà supprimée.');
}

/* ── notifications ── */

const NOTIF = `id, actor_id, kind, friendship_id, created_at, read_at, actor:profiles!notifications_actor_id_fkey(username, xp), ratings!notifications_rating_id_fkey(${RATING}), rating_comments!notifications_comment_id_fkey(text)`;
/** Combien de notifications pas encore lues. */
export async function countUnread(uid) {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', uid)
    .is('read_at', null);
  if (error) throw error;
  return count || 0;
}
/** Mes 50 dernières notifications. `me` : { id, username, xp }. */
export async function fetchNotifs(me) {
  const rows = await run(
    supabase.from('notifications').select(NOTIF).eq('user_id', me.id).order('id', { ascending: false }).limit(50)
  );
  return rows.map(x => toNotif(x, me)).filter(Boolean);
}
/** Marque comme lues les notifications jusqu'à `dernier` (celles qu'on vient de voir, pas les suivantes). */
export const markRead = (uid, dernier) =>
  run(
    supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', uid)
      .is('read_at', null)
      .lte('id', dernier)
  );
