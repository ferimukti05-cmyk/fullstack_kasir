const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export function handleOptions(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

export function parseJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      const err = new Error('Format JSON pada request body tidak valid.');
      err.statusCode = 400;
      throw err;
    }
  }
  return {};
}

export function handleApiError(res, err) {
  console.error('[API Error]', err);

  const statusCode =
    err?.statusCode ||
    (err?.code === '23505' ? 409 : null) ||
    (err?.code === '22P02' ? 400 : null) ||
    (err?.code === '23503' ? 409 : null) ||
    500;

  let message = err?.message || 'Terjadi kesalahan pada server.';
  if (err?.code === '23505') {
    message = 'Data duplikat: nilai unik (seperti SKU, username, email, atau nama kategori) sudah digunakan.';
  } else if (err?.code === '23503') {
    message = 'Data masih terhubung dengan data lain sehingga tidak dapat dihapus atau referensi tidak valid.';
  } else if (err?.code === '22P02') {
    message = 'Format parameter atau ID tidak valid.';
  }

  return res.status(statusCode).json({
    error: message,
    code: err?.code || 'INTERNAL_ERROR',
    details: err?.details || undefined,
  });
}

export function methodNotAllowed(res, allowed = []) {
  if (allowed.length) {
    res.setHeader('Allow', allowed.join(', '));
  }
  return res.status(405).json({ error: `Method tidak diizinkan. Gunakan: ${allowed.join(', ')}` });
}
