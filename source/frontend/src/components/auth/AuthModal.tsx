'use client';

import { useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useTranslation } from '@/store/useLanguageStore';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';
import {
  User, Mail, Lock, Eye, EyeOff, X, ArrowRight, UserPlus, LogIn, ShieldAlert
} from 'lucide-react';

const AtelierLogoLarge = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="8" height="8" rx="2.2" fill="currentColor" />
    <rect x="13" y="3" width="8" height="8" rx="4" fill="#14b8a6" />
    <rect x="3" y="13" width="8" height="8" rx="4" fill="#f59e0b" />
    <path d="M13 17L17 13L21 17L17 21L13 17Z" fill="currentColor" />
  </svg>
);

export default function AuthModal() {
  const {
    isAuthModalOpen,
    setAuthModalOpen,
    login,
    register,
    sessionKickReason,
    setSessionKickReason,
  } = useAuthStore();

  const { t } = useTranslation();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canForceLogin, setCanForceLogin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleLoginAttempt = async (force = false) => {
    setError(null);
    setCanForceLogin(false);
    setSessionKickReason(null);
    setIsSubmitting(true);

    const res = await login(identifier, password, force);
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.message || t.auth.loginFailed);
      if (res.code === 'ALREADY_LOGGED_IN') {
        setCanForceLogin(true);
      }
    } else {
      setIdentifier('');
      setPassword('');
      setCanForceLogin(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCanForceLogin(false);
    setSessionKickReason(null);

    if (mode === 'register') {
      setIsSubmitting(true);
      const res = await register(username, email, password);
      setIsSubmitting(false);
      if (!res.ok) {
        setError(res.message || t.auth.registerFailed);
      } else {
        setUsername('');
        setEmail('');
        setPassword('');
      }
    } else {
      await handleLoginAttempt(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2000] bg-zinc-950/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-zinc-200/90 w-full max-w-[420px] overflow-hidden relative">
        <div
          className="relative px-7 pt-8 pb-6 bg-stone-50/90 border-b border-zinc-100 text-center"
          style={{
            backgroundImage: 'radial-gradient(rgba(113,113,122,0.18) 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        >
          <div className="absolute left-4 top-4 z-20">
            <LanguageSwitcher align="left" compact />
          </div>

          <button
            type="button"
            onClick={() => {
              setSessionKickReason(null);
              setAuthModalOpen(false);
            }}
            className="absolute right-4 top-4 w-8 h-8 rounded-xl bg-white/80 hover:bg-white border border-zinc-200/80 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
            title={t.auth.continueAsGuestTooltip}
          >
            <X size={16} />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex items-center justify-center mx-auto mb-3.5 shadow-lg shadow-zinc-900/20">
            <AtelierLogoLarge />
          </div>
          <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700 bg-teal-50 border border-teal-200/70 px-2.5 py-0.5 rounded-full mb-2">
            Atelier Board
          </span>
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">
            {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
          </h2>
          <p className="text-xs text-zinc-500 mt-1 max-w-[290px] mx-auto leading-relaxed">
            {mode === 'login' ? t.auth.loginSubtitle : t.auth.registerSubtitle}
          </p>
        </div>

        <div className="px-7 pt-5 pb-4">
          <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-2xl border border-zinc-200/60">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setCanForceLogin(false);
              }}
              className={`py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-zinc-900 text-white shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <LogIn size={13} />
              <span>{t.auth.loginTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setCanForceLogin(false);
              }}
              className={`py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-zinc-900 text-white shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <UserPlus size={13} />
              <span>{t.auth.registerTab}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-7 pb-7 flex flex-col gap-3.5">
          {sessionKickReason && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium px-3.5 py-3 rounded-2xl flex items-start gap-2.5">
              <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{sessionKickReason}</span>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-3.5 py-3 rounded-2xl flex flex-col gap-2.5">
              <div className="flex items-start gap-2">
                <ShieldAlert size={16} className="text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
              {canForceLogin && (
                <button
                  type="button"
                  onClick={() => handleLoginAttempt(true)}
                  disabled={isSubmitting}
                  className="w-full py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer shadow-xs"
                >
                  {t.auth.forceLoginButton}
                </button>
              )}
            </div>
          )}

          {mode === 'register' ? (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                  {t.auth.usernameLabel}
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.auth.usernamePlaceholder}
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-stone-50/70 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-all text-zinc-900 placeholder:text-zinc-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-stone-50/70 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-all text-zinc-900 placeholder:text-zinc-400"
                  />
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                {t.auth.identifierLabel}
              </label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.auth.identifierPlaceholder}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-stone-50/70 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-all text-zinc-900 placeholder:text-zinc-400"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              {t.auth.passwordLabel}
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full pl-10 pr-10 py-2.5 text-sm bg-stone-50/70 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-all text-zinc-900 placeholder:text-zinc-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-400 text-white font-semibold text-sm rounded-xl shadow-lg shadow-zinc-900/15 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>
              {isSubmitting
                ? t.auth.submitting
                : mode === 'login'
                ? t.auth.loginSubmit
                : t.auth.registerSubmit}
            </span>
            <ArrowRight size={15} className="text-teal-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              setSessionKickReason(null);
              setAuthModalOpen(false);
            }}
            className="w-full py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-700 transition-colors text-center cursor-pointer"
          >
            {t.auth.continueAsGuestButton}
          </button>
        </form>
      </div>
    </div>
  );
}
