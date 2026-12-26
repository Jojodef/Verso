/* Lecture et écriture des données d'un compte (profil, notes, avis, favoris, liste, écoutes, explications, XP, punchlines, edits) dans Supabase.
   Chaque fonction d'écriture renvoie null si tout va bien, sinon un message d'erreur. */
import { AL, P, S, artistLine } from '../data/index.js';
import { actuel, anciensDe } from '../data/fusions.js';
import { cleanEdit } from '../store/edits.js';
import { cleanAnn, cleanPl, isPropKey, propKey } from '../store/proposals.js';
import { dbError } from './db-error.js';
import { supabase } from './supabase.js';

const TYPE = { a: 'album', s: 'single' };
const PREFIX = { album: 'a:', single: 's:' };

/** Clé de note de l'app ('a:al2', 's:s6') → [item_type, item_id]. */
const split = k => [TYPE[k[0]], k.slice(2)];

/** L'album ou le son existe-t-il encore dans le catalogue ? (sinon on ignore la ligne, sans la supprimer du compte) */
const known = x => Object.hasOwn(x.item_type === 'album' ? AL : S, x.item_id);
const keyOf = x => PREFIX[x.item_type] + x.item_id;

/** Lignes du compte sous les identifiants d'aujourd'hui (disques fusionnés, data/fusions.js). Les anciennes passent devant :
 * si un titre a les deux, la ligne du nouvel identifiant l'emporte. */
const aJour = rows =>
  [true, false].flatMap(ancienne =>
    rows.filter(x => (actuel(x.item_id) !== x.item_id) === ancienne).map(x => ({ ...x, item_id: actuel(x.item_id) }))
  );

/** Marques d'un titre : champ de l'état de l'app → `kind` de la table saves. */
const SAVES = { f: 'fav', q: 'list', l: 'heard', n: 'rate' };

