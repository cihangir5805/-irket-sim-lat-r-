import { useState, type FormEvent } from 'react';

interface AuthModalProps {
  open: boolean;
  onEmailSubmit: (
    mode: 'register' | 'login',
    email: string,
    password: string,
    name: string
  ) => Promise<string>;
}

export default function AuthModal({ open, onEmailSubmit }: AuthModalProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const msg = await onEmailSubmit(mode, email, password, name);
      if (msg) setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-gate-title"
      data-testid="auth-modal"
      className="safe-pt safe-pb safe-px fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#151e31] p-5 shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="text-3xl" aria-hidden="true">
            🏪
          </span>
          <div>
            <h2
              id="auth-gate-title"
              className="font-display text-lg font-bold text-white"
            >
              Şirket Simülatörü&apos;ne Hoş Geldin
            </h2>
            <p className="text-xs text-slate-400">
              Oyuna devam etmek, bulut kaydı ve canlı liderlik tablosu için e-posta adresinle hesap oluştur veya giriş yap.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0b1324] p-1">
            <button
              type="button"
              data-testid="auth-tab-register"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`h-9 rounded-lg text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-emerald-500 text-emerald-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              🆕 Yeni Hesap
            </button>
            <button
              type="button"
              data-testid="auth-tab-login"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`h-9 rounded-lg text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-sky-500 text-sky-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              🔑 Hesabım Var
            </button>
          </div>

          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-3 rounded-xl border border-white/10 bg-[#0f172a] p-4"
          >
            <div>
              <label
                htmlFor="auth-email-input"
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                📧 E-posta Adresin
              </label>
              <input
                id="auth-email-input"
                data-testid="auth-email-input"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="ornek@gmail.com"
                autoComplete="email"
                className="h-10 w-full rounded-lg border border-white/10 bg-slate-900 px-3 text-sm text-white outline-none focus:border-emerald-400"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name-input"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  👤 Oyuncu Adın
                </label>
                <input
                  id="auth-name-input"
                  data-testid="auth-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  maxLength={24}
                  placeholder="Benzersiz oyuncu adı yaz"
                  className="h-10 w-full rounded-lg border border-white/10 bg-slate-900 px-3 text-sm text-white outline-none focus:border-emerald-400"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password-input"
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                🔒 Şifre
              </label>
              <input
                id="auth-password-input"
                data-testid="auth-password-input"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                maxLength={128}
                placeholder={
                  mode === 'register'
                    ? 'Hesabın için şifre belirle (en az 6 karakter)'
                    : 'Hesap şifreni yaz'
                }
                autoComplete={
                  mode === 'register' ? 'new-password' : 'current-password'
                }
                className="h-10 w-full rounded-lg border border-white/10 bg-slate-900 px-3 text-sm text-white outline-none focus:border-emerald-400"
              />
            </div>

            {error && (
              <div
                role="alert"
                data-testid="auth-error"
                className="rounded-lg border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              data-testid="auth-submit-btn"
              className={`h-10 w-full rounded-lg text-sm font-bold transition disabled:opacity-50 ${
                mode === 'register'
                  ? 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400'
                  : 'bg-sky-500 text-sky-950 hover:bg-sky-400'
              }`}
            >
              {busy
                ? 'Kontrol Ediliyor...'
                : mode === 'register'
                ? '🚀 E-posta ile Hesap Oluştur'
                : '🔓 E-posta ile Giriş Yap'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
