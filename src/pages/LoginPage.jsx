import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Eye, EyeOff, Loader2, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'offline' }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(username.trim(), password);
      toast.success(`Selamat datang, ${loggedUser.full_name || loggedUser.username}!`);
      navigate(loggedUser.role === 'kasir' ? '/pos' : '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal login. Periksa kembali kredensial Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative subtle gradients */}
      <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md space-y-4">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 p-7 sm:p-8">
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/25 mb-4">
              <Store className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">KasirKu POS</h1>
            <p className="text-sm text-slate-500 mt-1">
              Masuk untuk mengelola katalog, transaksi, dan cetak struk
            </p>
          </div>

          {health && health.status === 'setup_required' && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Database Supabase belum terhubung
              </div>
              <p className="text-amber-700 leading-relaxed">
                Lengkapi <code className="bg-amber-100 px-1 rounded">SUPABASE_URL</code>,{' '}
                <code className="bg-amber-100 px-1 rounded">SUPABASE_SERVICE_ROLE_KEY</code>, dan{' '}
                <code className="bg-amber-100 px-1 rounded">JWT_SECRET</code> pada file{' '}
                <code className="bg-amber-100 px-1 rounded">.env</code> atau Vercel Environment Variables,
                lalu jalankan <code className="bg-amber-100 px-1 rounded">supabase/schema.sql</code> dan{' '}
                <code className="bg-amber-100 px-1 rounded">seed.sql</code>.
              </p>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username atau Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin atau kasir"
                autoComplete="username"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  className="w-full px-4 py-2.5 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password"
                >
                  {showPass ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memproses Login...
                </>
              ) : (
                'Masuk ke Aplikasi'
              )}
            </button>
          </form>

          {/* Default seed hint */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Akun Default (Seed SQL)
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setUsername('admin');
                  setPassword('password123');
                }}
                className="text-left p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 transition-colors"
              >
                <div className="font-bold text-slate-800">Admin</div>
                <div className="text-[11px] text-slate-500 font-mono">admin / password123</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUsername('kasir');
                  setPassword('password123');
                }}
                className="text-left p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 transition-colors"
              >
                <div className="font-bold text-slate-800">Kasir</div>
                <div className="text-[11px] text-slate-500 font-mono">kasir / password123</div>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          {health?.status === 'ok' ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Terhubung ke Supabase Postgres</span>
            </>
          ) : (
            <span>React + Vercel Serverless + Supabase Postgres</span>
          )}
        </div>
      </div>
    </div>
  );
}
