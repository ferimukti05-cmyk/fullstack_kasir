import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth, sanitizeUser } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, underscore, atau strip.'),
  email: z.string().trim().email('Format email tidak valid.').optional().or(z.literal('')),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(100),
  role: z.enum(['admin', 'kasir']).default('kasir'),
  is_active: z.boolean().optional().default(true),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const authUser = await requireAuth(req, res, { roles: ['admin'] });
    if (!authUser) return;

    const supabase = getSupabase();

    if (req.method === 'GET') {
      const search = (req.query?.search || '').trim();
      let query = supabase
        .from('users')
        .select('id, full_name, username, email, role, is_active, last_login_at, created_at, updated_at')
        .order('created_at', { ascending: false });

      if (search) {
        query = query.or(`full_name.ilike.%${search}%,username.ilike.%${search}%,email.ilike.%${search}%`);
      }

      const { data, error } = await query;
      if (error) throw error;

      return res.status(200).json({ data: data || [] });
    }

    if (req.method === 'POST') {
      const body = parseJsonBody(req);
      const parsed = createUserSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input user tidak valid.' });
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 10);
      const payload = {
        full_name: parsed.data.full_name,
        username: parsed.data.username.toLowerCase(),
        email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
        password_hash: passwordHash,
        role: parsed.data.role,
        is_active: parsed.data.is_active,
      };

      const { data, error } = await supabase
        .from('users')
        .insert(payload)
        .select('id, full_name, username, email, role, is_active, last_login_at, created_at, updated_at')
        .single();

      if (error) throw error;

      return res.status(201).json({
        message: 'User berhasil ditambahkan.',
        data: sanitizeUser(data),
      });
    }

    return methodNotAllowed(res, ['GET', 'POST']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