const PAGE = 1000; // Supabase renvoie 1000 lignes au plus par requête : au-delà, on lit page par page
async function readAll(query) {
  const rows = [];
  for (;;) {
    const { data, error } = await query().range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** Profil, notes et punchlines du compte, au format de l'état de l'app. Lance une erreur si la lecture échoue. */
export async function fetchAccount(uid) {
  const [p, ratings, l, saves, events, expl, ev, pv, rep, edits, el] = await Promise.all([
    supabase.from('profiles').select('username, xp').eq('id', uid).single(),
    readAll(() =>
      supabase
        .from('ratings')
        .select('item_type, item_id, score, review, reviewed_at, listened_on, created_at')
        .eq('user_id', uid)
        .order('created_at')
        .order('id')
    ),
    supabase
      .from('punchlines')
      .select('id, item_id, title, artist, tag, context, text, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false }),
    readAll(() =>
      supabase
        .from('saves')
        .select('kind, item_type, item_id')
        .eq('user_id', uid)
        .order('created_at')
        .order('kind')
        .order('item_type')
        .order('item_id')
    ),
    readAll(() =>
      supabase.from('xp_events').select('kind, ref').eq('user_id', uid).order('created_at').order('kind').order('ref')
    ),
    readAll(() =>
      supabase
        .from('explanations')
        .select('*') // et non la liste des colonnes : `proposal_id` manque tant que le schéma n'est pas relancé
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .order('id')
    ),
    fetchVotes(uid).catch(() => ({})), // idem ci-dessous : table absente (schéma pas encore relancé) : le compte s'ouvre quand même
    fetchPlVotes(uid).catch(() => ({})),
    readAll(() =>
      supabase.from('punchline_reports').select('punchline_id').eq('user_id', uid).order('punchline_id')
    ).catch(() => []),
    readAll(() => editRows().eq('user_id', uid)).catch(() => []), // table absente tant que le schéma n'est pas relancé
    fetchEditLikes(uid).catch(() => ({})),
  ]);
  const err = p.error || l.error;
  if (err) throw err;
  const r = aJour(ratings).filter(known),
    garde = aJour(saves).filter(known);
  const marks = kind => Object.fromEntries(garde.filter(x => x.kind === kind).map(x => [keyOf(x), true]));
  return {
    username: p.data.username,
    xp: p.data.xp,
    // l'ordre d'insertion donne « les plus récentes en dernier » (voir `bump` dans le reducer)
    r: Object.fromEntries(r.filter(x => x.score != null).map(x => [keyOf(x), Number(x.score)])),
    // avis écrit (at = sa date de publication) et date d'écoute d'un titre : { 's:s6': { text, date, at } }
    sr: Object.fromEntries(
      r
        .filter(x => x.review || x.listened_on)
        .map(x => [keyOf(x), { text: x.review || '', date: x.listened_on || '', at: x.reviewed_at || '' }])
    ),
    // date de chaque ligne : « Noté le … » et l'ordre de « Profil → Notes & avis »
    rd: Object.fromEntries(r.map(x => [keyOf(x), x.created_at])),
    f: marks(SAVES.f),
    q: marks(SAVES.q),
    l: marks(SAVES.l),
    n: marks(SAVES.n),
    ev,
    pv,
    el,
    ned: edits.map(x => toEdit(x, el)).filter(Boolean),
    rep: Object.fromEntries(rep.map(x => [x.punchline_id, true])),
    // explications de punchlines (une par punchline) et annotations de lignes
    my: Object.fromEntries(
      expl
        .filter(x => x.kind === 'reponse' && (x.proposal_id || Object.hasOwn(P, x.punchline_id)))
        .map(x => [x.proposal_id ? propKey(x.proposal_id) : x.punchline_id, { id: x.id, text: x.text }])
    ),
    an: expl
      .filter(x => x.kind !== 'reponse')
      .map(x => cleanAnn({ id: x.id, k: x.punchline_id, kind: x.kind, text: x.text, q: x.quote, d: x.created_at }))
      .filter(Boolean),
    xe: Object.fromEntries(events.map(x => [x.kind + ':' + actuel(x.ref), 1])), // pas d'XP une 2e fois après une fusion
    pl: l.data
      .map(x =>
        cleanPl({
          id: x.id,
          title: x.title,
          artist: x.artist,
          line: x.text,
          tag: x.tag,
          context: x.context,
          s: x.item_id,
          d: x.created_at,
        })
      )
      .filter(Boolean),
  };
}

/* edits : la clé étrangère est nommée, la table des « j'aime » relie elle aussi edits et profils */
const EDIT_COLS =
  'id, user_id, url, title, track_id, tags, ambiance, likes_count, created_at, profiles!edits_user_id_fkey(username)';
const editRows = () => supabase.from('edits').select(EDIT_COLS).order('created_at', { ascending: false }).order('id');

/** « J'aime » posés par l'utilisateur : { <id de l'edit>: true }. */
async function fetchEditLikes(uid) {
  const rows = await readAll(() => supabase.from('edit_likes').select('edit_id').eq('user_id', uid).order('edit_id'));
  return Object.fromEntries(rows.map(x => [x.edit_id, true]));
}

/** Ligne de la table → edit de l'app (null si elle ne passe pas la vérification). `own` : mes « j'aime », retirés du compte. */
const toEdit = (x, own) =>
  x.profiles &&
  cleanEdit({
    id: x.id,
    uid: x.user_id,
    u: x.profiles.username,
    s: x.track_id,
    url: x.url,
    title: x.title,
    t: x.tags,
    am: x.ambiance,
    l: x.likes_count - (own[x.id] ? 1 : 0),
    d: x.created_at,
  });

/** Les 200 edits les plus récents de tout le monde (visiteurs compris). Lance une erreur si la lecture échoue. */
export async function fetchEdits(uid) {
  const [rows, own] = await Promise.all([editRows().limit(200), uid ? fetchEditLikes(uid) : {}]);
  if (rows.error) throw rows.error;
  return rows.data.map(x => toEdit(x, own)).filter(Boolean);
}

/**
 * Publie un edit et attend la réponse de la base : null seulement si la ligne est créée et relue, sinon { aide, brut }
 * (voir db-error.js), que le formulaire montre tel quel.
 */
export async function insertEdit(uid, x) {
  const stop = new AbortController(),
    timer = setTimeout(() => stop.abort(), 15000);
  try {
    const { data, error, status } = await supabase
      .from('edits')
      .insert({
        id: x.id,
        user_id: uid,
        url: x.url,
        title: x.title,
        album_id: x.al,
        track_id: x.s,
        tags: x.t,
        ambiance: x.am,
      })
      .select('id')
      .abortSignal(stop.signal);
    if (error) return dbError(error, status);
    return data.length === 1 ? null : { aide: 'La base a répondu sans créer la ligne.', brut: 'HTTP ' + status };
  } catch (e) {
    return dbError({ message: String(e.message || e) });
  } finally {
    clearTimeout(timer);
  }
}

/** Supprime les edits que l'utilisateur vient de retirer (`gone` : { id: true }). */
export async function syncEditRemovals(uid, prevGone, gone) {
  const del = Object.keys(gone).filter(id => !prevGone[id]);
  if (!del.length) return null;
  try {
    const { error } = await supabase.from('edits').delete().eq('user_id', uid).in('id', del);
    return error ? error.message : null;
  } catch (e) {
    return String(e.message || e);
  }
}

/** Enregistre les « j'aime » d'edits ajoutés ou retirés entre deux états { id: true }. */
export async function syncEditLikes(uid, prev, next) {
  try {
    for (const id of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      if (!!prev[id] === !!next[id]) continue;
      const row = { user_id: uid, edit_id: id },
        t = supabase.from('edit_likes');
      const { error } = next[id] ? await t.insert(row) : await t.delete().match(row);
      if (error?.code === 'PGRST205')
        return 'la base doit être mise à jour (relance supabase-schema.sql) pour aimer un edit';
      if (error?.code === '23503') return 'cet edit a été supprimé';
      if (error && error.code !== '23505') return error.message; // 23505 : déjà aimé
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/**
 * Enregistre la différence entre deux états de notes { 'a:al2': 4.5 } (une note à 0 ou absente = pas de note) et d'avis
 * { 's:s6': { text, date } }. Une ligne de la table `ratings` porte la note, l'avis et la date d'un titre ; elle est supprimée
 * quand les trois sont vides.
 */
export async function syncRatings(uid, prevR, nextR, prevX, nextX) {
  const up = [],
    del = [];
  const same = (a, b) => (a?.text || '') === (b?.text || '') && (a?.date || '') === (b?.date || '');
  for (const k of new Set([
    ...Object.keys(prevR),
    ...Object.keys(nextR),
    ...Object.keys(prevX),
    ...Object.keys(nextX),
  ])) {
    const v = nextR[k] || 0,
      x = nextX[k];
    if ((prevR[k] || 0) === v && same(prevX[k], x)) continue; // rien n'a changé pour ce titre
    const [item_type, item_id] = split(k);
    if (!v && !x?.text && !x?.date) del.push([item_type, item_id]);
    else
      up.push({
        user_id: uid,
        item_type,
        item_id,
        score: v || null,
        review: x?.text || null,
        listened_on: x?.date || null,
      });
  }
  try {
    for (const { user_id, item_type, item_id, ...values } of up) {
      // pas d'upsert : il réécrit aussi user_id, item_type et item_id, que la base n'autorise pas à modifier (refus 42501)
      const id = { user_id, item_type, item_id };
      const update = () => supabase.from('ratings').update(values).match(id).select('id');
      let { data, error } = await update();
      if (!error && !data.length) {
        ({ error } = await supabase.from('ratings').insert({ ...id, ...values }));
        if (error?.code === '23505') ({ error } = await update()); // créée entre-temps par un autre onglet
      }
      if (error) return error.message;
    }
    // supprimé : toutes ses lignes ; réécrit : celles restées sous un ancien identifiant, sinon elles reviendraient
    const perimees = [
      ...del.map(([t, id]) => [t, [id, ...anciensDe(id)]]),
      ...up.map(x => [x.item_type, anciensDe(x.item_id)]),
    ];
    for (const [t, ids] of perimees) {
      if (!ids.length) continue;
      const { error } = await supabase
        .from('ratings')
        .delete()
        .eq('user_id', uid)
        .eq('item_type', t)
        .in('item_id', ids);
      if (error) return error.message;
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/** Enregistre les favoris (f), la liste (q), les écoutes (l) et « À noter » (n) ajoutés ou retirés entre deux états. */
export async function syncSaves(uid, prev, next) {
  const add = [],
    del = [];
  for (const [m, kind] of Object.entries(SAVES)) {
    if (prev[m] === next[m]) continue;
    for (const k of new Set([...Object.keys(prev[m]), ...Object.keys(next[m])])) {
      if (!!prev[m][k] === !!next[m][k]) continue;
      const [item_type, item_id] = split(k);
      (next[m][k] ? add : del).push({ user_id: uid, kind, item_type, item_id });
    }
  }
  const ajouter = rows =>
    supabase.from('saves').upsert(rows, { onConflict: 'user_id,kind,item_type,item_id', ignoreDuplicates: true });
  try {
    // « À noter » part à part : tant que le schéma n'est pas relancé, la base le refuse, et le reste doit passer
    const autres = add.filter(x => x.kind !== SAVES.n),
      aNoter = add.filter(x => x.kind === SAVES.n);
    if (autres.length) {
      const { error } = await ajouter(autres);
      if (error) return error.message;
    }
    if (aNoter.length) {
      const { error } = await ajouter(aNoter);
      if (error)
        return error.code === '23514'
          ? '« À noter » demande de relancer supabase-schema.sql dans Supabase.'
          : error.message;
    }
    for (const { item_id, ...x } of del) {
      // avec la ligne d'un ancien identifiant, sinon le favori reviendrait
      const { error } = await supabase
        .from('saves')
        .delete()
        .match(x)
        .in('item_id', [item_id, ...anciensDe(item_id)]);
      if (error) return error.message;
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/** Votes de l'utilisateur : { 'cat:a1': true, <id d'explication>: true }. */
async function fetchVotes(uid) {
  const rows = await readAll(() =>
    supabase.from('explanation_votes').select('explanation_id, catalog_id').eq('user_id', uid).order('id')
  );
  return Object.fromEntries(rows.map(x => [x.explanation_id || 'cat:' + x.catalog_id, true]));
}

/** Votes de l'utilisateur pour des punchlines proposées : { <id>: true }. */
async function fetchPlVotes(uid) {
  const rows = await readAll(() =>
    supabase.from('punchline_votes').select('punchline_id').eq('user_id', uid).order('punchline_id')
  );
  return Object.fromEntries(rows.map(x => [x.punchline_id, true]));
}

/**
 * Explications publiques et compteurs de votes (visiteurs compris) : { co: { d2: [{ id, uid, u, text, v }] },
 * cv: { a1: votes de l'explication du catalogue }, pc: punchlines proposées pour un son du catalogue, ux: { pseudo: xp } }, la plus ancienne d'abord. Les votes de `uid`
 * sont retirés des compteurs : l'app ajoute elle-même le vote en cours (st.ev, st.pv). Lance une erreur si la lecture échoue.
 */
export async function fetchCommunity(uid) {
  const [rows, cat, own, prop, ownPl] = await Promise.all([
    readAll(() =>
      supabase
        .from('explanations')
        // la clé étrangère est nommée : la table des votes relie aussi explications et profils
        .select('*, profiles!explanations_user_id_fkey(username, xp)')
        .eq('kind', 'reponse')
        .order('created_at')
        .order('id')
    ),
    readAll(() => supabase.from('catalog_punchlines').select('id, votes_count').gt('votes_count', 0).order('id')),
    uid ? fetchVotes(uid) : {},
    // la base ne renvoie pas celles qui ont été signalées 3 fois
    readAll(() =>
      supabase
        .from('punchlines')
        .select('*, profiles!punchlines_user_id_fkey(username)') // `*` : `reports_count` manque tant que le schéma n'est pas relancé
        .not('item_id', 'is', null)
        .order('created_at')
        .order('id')
    ),
    uid ? fetchPlVotes(uid).catch(() => ({})) : {},
  ]);
  const others = (n, id) => Math.max(0, n - (own[id] ? 1 : 0));
  const co = {},
    ux = {};
  for (const x of rows) {
    if (!x.profiles || !(x.proposal_id || Object.hasOwn(P, x.punchline_id))) continue;
    (co[x.proposal_id ? propKey(x.proposal_id) : x.punchline_id] ||= []).push({
      id: x.id,
      uid: x.user_id,
      u: x.profiles.username,
      text: x.text,
      v: others(x.votes_count, x.id),
      d: x.created_at,
    });
    ux[x.profiles.username] = x.profiles.xp;
  }
  const pc = prop
    .map(x => ({ ...x, item_id: actuel(x.item_id) }))
    .filter(x => x.profiles && Object.hasOwn(S, x.item_id))
    .map(x => {
      // texte écrit par un autre : mêmes contrôles qu'à la relecture du stockage ; titre et artiste viennent du catalogue
      const { t } = S[x.item_id];
      const p = cleanPl({
        id: x.id,
        title: t,
        artist: artistLine(x.item_id),
        line: x.text,
        tag: x.tag,
        s: x.item_id,
        d: x.created_at,
      });
      // hid : masquée après 3 signalements (la base ne la montre plus qu'à son auteur)
      return (
        p && {
          ...p,
          uid: x.user_id,
          u: x.profiles.username,
          v: Math.max(0, x.likes_count - (ownPl[x.id] ? 1 : 0)),
          hid: x.reports_count >= 3,
        }
      );
    })
    .filter(Boolean);
  return { co, pc, cv: Object.fromEntries(cat.map(x => [x.id, others(x.votes_count, 'cat:' + x.id)])), ux };
}

/** Enregistre les votes ajoutés ou retirés entre deux états { id: true }. */
export async function syncVotes(uid, prev, next) {
  const row = id => ({
    user_id: uid,
    ...(id.startsWith('cat:') ? { catalog_id: id.slice(4) } : { explanation_id: id }),
  });
  try {
    for (const id of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      if (!!prev[id] === !!next[id]) continue;
      const t = supabase.from('explanation_votes');
      const { error } = next[id] ? await t.insert(row(id)) : await t.delete().match(row(id));
      if (error && error.code !== '23505') return error.message; // 23505 : déjà voté, c'est bien ce qu'on voulait
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/** Enregistre les votes pour des punchlines proposées ajoutés ou retirés entre deux états { id: true }. */
export async function syncPunchlineVotes(uid, prev, next) {
  try {
    for (const id of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      if (!!prev[id] === !!next[id]) continue;
      const row = { user_id: uid, punchline_id: id },
        t = supabase.from('punchline_votes');
      const { error } = next[id] ? await t.insert(row) : await t.delete().match(row);
      if (error?.code === 'PGRST205') return 'la base doit être mise à jour (relance supabase-schema.sql) pour voter';
      if (['42501', '23503'].includes(error?.code)) return 'cette punchline n’est plus visible';
      if (error && error.code !== '23505') return error.message; // 23505 : déjà voté
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/** Enregistre les signalements de punchlines ajoutés entre deux états { id: true } (on ne les retire pas). */
export async function syncReports(uid, prev, next) {
  try {
    for (const id of Object.keys(next)) {
      if (prev[id]) continue;
      const { error } = await supabase.from('punchline_reports').insert({ user_id: uid, punchline_id: id });
      if (error?.code === 'PGRST205')
        return 'la base doit être mise à jour (relance supabase-schema.sql) pour signaler';
      if (error && error.code !== '23505') return error.message; // 23505 : déjà signalée
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/** Enregistre les explications { d2: { id, text } } ajoutées, modifiées ou supprimées entre deux états. */
export async function syncExplanations(uid, prev, next) {
  const table = () => supabase.from('explanations');
  try {
    for (const k of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      const a = prev[k],
        b = next[k];
      if (a === b) continue;
      if (a && b && a.id === b.id) {
        // `select` : une ligne absente ou protégée ne renvoie pas d'erreur, seulement zéro ligne
        const { data, error } = await table().update({ text: b.text }).eq('id', b.id).eq('user_id', uid).select('id');
        if (error) return error.message;
        if (!data.length) return 'cette explication n’existe plus';
        continue;
      }
      if (a) {
        const { error } = await table().delete().eq('id', a.id).eq('user_id', uid);
        if (error) return error.message;
      }
      if (b) {
        const { error } = await table().insert({
          id: b.id,
          user_id: uid,
          ...(isPropKey(k) ? { proposal_id: k.slice(2) } : { punchline_id: k }),
          kind: 'reponse',
          text: b.text,
          quote: '',
        });
        if (error?.code === 'PGRST204')
          return 'la base doit être mise à jour (relance supabase-schema.sql) pour garder l’explication';
        if (error) return error.code === '23505' ? 'tu as déjà expliqué cette punchline' : error.message;
      }
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/** Enregistre les annotations de lignes ajoutées ou supprimées entre deux listes. */
export async function syncAnnotations(uid, prev, next) {
  const had = new Set(prev.map(x => x.id)),
    has = new Set(next.map(x => x.id));
  const add = next
    .filter(x => !had.has(x.id))
    .map(x => ({ id: x.id, user_id: uid, punchline_id: x.k, kind: x.kind, text: x.text, quote: x.q }));
  const del = prev.filter(x => !has.has(x.id)).map(x => x.id);
  try {
    if (add.length) {
      const { error } = await supabase.from('explanations').insert(add);
      if (error) return error.message;
    }
    if (del.length) {
      const { error } = await supabase.from('explanations').delete().eq('user_id', uid).in('id', del);
      if (error) return error.message;
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}

/**
 * Déclare au serveur les actions qui rapportent de l'XP ({ 'txt:a1': 1 … }) apparues entre deux états. Le navigateur
 * n'envoie jamais de montant : le barème, les doublons et les limites sont gérés par award_xp (supabase-schema.sql).
 * Renvoie { xp } (le total du compte) ou { err }.
 */
export async function syncXp(prev, next) {
  let xp = null;
  try {
    for (const x of Object.keys(next).filter(k => !prev[k])) {
      const i = x.indexOf(':');
      const { data, error } = await supabase.rpc('award_xp', { p_kind: x.slice(0, i), p_ref: x.slice(i + 1) });
      if (error) return { err: error.message };
      xp = data;
    }
  } catch (e) {
    return { err: String(e.message || e) };
  }
  return { xp };
}

/** Enregistre les punchlines ajoutées ou supprimées entre deux listes de propositions. */
export async function syncPunchlines(uid, prev, next) {
  const had = new Set(prev.map(x => x.id)),
    has = new Set(next.map(x => x.id));
  const add = next
    .filter(x => !had.has(x.id))
    .map(x => ({
      id: x.id,
      user_id: uid,
      item_id: x.s,
      title: x.title,
      artist: x.artist,
      tag: x.tag,
      context: x.context.trim(),
      text: x.line,
    }));
  const del = prev.filter(x => !has.has(x.id)).map(x => x.id);
  try {
    if (add.length) {
      const { error } = await supabase.from('punchlines').insert(add);
      if (error) return error.message;
    }
    if (del.length) {
      const { error } = await supabase.from('punchlines').delete().eq('user_id', uid).in('id', del);
      if (error) return error.message;
    }
  } catch (e) {
    return String(e.message || e);
  }
  return null;
}
