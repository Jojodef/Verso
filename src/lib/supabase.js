/* Client Supabase. Les deux variables viennent de .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) ;
   la clé « anon » est publique par conception : c'est la RLS (supabase-schema.sql) qui protège les données.
   Sans configuration, `supabase` vaut null et l'app fonctionne comme avant (sans compte, localStorage). */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// clé de la session dans le localStorage : celle que supabase-js prend par défaut, écrite ici pour la lire avant lui
const cle = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : '';

export const supabase = url && key ? createClient(url, key, { auth: { storageKey: cle } }) : null;

/** Une session est-elle gardée dans ce navigateur ? Lu avant le premier affichage, sans attendre Supabase. */
export const sessionGardee = () => {
  try {
    return !!supabase && !!localStorage.getItem(cle);
  } catch {
    return false; // stockage bloqué : aucune session ne peut y être
  }
};
/** Hôte du projet (public), montré avec un message d'erreur : on voit tout de suite si le site vise le bon projet. */
export const projet = supabase ? new URL(url).host : '';
