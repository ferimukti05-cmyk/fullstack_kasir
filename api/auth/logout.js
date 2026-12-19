import { handleOptions, methodNotAllowed } from '../_lib/http.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  return res.status(200).json({ message: 'Logout berhasil.' });
}
