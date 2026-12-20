import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Client Supabase, ou null si l'application n'est pas configurée (mode démo uniquement). */
export const supabase = url && key ? createClient(url, key) : null;
