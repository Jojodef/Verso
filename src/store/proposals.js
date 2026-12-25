/* Propositions de l'utilisateur (annotations de paroles, nouvelles punchlines) : règles de saisie et stockage localStorage.
   Pour l'instant tout reste dans le navigateur ; plus tard, ces objets partiront vers un serveur tel quels. */
import { P, S, artistLine, artistNamesOf } from '../data/index.js';
import { actuel } from '../data/fusions.js';
import { nz } from '../lib/format.js';

export const PROP_KEY = 'verso-propositions';
const VERSION = 1;
const MAX_ITEMS = 200;

/** Types d'annotation : [valeur, libellé, aide sous le champ] */
export const ANN_KINDS = [
  ['explication', 'Explication', 'Que veut dire la ligne ? Le sens, le double sens, le contexte.'],
  ['analyse', 'Analyse', 'Comment elle est construite : rimes, figures de style, ton.'],
];
export const kindLabel = k => (ANN_KINDS.find(x => x[0] === k) || ANN_KINDS[0])[1];
/** Thèmes proposés pour une nouvelle punchline (on peut aussi en écrire un). */
export const TAGS = ['Egotrip', 'Mélancolie', 'Société', 'Amour', 'Rue', 'Réussite', 'Humour', 'Ville'];

/** Longueurs maximales (caractères). `why` : explication d'une punchline ; `context` : anciennes propositions seulement. Les minimums sont dans les fonctions de validation. */
export const MAX = { text: 600, quote: 160, title: 80, artist: 60, line: 140, tag: 24, context: 280, why: 400 };
const MIN_TEXT = 12;

/** Une seule espace entre les mots, pas de saut de ligne : pour les champs d'une ligne. */
export const oneLine = t => String(t).replace(/\s+/g, ' ').trim();
/** Génère un identifiant local (suffisant pour le stockage navigateur). */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Clé de comparaison de deux phrases : lettres et chiffres seulement, sans casse, accents ni ponctuation. */
export const same = t => nz(String(t)).replace(/[^a-z0-9]+/g, '');

/** Au plus 3 punchlines proposées par son (comme les 3 du catalogue : droits d'auteur, pas de couplets). */
export const PER_SONG = 3;

/** Votes ▲ de personnes différentes à partir desquels une punchline proposée est « Validée ». */
export const VALID_AT = 3;

/** Son du catalogue qui porte ce titre et cet artiste (casse, accents et ponctuation ignorés), ou null. */
export function matchSong(title, artist) {
  const t = same(title),
    a = same(artist);
  if (!t || !a) return null;
  // « 7 Vies » retrouve « 7 Vies (feat. …) » : on tape rarement l'invité
  const named = id => same(S[id].t) === t || same(S[id].t.replace(/\s*\(feat\.[^)]*\)/i, '')) === t;
  // un projet commun se retrouve par l'un de ses artistes, ou par leurs noms joints
  const by = id => [artistLine(id), ...artistNamesOf(id)].some(n => same(n) === a);
  return Object.keys(S).find(id => named(id) && by(id)) || null;
}

/** Message d'erreur pour une annotation, ou '' si elle est correcte. */
export function checkAnnotation({ text }) {
  if (text.trim().length < MIN_TEXT) return 'Écris au moins une phrase : 12 caractères minimum.';
  return '';
}

/** Message d'erreur pour une punchline proposée, ou '' si elle est correcte. `existing` : propositions déjà enregistrées. */
export function checkPunchline({ title, artist, line, tag, s, why = '' }, existing) {
  const l = oneLine(line);
  if (!oneLine(title)) return 'Indique le titre du morceau.';
  if (!oneLine(artist)) return 'Indique l’artiste.';
  if (l.length < MIN_TEXT) return 'La phrase est trop courte : 12 caractères minimum.';
  if (l.length > MAX.line) return 'Une seule phrase, pas un couplet : 140 caractères maximum.';
  if (!oneLine(tag)) return 'Choisis un thème ou écris le tien.';
  if (why.trim() && why.trim().length < MIN_TEXT)
    return 'Ton explication est trop courte : 12 caractères minimum, ou laisse le champ vide.';
  const n = same(l);
  if (Object.values(P).some(p => same(p) === n)) return 'Cette punchline est déjà sur Verso.';
  if (existing.some(p => same(p.line) === n)) return 'Tu as déjà proposé cette phrase.';
  const son = s || matchSong(title, artist);
  if (son && existing.filter(p => p.s === son).length >= PER_SONG)
    return 'Tu as déjà proposé 3 punchlines pour ce son : c’est le maximum. Supprime-en une pour en proposer une autre.';
  return '';
}

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const date = v => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : new Date(0).toISOString());

