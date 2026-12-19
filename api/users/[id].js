import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth, sanitizeUser } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, isUuid, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const updateUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, underscore, atau strip.')
    .optional(),
  email: z.string().trim().email('Format email tidak valid.').optional().or(z.literal('')).nullable(),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(100).optional().or(z.literal('')),
  role: z.enum(['admin', 'kasir']).optional(),
  is_active: z.boolean().optional(),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const authUser = await requireAuth(req, res, { roles: ['admin'] });
    if (!authUser) return;

    const id = req.query?.id;
    if (!isUuid(id)) {
      return res.status(400).json({ error: 'ID user tidak valid.' });
    }

    const supabase = getSupabase();

    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('users')
        .select('id, full_name, username, email, role, is_active, last_login_at, created_at, updated_at')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'User tidak ditemukan.' });

      return res.status(200).json({ data });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = parseJsonBody(req);
      const parsed = updateUserSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input update user tidak valid.' });
      }

      if (id === authUser.id && parsed.data.is_active === false) {
        return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun sendiri.' });
      }
      if (id === authUser.id && parsed.data.role && parsed.data.role !== 'admin') {
        return res.status(400).json({ error: 'Anda tidak dapat menurunkan role akun sendiri.' });
      }

      const updates = {};
      if (parsed.data.full_name !== undefined) updates.full_name = parsed.data.full_name;
      if (parsed.data.username !== undefined) updates.username = parsed.data.username.toLowerCase();
      if (parsed.data.email !== undefined) {
        updates.email = parsed.data.email ? parsed.data.email.toLowerCase() : null;
      }
      if (parsed.data.role !== undefined) updates.role = parsed.data.role;
      if (parsed.data.is_active !== undefined) updates.is_active = parsed.data.is_active;
      if (parsed.data.password) {
        updates.password_hash = await bcrypt.hash(parsed.data.password, 10);
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'Tidak ada data yang diperbarui.' });
      }

      const { data, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', id)
        .select('id, full_name, username, email, role, is_active, last_login_at, created_at, updated_at')
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'User tidak ditemukan.' });

      return res.status(200).json({
        message: 'User berhasil diperbarui.',
        data: sanitizeUser(data),
      });
    }

    if (req.method === 'DELETE') {
      if (id === authUser.id) {
        return res.status(400).json({ error: 'Anda tidak dapat menghapus akun yang sedang digunakan.' });
      }

      const { data, error } = await supabase
        .from('users')
        .delete()
        .eq('id', id)
        .select('id, username')
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'User tidak ditemukan.' });

      return res.status(200).json({ message: `User "${data.username}" berhasil dihapus.`, data });
    }

    return methodNotAllowed(res, ['GET', 'PUT', 'PATCH', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
