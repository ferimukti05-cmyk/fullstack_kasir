import jwt from 'jsonwebtoken';
import { getSupabase } from './supabase.js';

const DEFAULT_EXPIRES_IN = '12h';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    const err = new Error(
      'JWT_SECRET belum dikonfigurasi dengan benar (minimal 16 karakter). Isi di .env atau Environment Variables Vercel.'
    );
    err.statusCode = 503;
    err.code = 'MISSING_ENV';
    throw err;
  }
  return secret;
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
      full_name: user.full_name,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRES_IN }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
    last_login_at: user.last_login_at,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

export function getBearerToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Validasi JWT dan status aktif user di Supabase.
 * Jika roles diberikan (mis. ['admin']), akan memverifikasi role.
 */
export async function requireAuth(req, res, { roles = null } = {}) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi login diperlukan. Silakan login terlebih dahulu.' });
    return null;
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    if (err?.code === 'MISSING_ENV') {
      res.status(503).json({ error: err.message, code: 'MISSING_ENV' });
      return null;
    }
    res.status(401).json({ error: 'Token tidak valid atau sesi telah berakhir. Silakan login ulang.' });
    return null;
  }

  const supabase = getSupabase();
  const { data: user, error } = await supabase
    .from('users')
    .select('id, full_name, username, email, role, is_active, last_login_at, created_at, updated_at')
    .eq('id', payload.sub)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!user || !user.is_active) {
    res.status(401).json({ error: 'Akun tidak ditemukan atau sudah dinonaktifkan.' });
    return null;
  }

  if (Array.isArray(roles) && roles.length > 0 && !roles.includes(user.role)) {
    res.status(403).json({ error: 'Akses ditolak. Anda tidak memiliki hak akses untuk fitur ini.' });
    return null;
  }

  return user;
}