/* Le localStorage peut contenir n'importe quoi (ancienne version, édition à la main) : on ne garde que ce qui est valide. */
export const cleanAnn = x => {
  if (!x || typeof x !== 'object' || !P[x.k]) return null;
  const text = str(x.text, MAX.text);
  if (text.trim().length < MIN_TEXT || typeof x.id !== 'string') return null;
  return {
    id: str(x.id, 40),
    k: x.k,
    // un type inconnu (ex. l'ancien « Référence ») est relu comme une explication
    kind: ANN_KINDS.some(([k]) => k === x.kind) ? x.kind : 'explication',
    text,
    q: str(x.q, MAX.quote),
    d: date(x.d),
  };
};
export const cleanPl = x => {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string') return null;
  const o = {
    id: str(x.id, 40),
    title: oneLine(str(x.title, MAX.title)),
    artist: oneLine(str(x.artist, MAX.artist)),
    line: oneLine(str(x.line, MAX.line)),
    tag: oneLine(str(x.tag, MAX.tag)),
    context: str(x.context, MAX.context),
    // le son du catalogue visé, s'il existe ; un ancien identifiant (numéro de piste) est retrouvé par titre + artiste
    s: typeof x.s !== 'string' ? null : S[actuel(x.s)] ? actuel(x.s) : matchSong(x.title, x.artist),
    d: date(x.d),
  };
  return o.title && o.artist && o.line && o.tag ? o : null;
};

/** Clé d'une punchline proposée (tiroir, st.my, st.co) : « p: » + son id, jamais confondue avec une clé du catalogue. */
export const propKey = id => 'p:' + id;
export const isPropKey = k => typeof k === 'string' && k.startsWith('p:');

/** Explications { 'p:<id>': { id, text } } relues du stockage : seulement celles des punchlines proposées `pl`. */
const cleanWhy = (o, pl) => {
  const out = {};
  for (const { id } of pl) {
    const x = o && typeof o === 'object' && Object.hasOwn(o, propKey(id)) ? o[propKey(id)] : null;
    const text = str(x?.text, MAX.why).trim();
    if (text.length >= MIN_TEXT && typeof x.id === 'string') out[propKey(id)] = { id: str(x.id, 40), text };
  }
  return out;
};

const empty = () => ({ prop: { ann: [], pl: [] }, my: {} });

/** Ce que ce navigateur garde sans compte : propositions (`prop`) et explications des punchlines proposées (`my`). */
export function loadLocal() {
  try {
    const raw = localStorage.getItem(PROP_KEY);
    if (!raw) return empty();
    const d = JSON.parse(raw);
    if (!d || d.v !== VERSION) return empty();
    const list = (a, clean) => (Array.isArray(a) ? a.map(clean).filter(Boolean).slice(0, MAX_ITEMS) : []);
    const pl = list(d.pl, cleanPl);
    return { prop: { ann: list(d.ann, cleanAnn), pl }, my: cleanWhy(d.why, pl) };
  } catch {
    return empty();
  }
}

/** true si l'écriture a réussi (faux : stockage plein ou bloqué par le navigateur). */
export function saveLocal(p, my) {
  try {
    localStorage.setItem(PROP_KEY, JSON.stringify({ v: VERSION, ann: p.ann, pl: p.pl, why: cleanWhy(my, p.pl) }));
    return true;
  } catch {
    return false;
  }
}

export const MAX_PROPOSALS = MAX_ITEMS;
