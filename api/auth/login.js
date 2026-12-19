import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getSupabase } from '../_lib/supabase.js';
import { sanitizeUser, signToken } from '../_lib/auth.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username atau email wajib diisi.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  try {
    const body = parseJsonBody(req);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Input login tidak valid.',
      });
    }

    const identifier = parsed.data.username.toLowerCase();
    const { password } = parsed.data;
    const supabase = getSupabase();

    // Cari berdasarkan username atau email (case-insensitive, aman dari karakter khusus filter)
    const selectFields =
      'id, full_name, username, email, password_hash, role, is_active, last_login_at, created_at, updated_at';
    let { data: user, error } = await supabase
      .from('users')
      .select(selectFields)
      .ilike('username', identifier)
      .maybeSingle();

    if (error) throw error;

    if (!user) {
      const emailRes = await supabase
        .from('users')
        .select(selectFields)
        .ilike('email', identifier)
        .maybeSingle();
      if (emailRes.error) throw emailRes.error;
      user = emailRes.data;
    }

    if (!user) {
      return res.status(401).json({ error: 'Username/email atau password salah.' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan. Hubungi administrator.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Username/email atau password salah.' });
    }

    const now = new Date().toISOString();
    await supabase
      .from('users')
      .update({ last_login_at: now })
      .eq('id', user.id);

    const safeUser = sanitizeUser({ ...user, last_login_at: now });
    const token = signToken(safeUser);

    return res.status(200).json({
      message: 'Login berhasil.',
      token,
      user: safeUser,
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
