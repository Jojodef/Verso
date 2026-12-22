/* Client Supabase. Les deux variables viennent de .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) ;
   la clé « anon » est publique par conception : c'est la RLS (supabase-schema.sql) qui protège les données.
   Sans configuration, `supabase` vaut null et l'app fonctionne comme avant (profil de démonstration, localStorage). */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key) : null;
