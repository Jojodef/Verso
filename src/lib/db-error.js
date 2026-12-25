/* Refus de la base dit en clair : une phrase pour savoir quoi faire, puis le message de Supabase tel quel, pour le
   diagnostic. Pur (sans navigateur). */
const AIDES = {
  23503: 'Ton compte n’a pas de ligne dans la table profiles.',
  23505: 'Tu as déjà posté ce lien.',
  23514: 'Une valeur est refusée par une règle de la table.',
  42501: 'La base refuse l’accès : droits ou policy (RLS) de la table.',
  PGRST116: 'Ton compte n’a pas de ligne dans la table profiles.',
  PGRST204: 'Il manque une colonne dans la base : relance supabase-schema.sql.',
  PGRST205: 'Il manque une table dans la base : relance supabase-schema.sql.',
};

const court = v =>
  String(v || '')
    .split('\n')[0]
    .slice(0, 300);

/** `error` : celui de supabase-js ({ code, message, details, hint }) ; `status` : le code HTTP, 0 ou absent sans réponse. */
export function dbError(error, status) {
  const code = String(error?.code || '');
  let aide = AIDES[code];
  if (status === 401 || code === 'PGRST301' || code === 'PGRST303')
    aide = 'Ta session n’est plus acceptée : déconnecte-toi, puis reconnecte-toi.';
  else if (code === 'P0001')
    aide = court(error.message); // refus écrit par supabase-schema.sql, déjà en français
  else if (!aide && !code && !status) aide = 'La base n’a pas répondu : vérifie ta connexion, puis réessaie.';
  const brut = [
    code && 'code ' + code,
    status && 'HTTP ' + status,
    court(error?.message),
    court(error?.details),
    error?.hint && 'indice : ' + court(error.hint),
  ]
    .filter(Boolean)
    .join(' · ');
  return { aide: aide || 'La base a refusé la demande.', brut };
}
