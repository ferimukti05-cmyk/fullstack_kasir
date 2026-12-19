import { isSupabaseConfigured, getSupabase } from './_lib/supabase.js';
import { handleOptions } from './_lib/http.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  const envReady = isSupabaseConfigured() && Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16);
  let dbConnected = false;
  let dbError = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabase();
      const { error } = await supabase.from('store_settings').select('id').limit(1);
      if (error) {
        dbError = error.message;
      } else {
        dbConnected = true;
      }
    } catch (err) {
      dbError = err.message;
    }
  }

  return res.status(envReady && dbConnected ? 200 : 200).json({
    status: envReady && dbConnected ? 'ok' : 'setup_required',
    service: 'KasirKu POS API',
    timestamp: new Date().toISOString(),
    env_configured: {
      SUPABASE_URL: Boolean(process.env.SUPABASE_URL),
      SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      JWT_SECRET: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16),
    },
    database_connected: dbConnected,
    database_error: dbError,
  });
}
