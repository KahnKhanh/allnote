import { FormEvent, useState } from 'react';
import { AlertCircle, Loader2, NotebookPen } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface RegisterScreenProps {
  onSwitchToLogin: () => void;
  onRegisterStart: () => void;
  onRegisterError: () => void;
  onRegisterSuccess: (email: string, message: string) => void;
}

export function RegisterScreen({
  onSwitchToLogin,
  onRegisterStart,
  onRegisterError,
  onRegisterSuccess,
}: RegisterScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setErrorMessage(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local and restart the dev server.'
      );
      return;
    }

    setIsSubmitting(true);
    onRegisterStart();

    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        onRegisterError();
        setErrorMessage(error.message);
        return;
      }

      // Supabase returns empty identities when the email is already registered and confirmation is enabled
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        onRegisterError();
        setErrorMessage(
          'An account with this email already exists. Please log in instead.'
        );
        return;
      }

      // Clear sensitive password inputs right away
      setPassword('');
      setConfirmPassword('');

      if (data.session) {
        // Email confirmation is disabled: sign out the auto-created session
        // so the user lands on the Login screen to log in explicitly.
        await supabase.auth.signOut();
        onRegisterSuccess(
          trimmedEmail,
          'Account created successfully! You can now log in.'
        );
      } else {
        // Email confirmation is enabled: redirect to Login and prompt verification
        onRegisterSuccess(
          trimmedEmail,
          'Account created successfully! Please check your email to verify your account before logging in.'
        );
      }
    } catch {
      onRegisterError();
      setErrorMessage('Unable to create your account right now. Please try again.');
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
          Create your account
        </h1>
        <p className="mt-1 text-sm text-[#686477]">
          Start organizing your notes in one calm place.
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
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-medium text-[#3B3948]"
            >
              Email
            </label>
            <input
              id="register-email"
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
              htmlFor="register-password"
              className="mb-1.5 block text-sm font-medium text-[#3B3948]"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-[#E5DFD3] bg-white px-3.5 py-2.5 text-sm text-[#252430] placeholder:text-[#9C98AA] transition-colors duration-150 focus:border-[#7B6BE0] focus:outline-none focus:ring-2 focus:ring-[#EAE5FC]"
            />
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="mb-1.5 block text-sm font-medium text-[#3B3948]"
            >
              Confirm password
            </label>
            <input
              id="register-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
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
                <span>Creating account...</span>
              </>
            ) : (
              <span>Register</span>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#686477]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onSwitchToLogin()}
            className="font-semibold text-[#5B48C7] hover:underline focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
          >
            Log in
          </button>
        </p>
      </div>
    </div>
  );
}
