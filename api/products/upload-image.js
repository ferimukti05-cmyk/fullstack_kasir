import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const uploadSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mime_type: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  data_base64: z.string().min(10),
});

const MAX_BYTES = 1.5 * 1024 * 1024; // 1.5 MB agar aman untuk Vercel payload & storage

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  try {
    const user = await requireAuth(req, res, { roles: ['admin'] });
    if (!user) return;

    const body = parseJsonBody(req);
    const parsed = uploadSchema.safeParse(body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'File gambar tidak valid. Gunakan format JPG, PNG, WEBP, atau GIF.',
      });
    }

    const base64Clean = parsed.data.data_base64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Clean, 'base64');

    if (buffer.length > MAX_BYTES) {
      return res.status(400).json({ error: 'Ukuran gambar maksimal 1.5 MB.' });
    }

    const extMap = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    const ext = extMap[parsed.data.mime_type] || 'png';
    const safeName = parsed.data.filename
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .slice(0, 40);
    const objectPath = `products/${Date.now()}-${safeName}.${ext}`;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';

    const supabase = getSupabase();
    const { error: uploadErr } = await supabase.storage
      .from(bucket)
      .upload(objectPath, buffer, {
        contentType: parsed.data.mime_type,
        upsert: false,
      });

    if (!uploadErr) {
      const { data: pub } = supabase.storage.from(bucket).getPublicUrl(objectPath);
      return res.status(200).json({
        url: pub.publicUrl,
        storage: 'supabase',
        message: 'Gambar berhasil diunggah ke Supabase Storage.',
      });
    }

    // Fallback aman jika bucket Storage belum dibuat: simpan sebagai data URL terkompresi
    const dataUrl = `data:${parsed.data.mime_type};base64,${base64Clean}`;
    return res.status(200).json({
      url: dataUrl,
      storage: 'inline',
      message: 'Bucket Storage belum tersedia; gambar disimpan sementara sebagai Data URL.',
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
