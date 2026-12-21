import { createClient } from '@supabase/supabase-js';

// Public Supabase project URL and publishable browser key (protected by PostgreSQL RLS).
// Override with VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel / local .env.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://mhcoefqlbkanygyrkpxj.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_Fv9lfJLgsze5opLBknJ1Eg_ay3oBj5U';

export const SUPABASE_STORAGE_BUCKET = 'globon-media';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export function isSchemaMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string };
  const msg = String(err.message || '');
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('Could not find the table')
  );
}
