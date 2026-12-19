import { requireAuth } from '../_lib/auth.js';
import { handleApiError, handleOptions, methodNotAllowed } from '../_lib/http.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  try {
    const user = await requireAuth(req, res);
    if (!user) return;
    return res.status(200).json({ user });
  } catch (err) {
    return handleApiError(res, err);
  }
}
