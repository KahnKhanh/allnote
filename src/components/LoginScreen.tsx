import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, NotebookPen } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface LoginScreenProps {
  onSwitchToRegister: () => void;
  initialEmail?: string;
  initialMessage?: string | null;
}

export function LoginScreen({
  onSwitchToRegister,
  initialEmail = '',
  initialMessage = null,
}: LoginScreenProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
      setPassword('');
    }
  }, [initialEmail]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setErrorMessage(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local and restart the dev server.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setErrorMessage(
            'Please confirm your email address using the link sent to your inbox before logging in.'
          );
        } else {
          setErrorMessage(error.message);
        }
      }
    } catch {
      setErrorMessage('Unable to sign in right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] px-4 py-12 text-[#252430] flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E7E2D8] bg-[#FFFDF9] p-6 sm:p-8 shadow-[0_8px_28px_-14px_rgba(37,36,48,0.12)]">
        {/* Brand header */}
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAE5FC] text-[#5B48C7]">
            <NotebookPen className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-['Plus_Jakarta_Sans'] text-2xl font-bold tracking-tight text-[#1F1E28]">
            Memo
          </span>
        </div>

        <h1 className="font-['Plus_Jakarta_Sans'] text-xl font-bold tracking-tight text-[#1F1E28]">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-[#686477]">
          Sign in to open your personal notes.
        </p>

        {(!supabase || !isSupabaseConfigured) && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E9D7A8] bg-[#FDF8EA] px-3.5 py-3 text-xs leading-relaxed text-[#6E5417]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Supabase environment variables are missing or incomplete. Check{' '}
              <code className="font-mono font-semibold">.env.local</code> and restart
              the dev server.
            </span>
          </div>
        )}

        {initialMessage && !errorMessage && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#CBE5D6] bg-[#F1FAF4] px-3.5 py-3 text-sm text-[#245C3B]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{initialMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#F2CACA] bg-[#FDF2F2] px-3.5 py-3 text-sm text-[#9E2E2E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-medium text-[#3B3948]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#E5DFD3] bg-white px-3.5 py-2.5 text-sm text-[#252430] placeholder:text-[#9C98AA] transition-colors duration-150 focus:border-[#7B6BE0] focus:outline-none focus:ring-2 focus:ring-[#EAE5FC]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-medium text-[#3B3948]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#E5DFD3] bg-white px-3.5 py-2.5 text-sm text-[#252430] placeholder:text-[#9C98AA] transition-colors duration-150 focus:border-[#7B6BE0] focus:outline-none focus:ring-2 focus:ring-[#EAE5FC]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#6452D6] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#5342C0] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6] cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Logging in...</span>
              </>
            ) : (
              <span>Log in</span>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#686477]">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-semibold text-[#5B48C7] hover:underline focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
          >
            Register
          </button>
        </p>
      </div>
    </div>
  );
}
