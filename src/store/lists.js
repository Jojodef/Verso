/* Listes personnelles et notifications : la part pure (sans réseau ni React). Tout vient de la base, donc parfois d'autres
   personnes : chaque ligne est revérifiée ici avant d'être montrée. Réseau : lib/social.js. */
import { cleanKey } from './studio.js';
import { toMember, toReview } from './social.js';

/** Les limites de la table `lists` (supabase-schema.sql) ; `listes` : par personne. */
export const LIMITES = { titre: 60, description: 280, titres: 100, listes: 50 };

/** Les éléments d'une liste : clés connues du catalogue, sans doublon, dans leur ordre. */
export const cleanItems = v => [...new Set((Array.isArray(v) ? v : []).map(cleanKey).filter(Boolean))];

/** Texte visible : au moins un caractère qui n'est ni un espace ni de largeur nulle (la même règle que la base). */
const visible = t => t.replace(/[\s\u00AD\u200B-\u200F\u2060\uFEFF]/g, '') !== '';

/** Ligne `lists` → { id, uid, u, title, description, items, at }, ou null. */
export function toList(x) {
  const title = String(x?.title || '').trim();
  if (!x?.id || !visible(title)) return null;
  return {
    id: x.id,
    uid: x.user_id,
    u: toMember(x.profiles && { id: x.user_id, ...x.profiles })?.u || '',
    title: title.slice(0, LIMITES.titre),
    description: String(x.description || '')
      .trim()
      .slice(0, LIMITES.description),
    items: cleanItems(x.items),
    at: x.updated_at || x.created_at,
  };
}

/** Le brouillon prêt à partir : { values } ou { error }. */
export function checkList({ title, description, items }) {
  const t = String(title || '').trim(),
    d = String(description || '').trim(),
    l = cleanItems(items);
  if (!visible(t)) return { error: 'Donne un titre à ta liste.' };
  if (t.length > LIMITES.titre) return { error: `Le titre tient en ${LIMITES.titre} caractères.` };
  if (d.length > LIMITES.description) return { error: `La description tient en ${LIMITES.description} caractères.` };
  if (l.length > LIMITES.titres) return { error: `${LIMITES.titres} titres au plus par liste.` };
  return { values: { title: t, description: d, items: l } };
}

/** Le brouillon a-t-il changé depuis son ouverture ? */
export const listChanged = d =>
  !!d && (d.title !== d.from.title || d.description !== d.from.description || d.items.join() !== d.from.items.join());

/** Une nouvelle fenêtre de liste : `list` pour modifier, rien pour créer. */
export function draftOf(list) {
  const from = { title: list?.title || '', description: list?.description || '', items: list?.items || [] };
  return { id: list?.id || null, ...from, from };
}

/** Déplace l'élément `i` de `pas` places (sans sortir de la liste). */
export function move(items, i, pas) {
  const j = Math.min(items.length - 1, Math.max(0, i + pas));
  if (j === i || i < 0 || i >= items.length) return items;
  const out = [...items];
  out.splice(j, 0, ...out.splice(i, 1));
  return out;
}

/**
 * Ligne `notifications` → { id, kind: 'ami' | 'com' | 'feu', who, at, neuve, review?, texte?, demande? }, ou null si ce
 * qu'elle annonce n'est plus lisible. `me` : mon profil { id, username, xp } (la note commentée est la mienne).
 */
export function toNotif(x, me) {
  const who = toMember(x?.actor && { id: x.actor_id, ...x.actor });
  if (!who || !x.id) return null;
  const base = { id: x.id, kind: x.kind, who, at: x.created_at, neuve: !x.read_at };
  if (x.kind === 'ami') return x.friendship_id ? { ...base, demande: x.friendship_id } : null;
  if (x.kind !== 'com' && x.kind !== 'feu') return null;
  const review = x.ratings && toReview({ ...x.ratings, user_id: me.id, profiles: me });
  if (!review) return null;
  if (x.kind === 'feu') return { ...base, review };
  const texte = String(x.rating_comments?.text || '').trim();
  return texte ? { ...base, review, texte } : null;
}

/** « 3 », « 9+ » : le chiffre de la pastille. */
export const badge = n => (n > 9 ? '9+' : String(n));
