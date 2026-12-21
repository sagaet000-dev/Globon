import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Film,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { GlobonProfile } from '../types';
import { MediaImage } from './MediaImage';

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.3v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.29 14.3a7.21 7.21 0 0 1 0-4.6V6.61H1.3a12 12 0 0 0 0 10.78l3.99-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l3.99 3.09c.94-2.84 3.59-4.95 6.71-4.95Z"
    />
  </svg>
);

interface LoginPageProps {
  loading: boolean;
  error: string | null;
  notice?: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignInWithEmail: (email: string, password: string) => Promise<void>;
  onSignUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  onSignInWithGoogle: () => Promise<void>;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  loading,
  error,
  notice,
  isDark,
  onToggleTheme,
  onSignInWithEmail,
  onSignUpWithEmail,
  onSignInWithGoogle,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (mode === 'signup') {
      await onSignUpWithEmail(cleanEmail, password, displayName);
    } else {
      await onSignInWithEmail(cleanEmail, password);
    }
  };

  const activeError = localError || error;

  return (
    <div className="min-h-screen bg-[#ECEEF1] dark:bg-[#090B0E] flex items-center justify-center p-0 sm:p-6 transition-colors duration-200">
      <div className="w-full sm:max-w-[960px] min-h-screen sm:min-h-[640px] bg-white dark:bg-[#151A22] dark:sm:border dark:sm:border-white/[0.06] sm:rounded-[36px] overflow-hidden globon-card-shadow grid grid-cols-1 lg:grid-cols-2 animate-globon-in">
        {/* Left Atmospheric Mint Brand Panel */}
        <div className="globon-mint-wash-feed p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="font-display text-[22px] font-extrabold tracking-[-0.03em] text-[#14161A] dark:text-[#F3F5F8]">
              Globon
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#5B6470] dark:text-[#9CA6B5]">
                Photos · Videos · Stories
              </span>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-9 h-9 rounded-full bg-white/85 dark:bg-[#1C232E] dark:border dark:border-white/[0.1] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-xs hover:scale-105 transition-transform cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#1AD99B]" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Minimal Fanned Mint Architectural Cards */}
          <div className="relative h-[220px] w-full flex items-center justify-center my-8 select-none">
            <div className="absolute left-[10%] bottom-3 w-[42%] h-[78%] rounded-[24px] bg-white/80 dark:bg-[#1A222D]/85 backdrop-blur-md shadow-[0_10px_26px_rgba(15,23,42,0.07)] -rotate-[9deg] origin-bottom-left border border-white dark:border-white/[0.08] flex flex-col items-center justify-center p-4">
              <ImagePlus className="w-7 h-7 text-[#1FB982] dark:text-[#30E3A9]" />
              <span className="mt-2 font-display text-xs font-bold text-[#14161A] dark:text-[#F3F5F8]">Your Photos</span>
            </div>
            <div className="absolute right-[10%] bottom-3 w-[42%] h-[78%] rounded-[24px] bg-white/80 dark:bg-[#1A222D]/85 backdrop-blur-md shadow-[0_10px_26px_rgba(15,23,42,0.07)] rotate-[9deg] origin-bottom-right border border-white dark:border-white/[0.08] flex flex-col items-center justify-center p-4">
              <Film className="w-7 h-7 text-[#1FB982] dark:text-[#30E3A9]" />
              <span className="mt-2 font-display text-xs font-bold text-[#14161A] dark:text-[#F3F5F8]">Your Videos</span>
            </div>
            <div className="relative w-[48%] h-[88%] translate-y-2 rounded-[26px] bg-white dark:bg-[#151A22] shadow-[0_16px_38px_rgba(15,23,42,0.11)] ring-2 ring-white dark:ring-white/[0.1] z-10 flex flex-col items-center justify-center p-5 text-center">
              <div className="w-12 h-12 rounded-full bg-[#1AD99B] text-[#14161A] font-display text-xl font-extrabold flex items-center justify-center shadow-sm">
                G
              </div>
              <span className="mt-3 font-display text-sm font-bold text-[#14161A] dark:text-[#F3F5F8]">Globon</span>
              <span className="mt-1 text-[11px] text-[#8C939D] dark:text-[#8F99A8]">Real uploads only</span>
            </div>
          </div>

          <div>
            <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] text-[#14161A] dark:text-[#F3F5F8] leading-tight [text-wrap:balance]">
              Upload your own photos, videos, and stories.
            </h1>
            <p className="mt-2.5 text-sm text-[#5B6470] dark:text-[#9CA6B5] leading-relaxed max-w-[40ch]">
              Sign in to customize your photo or video profile picture, share posts, and connect live on Globon.
            </p>
          </div>
        </div>

        {/* Right Clean Sign-In Column */}
        <div className="p-8 sm:p-10 flex flex-col justify-center bg-white dark:bg-[#151A22]">
          <div className="max-w-[350px] w-full mx-auto">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] text-[#14161A] dark:text-[#F3F5F8]">
                {mode === 'signin' ? 'Sign in to Globon' : 'Create your account'}
              </h2>
            </div>

            {/* Mode Switch */}
            <div className="mt-4 grid grid-cols-2 p-1 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D]">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setLocalError(null);
                }}
                className={`h-9 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-[#262F3E] text-[#14161A] dark:text-[#F3F5F8] shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9AA4B2]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setLocalError(null);
                }}
                className={`h-9 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#262F3E] text-[#14161A] dark:text-[#F3F5F8] shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9AA4B2]'
                }`}
              >
                Create Account
              </button>
            </div>

            {activeError && (
              <div
                role="alert"
                className="mt-4 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 text-xs font-medium leading-relaxed"
              >
                {activeError}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mt-4 px-4 py-3 rounded-2xl bg-[#EEFEF8] dark:bg-[#1AD99B]/15 text-[#146B4F] dark:text-[#6AF3CF] text-xs font-medium leading-relaxed"
              >
                {notice}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="mt-5 space-y-3">
              {mode === 'signup' && (
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8C939D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Display name"
                    maxLength={50}
                    autoComplete="name"
                    className="w-full h-12 pl-11 pr-4 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-[#8C939D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  required
                  autoComplete="email"
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#8C939D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] active:scale-[0.99] disabled:opacity-60 text-[#14161A] font-display text-[15px] font-bold globon-fab-shadow transition-all cursor-pointer"
              >
                {loading
                  ? mode === 'signup'
                    ? 'Creating account...'
                    : 'Signing in...'
                  : mode === 'signup'
                    ? 'Create Globon Account'
                    : 'Sign In'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="flex-1 h-px bg-[#EEF0F3] dark:bg-white/[0.08]" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#9CA3AF] dark:text-[#7D8796]">
                or
              </span>
              <div className="flex-1 h-px bg-[#EEF0F3] dark:bg-white/[0.08]" />
            </div>

            <button
              type="button"
              onClick={() => void onSignInWithGoogle()}
              disabled={loading}
              className="w-full h-12 px-5 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#242C3A] disabled:opacity-60 text-[#14161A] dark:text-[#F3F5F8] font-display text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>

            <div className="mt-6 pt-5 border-t border-[#EEF0F3] dark:border-white/[0.07] flex items-start gap-2.5 text-xs text-[#8C939D] dark:text-[#8F99A8] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9] shrink-0 mt-0.5" />
              <span>
                Your profile, uploaded photos, videos, and messages sync live across devices.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LogoutConfirmPageProps {
  profile: GlobonProfile;
  userEmail: string | null;
  loading: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onConfirmLogout: () => void;
  onCancel: () => void;
}

export const LogoutConfirmPage: React.FC<LogoutConfirmPageProps> = ({
  profile,
  userEmail,
  loading,
  isDark,
  onToggleTheme,
  onConfirmLogout,
  onCancel,
}) => {
  return (
    <div className="min-h-screen bg-[#ECEEF1] dark:bg-[#090B0E] flex items-center justify-center p-4 transition-colors duration-200">
      <div className="w-full max-w-[440px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[34px] overflow-hidden globon-card-shadow animate-globon-in">
        <div className="globon-mint-wash-profile px-6 pt-6 pb-8 text-center">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 px-3.5 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] text-xs font-semibold shadow-xs hover:bg-[#F5F6F8] dark:hover:bg-[#242C3A] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <span className="font-display text-base font-extrabold tracking-[-0.03em] text-[#14161A] dark:text-[#F3F5F8]">
              Globon
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-xs cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#1AD99B]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="w-24 h-24 rounded-full overflow-hidden ring-4 ring-white dark:ring-[#1F2733] shadow-[0_10px_28px_rgba(15,23,42,0.09)] mx-auto bg-white dark:bg-[#1C232E]">
            <MediaImage
              src={profile.avatarUrl}
              kind={profile.avatarKind}
              alt={profile.displayName}
              avatarName={profile.displayName}
              className="w-full h-full object-cover"
            />
          </div>

          <h1 className="mt-4 font-display text-[22px] font-bold text-[#14161A] dark:text-[#F3F5F8]">
            Log out of Globon?
          </h1>
          <p className="mt-1.5 text-sm text-[#6B7280] dark:text-[#9CA6B5]">
            Signed in as <span className="font-semibold text-[#14161A] dark:text-[#F3F5F8]">{profile.displayName}</span> (@{profile.username})
          </p>
          {userEmail && (
            <p className="mt-0.5 text-xs text-[#8C939D] dark:text-[#8F99A8]">{userEmail}</p>
          )}
        </div>

        <div className="p-6 space-y-3 bg-white dark:bg-[#151A22]">
          <button
            type="button"
            onClick={onConfirmLogout}
            disabled={loading}
            className="w-full h-12 rounded-full bg-[#14161A] dark:bg-rose-500 hover:bg-[#262A32] dark:hover:bg-rose-600 disabled:opacity-60 text-white font-display text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {loading ? 'Logging out...' : 'Log out'}
          </button>

          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="w-full h-12 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#242C3A] text-[#14161A] dark:text-[#F3F5F8] font-display text-sm font-semibold transition-colors cursor-pointer"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
};

interface LoggedOutPageProps {
  loading: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignInAgain: () => void;
  onGoToLogin: () => void;
}

export const LoggedOutPage: React.FC<LoggedOutPageProps> = ({
  loading,
  isDark,
  onToggleTheme,
  onSignInAgain,
  onGoToLogin,
}) => {
  return (
    <div className="min-h-screen bg-[#ECEEF1] dark:bg-[#090B0E] flex items-center justify-center p-4 transition-colors duration-200">
      <div className="w-full max-w-[440px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[34px] overflow-hidden globon-card-shadow animate-globon-in">
        <div className="globon-mint-wash-profile px-8 pt-6 pb-8 text-center">
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 rounded-full bg-white/85 dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-xs cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#1AD99B]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <div className="w-16 h-16 rounded-full bg-white dark:bg-[#1C232E] shadow-[0_8px_24px_rgba(26,217,155,0.22)] mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-[#1AD99B]" />
          </div>
          <h1 className="mt-5 font-display text-[24px] font-bold tracking-[-0.02em] text-[#14161A] dark:text-[#F3F5F8]">
            You have logged out
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] dark:text-[#9CA6B5] leading-relaxed">
            Your Globon session on this device has ended safely. Sign back in whenever you are ready.
          </p>
        </div>

        <div className="p-6 space-y-3 bg-white dark:bg-[#151A22]">
          <button
            type="button"
            onClick={onGoToLogin}
            disabled={loading}
            className="w-full h-12 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] disabled:opacity-60 text-[#14161A] font-display text-sm font-bold globon-fab-shadow flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            Back to Login page
          </button>

          <button
            type="button"
            onClick={onSignInAgain}
            disabled={loading}
            className="w-full h-11 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#242C3A] text-[#14161A] dark:text-[#F3F5F8] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <GoogleMark />
            <span>{loading ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
