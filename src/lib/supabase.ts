import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key && url.startsWith('https://'));

// The one shared connection to your database.
export const supabase = createClient(
  isSupabaseConfigured ? (url as string) : 'https://not-configured.invalid',
  isSupabaseConfigured ? (key as string) : 'not-configured'
);
