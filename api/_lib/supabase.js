import { createClient } from '@supabase/supabase-js';

let cachedClient = null;
let cachedKey = '';

export function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    const err = new Error(
      'Konfigurasi Supabase belum lengkap. Pastikan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah diisi di file .env atau Environment Variables Vercel.'
    );
    err.statusCode = 503;
    err.code = 'MISSING_ENV';
    throw err;
  }

  const cacheSignature = `${url}::${serviceKey.slice(0, 8)}`;
  if (cachedClient && cachedKey === cacheSignature) {
    return cachedClient;
  }

  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedKey = cacheSignature;
  return cachedClient;
}
