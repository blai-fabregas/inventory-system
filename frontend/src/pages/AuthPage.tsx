// ──────────────────────────────────────────────────────────────────────
// pages/AuthPage.tsx — Login, OTP registration, and forgot password gate
// ──────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import {
  Boxes, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles,
  UserRound, UserPlus, LogIn, ClipboardCheck, Database, Wrench, Moon, Sun,
  KeyRound, RotateCcw, BadgeCheck,
} from 'lucide-react';
import { useAuth, type LabUser } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

type Mode = 'login' | 'register' | 'verify-register' | 'forgot' | 'reset';

const roles: LabUser['role'][] = ['Administrator', 'Laboratory Staff', 'Student Assistant'];

export default function AuthPage() {
  const {
    login,
    requestRegisterOtp,
    verifyRegisterOtp,
    requestPasswordResetOtp,
    resetPassword,
  } = useAuth();

  const { isDark, toggleTheme } = useTheme();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mode, setMode] = useState<Mode>('login');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState<LabUser['role']>('Laboratory Staff');

  const isRegister = mode === 'register';
  const isVerifyRegister = mode === 'verify-register';
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';
  const isLogin = mode === 'login';

  const formTitle = isRegister
    ? 'Create your account'
    : isVerifyRegister
      ? 'Verify your email'
      : isForgot
        ? 'Forgot password'
        : isReset
          ? 'Reset password'
          : 'Welcome back';

  const formDescription = isRegister
    ? 'Enter your details. We will send an OTP code to your Gmail before creating the account.'
    : isVerifyRegister
      ? `Enter the 6-digit code sent to ${pendingEmail || email}.`
      : isForgot
        ? 'Enter your registered email and we will send a reset code.'
        : isReset
          ? `Enter the reset code sent to ${pendingEmail || email}, then set a new password.`
          : 'Enter your credentials to continue to the inventory system.';

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setOtp('');
    setPassword('');
    setNewPassword('');
    setShowPassword(false);

    if (nextMode === 'login') {
      setPendingEmail('');
    }

    if (nextMode === 'register') {
      setPendingEmail('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (isRegister) {
        const success = await requestRegisterOtp({ fullName, email, password, role });
        if (success) {
          setPendingEmail(email.trim().toLowerCase());
          setOtp('');
          setMode('verify-register');
        }
      } else if (isVerifyRegister) {
        const success = await verifyRegisterOtp({ email: pendingEmail || email, otp });
        if (success) {
          setPassword('');
          setOtp('');
        }
      } else if (isForgot) {
        const success = await requestPasswordResetOtp({ email });
        if (success) {
          setPendingEmail(email.trim().toLowerCase());
          setOtp('');
          setNewPassword('');
          setMode('reset');
        }
      } else if (isReset) {
        const success = await resetPassword({
          email: pendingEmail || email,
          otp,
          newPassword,
        });

        if (success) {
          setMode('login');
          setPassword('');
          setNewPassword('');
          setOtp('');
        }
      } else {
        const success = await login(email, password);
        if (success) setPassword('');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resendRegisterOtp() {
    setIsSubmitting(true);
    try {
      const success = await requestRegisterOtp({ fullName, email: pendingEmail || email, password, role });
      if (success) setOtp('');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resendResetOtp() {
    setIsSubmitting(true);
    try {
      const success = await requestPasswordResetOtp({ email: pendingEmail || email });
      if (success) setOtp('');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-orange-50 via-white to-orange-100 text-slate-900 transition-colors duration-300 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(249,115,22,0.20),_transparent_34%),radial-gradient(circle_at_bottom_right,_rgba(251,146,60,0.18),_transparent_32%)] dark:bg-[radial-gradient(circle_at_top_left,_rgba(249,115,22,0.25),_transparent_34%),radial-gradient(circle_at_bottom_right,_rgba(15,23,42,0.90),_transparent_36%)]" />
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-white/70 to-transparent dark:from-white/5" />

      <button
        type="button"
        onClick={toggleTheme}
        className="absolute right-5 top-5 z-20 inline-flex items-center gap-2 rounded-2xl border border-orange-100 bg-white/90 px-4 py-2 text-sm font-bold text-orange-700 shadow-lg shadow-orange-100 transition hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900/85 dark:text-orange-300 dark:shadow-black/20 dark:hover:bg-slate-800"
      >
        {isDark ? <Sun size={17} /> : <Moon size={17} />}
        <span className="hidden sm:inline">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
      </button>

      <main className="relative z-10 grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
        <section className="hidden flex-col justify-between p-10 xl:p-14 lg:flex">
          <div className="inline-flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/20">
              <Boxes size={25} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-orange-600 dark:text-orange-300">Computer Laboratory</p>
              <h1 className="text-2xl font-black tracking-tight">Inventory Control</h1>
            </div>
          </div>

          <div className="max-w-2xl space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-100 bg-white/80 px-4 py-2 text-sm text-orange-700 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/10 dark:text-orange-100">
              <Sparkles size={16} /> Email OTP verification is enabled
            </div>
            <div className="space-y-4">
              <h2 className="text-5xl font-black leading-[1.02] tracking-tight xl:text-6xl">
                Secure lab inventory access with Gmail verification.
              </h2>
              <p className="max-w-xl text-lg text-slate-600 dark:text-slate-300">
                Register authorized users, verify email ownership, recover forgotten passwords, and manage laboratory records in one dashboard.
              </p>
            </div>

            <div className="grid max-w-2xl grid-cols-3 gap-4">
              <Feature icon={<Database size={20} />} title="296" text="Imported records" />
              <Feature icon={<ClipboardCheck size={20} />} title="OTP" text="Email verified" />
              <Feature icon={<Wrench size={20} />} title="Reset" text="Forgot password" />
            </div>
          </div>

          <div className="max-w-2xl rounded-3xl border border-orange-100 bg-white/80 p-5 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/10">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Demo admin account: <span className="font-semibold text-slate-950 dark:text-white">admin@lab.local</span> / <span className="font-semibold text-slate-950 dark:text-white">admin123</span>
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use a Gmail App Password in the backend .env to send OTP emails.
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-md">
            <div className="mb-8 text-center lg:hidden">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/20">
                <Boxes size={28} />
              </div>
              <h1 className="mt-4 text-2xl font-black">Lab Inventory System</h1>
              <p className="text-sm text-slate-500 dark:text-slate-300">Login or register before accessing inventory records.</p>
            </div>

            <div className="rounded-[2rem] border border-orange-100 bg-white/95 p-6 text-slate-900 shadow-2xl shadow-orange-200/70 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-white dark:shadow-black/30 sm:p-7">
              <div className="grid grid-cols-2 rounded-2xl bg-orange-50 p-1 text-sm font-semibold dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 transition ${isLogin || isForgot || isReset ? 'bg-white text-orange-700 shadow-sm dark:bg-slate-950 dark:text-orange-300' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'}`}
                >
                  <LogIn size={16} /> Login
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 transition ${isRegister || isVerifyRegister ? 'bg-white text-orange-700 shadow-sm dark:bg-slate-950 dark:text-orange-300' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'}`}
                >
                  <UserPlus size={16} /> Register
                </button>
              </div>

              <div className="mb-5 mt-6">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-orange-600 dark:text-orange-300">Authorized Access</p>
                <h2 className="mt-1 text-2xl font-black">{formTitle}</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{formDescription}</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {isRegister && (
                  <Field label="Full Name" icon={<UserRound size={17} />}>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="form-input"
                      placeholder="e.g. Carlo Roberto M. Paul"
                      autoComplete="name"
                      required
                    />
                  </Field>
                )}

                {(isLogin || isRegister || isForgot) && (
                  <Field label="Email Address" icon={<Mail size={17} />}>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="form-input"
                      placeholder="name@example.com"
                      autoComplete="email"
                      required
                    />
                  </Field>
                )}

                {(isVerifyRegister || isReset) && (
                  <Field label="Email Address" icon={<Mail size={17} />}>
                    <input
                      type="email"
                      value={pendingEmail || email}
                      className="form-input"
                      disabled
                    />
                  </Field>
                )}

                {(isLogin || isRegister) && (
                  <Field label="Password" icon={<LockKeyhole size={17} />}>
                    <PasswordInput
                      value={password}
                      onChange={setPassword}
                      showPassword={showPassword}
                      setShowPassword={setShowPassword}
                      placeholder="Minimum 6 characters"
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                    />
                  </Field>
                )}

                {(isVerifyRegister || isReset) && (
                  <Field label="6-Digit OTP Code" icon={<KeyRound size={17} />}>
                    <input
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="form-input text-center text-xl font-black tracking-[0.35em]"
                      placeholder="000000"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                    />
                  </Field>
                )}

                {isReset && (
                  <Field label="New Password" icon={<LockKeyhole size={17} />}>
                    <PasswordInput
                      value={newPassword}
                      onChange={setNewPassword}
                      showPassword={showPassword}
                      setShowPassword={setShowPassword}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                    />
                  </Field>
                )}

                {isRegister && (
                  <Field label="User Role" icon={<ShieldCheck size={17} />}>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as LabUser['role'])}
                      className="form-input"
                    >
                      {roles.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                    </select>
                  </Field>
                )}

                {isLogin && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-sm font-bold text-orange-600 hover:text-orange-700 dark:text-orange-300"
                  >
                    Forgot password?
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 px-5 py-3 font-bold text-white shadow-lg shadow-orange-500/25 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Please wait...'
                    : isRegister
                      ? 'Send Email OTP'
                      : isVerifyRegister
                        ? 'Verify & Create Account'
                        : isForgot
                          ? 'Send Reset Code'
                          : isReset
                            ? 'Reset Password'
                            : 'Login to Inventory'}
                </button>
              </form>

              {(isVerifyRegister || isReset || isForgot) && (
                <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-slate-500 hover:text-orange-600 dark:text-slate-400 dark:hover:text-orange-300"
                  >
                    Back to login
                  </button>

                  {(isVerifyRegister || isReset) && (
                    <button
                      type="button"
                      onClick={isVerifyRegister ? resendRegisterOtp : resendResetOtp}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1 font-bold text-orange-600 hover:text-orange-700 disabled:opacity-60 dark:text-orange-300"
                    >
                      <RotateCcw size={14} />
                      Resend code
                    </button>
                  )}
                </div>
              )}

              <div className="mt-5 rounded-2xl border border-orange-100 bg-orange-50 p-4 text-xs text-orange-800 dark:border-orange-400/20 dark:bg-orange-400/10 dark:text-orange-200">
                <div className="flex items-start gap-2">
                  <BadgeCheck size={16} className="mt-0.5 shrink-0" />
                  <p>
                    Registration and forgot-password recovery now use OTP codes sent through the backend email service.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function PasswordInput({
  value,
  onChange,
  showPassword,
  setShowPassword,
  placeholder,
  autoComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (value: boolean | ((current: boolean) => boolean)) => void;
  placeholder: string;
  autoComplete: string;
}) {
  return (
    <div className="relative">
      <input
        type={showPassword ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="form-input pr-11"
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
      />
      <button
        type="button"
        onClick={() => setShowPassword((value) => !value)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-orange-600 dark:hover:text-orange-300"
        aria-label={showPassword ? 'Hide password' : 'Show password'}
      >
        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-orange-100 bg-white/75 p-4 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/10">
      <div className="text-orange-500 dark:text-orange-300">{icon}</div>
      <p className="mt-2 text-lg font-black">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{text}</p>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <span className="text-orange-500 dark:text-orange-300">{icon}</span> {label}
      </span>
      {children}
    </label>
  );
}
