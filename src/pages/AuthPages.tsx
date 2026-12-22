import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { GoogleLogoIcon } from '../components/ui/GoogleLogoIcon';

/**
 * Abstract Digital Network Mesh SVG matching Android `TechNetworkMeshCanvas` in `LoginScreen.kt`.
 */
const TechNetworkMeshSvg: React.FC = () => {
  const nodes: [number, number][] = [
    [84, 8],
    [98, 16],
    [72, 22],
    [90, 28],
    [78, 38],
    [96, 44],
    [65, 50],
    [85, 56],
    [95, 66],
    [74, 72],
    [88, 82],
    [98, 90],
  ];
  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
    [2, 4],
    [3, 4],
    [3, 5],
    [4, 6],
    [4, 7],
    [5, 7],
    [5, 8],
    [6, 7],
    [6, 9],
    [7, 8],
    [7, 10],
    [8, 11],
    [9, 10],
    [10, 11],
  ];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {edges.map(([a, b], i) => (
        <line
          key={i}
          x1={nodes[a][0]}
          y1={nodes[a][1]}
          x2={nodes[b][0]}
          y2={nodes[b][1]}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="0.25"
        />
      ))}
      {nodes.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="1.4" fill="rgba(255,255,255,0.04)" />
          <circle
            cx={x}
            cy={y}
            r={i === 4 || i === 7 ? '0.85' : '0.55'}
            fill={
              i === 4 || i === 7
                ? 'rgba(211,47,47,0.45)'
                : 'rgba(255,255,255,0.16)'
            }
          />
        </g>
      ))}
    </svg>
  );
};

const AuthBackdropShell: React.FC<{
  title: string;
  subtitle: string;
  onBack: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, onBack, children }) => (
  <div className="relative flex min-h-[100dvh] w-full flex-col overflow-hidden bg-white text-[#09090B] dark:bg-[#000000] dark:text-white">
    <div className="pointer-events-none absolute inset-0 hidden dark:block">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at -10% 105%, rgba(153,27,27,0.32), transparent 58%), radial-gradient(circle at 110% -10%, rgba(220,38,38,0.12), transparent 55%)',
        }}
      />
      <TechNetworkMeshSvg />
    </div>

    <div className="relative z-10 flex items-center px-4 pt-4 safe-top">
      <button
        type="button"
        aria-label="Back"
        onClick={onBack}
        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] transition hover:bg-[#F1F5F9] dark:border-white/12 dark:bg-[#141419] dark:text-white dark:hover:bg-[#1E1E26]"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
    </div>

    <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-6">
      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_18px_48px_rgba(15,23,42,0.08)] sm:p-7 dark:border-white/10 dark:bg-[#08080A] dark:shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        <div className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-2xl border border-white/15 bg-[#08080A] p-3 shadow-md">
          <img
            src="/assets/ic_mt_monogram.png"
            alt="Miles TECH"
            className="h-full w-full object-contain"
          />
        </div>

        <h1 className="mt-5 text-center text-2xl font-extrabold tracking-tight text-[#09090B] dark:text-white">
          {title}
        </h1>
        <p className="mt-1.5 text-center text-sm text-[#475569] dark:text-zinc-400">
          {subtitle}
        </p>

        <div className="mt-6">{children}</div>
      </div>
    </div>
  </div>
);

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/';
  const {
    language,
    isFirebaseLive,
    signInWithEmail,
    signInWithGoogle,
  } = useStore();
  const s = getStrings(language);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signInWithEmail(email, password);
    setLoading(false);
    if (res.ok) {
      navigate(redirectTo, { replace: true });
    } else {
      setError(res.error ?? 'Sign in failed');
    }
  };

  return (
    <AuthBackdropShell
      title="Welcome Back"
      subtitle={s.appSlogan}
      onBack={() => navigate(-1)}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#18181B] dark:text-zinc-200">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-zinc-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none transition focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#18181B] dark:text-zinc-200">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-zinc-400" />
            <input
              type={showPass ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-11 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none transition focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
            />
            <button
              type="button"
              aria-label={showPass ? 'Hide password' : 'Show password'}
              onClick={() => setShowPass((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#64748B] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:text-[#E8262B]"
            >
              {showPass ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
          <div className="mt-1.5 flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#DC2626] hover:underline dark:text-[#E8262B]"
            >
              Forgot Password?
            </Link>
          </div>
        </div>

        {error && (
          <p className="text-center text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
            {error}
          </p>
        )}

        <MilesTechButton
          type="submit"
          fullWidth
          pill
          size="lg"
          isLoading={loading}
        >
          Sign In
        </MilesTechButton>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#E2E8F0] dark:bg-white/10" />
        <span className="text-xs font-semibold tracking-widest text-[#64748B] dark:text-zinc-500">
          OR CONTINUE WITH
        </span>
        <div className="h-px flex-1 bg-[#E2E8F0] dark:bg-white/10" />
      </div>

      <button
        type="button"
        onClick={async () => {
          const res = await signInWithGoogle();
          if (res.ok) navigate(redirectTo, { replace: true });
          else setError(res.error ?? 'Google sign-in failed');
        }}
        className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-semibold text-[#09090B] transition hover:bg-[#F1F5F9] dark:border-white/12 dark:bg-[#141419] dark:text-white dark:hover:bg-[#1E1E26]"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          <GoogleLogoIcon className="h-3.5 w-3.5" />
        </span>
        <span>Continue with Google</span>
      </button>

      {!isFirebaseLive && (
        <div className="mt-4 rounded-2xl border border-[#DC2626]/30 bg-[#FEF2F2] p-3 text-center text-xs text-[#991B1B] dark:border-[#DC2626]/40 dark:bg-[#DC2626]/10 dark:text-zinc-200">
          Firebase Auth is not configured yet. Add your <code>VITE_FIREBASE_*</code>{' '}
          environment variables to enable sign-in.
        </div>
      )}

      <div className="mt-5 text-center text-sm text-[#475569] dark:text-zinc-400">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="font-bold text-[#DC2626] hover:underline dark:text-[#E8262B]">
          Sign Up
        </Link>
      </div>

      <button
        type="button"
        onClick={() => navigate('/')}
        className="mt-2 w-full cursor-pointer py-2 text-center text-xs font-medium text-[#64748B] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white"
      >
        Continue as Guest
      </button>
    </AuthBackdropShell>
  );
};

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { signUpWithEmail } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signUpWithEmail(name, email, password);
    setLoading(false);
    if (res.ok) navigate('/', { replace: true });
    else setError(res.error ?? 'Registration failed');
  };

  return (
    <AuthBackdropShell
      title="Create Account"
      subtitle="Join Miles TECH for faster checkout & live order tracking"
      onBack={() => navigate(-1)}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#18181B] dark:text-zinc-200">
            Full Name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-zinc-400" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#18181B] dark:text-zinc-200">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-zinc-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#18181B] dark:text-zinc-200">
            Password (min 6 chars)
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-zinc-400" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
            />
          </div>
        </div>

        {error && (
          <p className="text-center text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
            {error}
          </p>
        )}

        <MilesTechButton
          type="submit"
          fullWidth
          pill
          size="lg"
          isLoading={loading}
        >
          Create Account
        </MilesTechButton>
      </form>

      <div className="mt-5 text-center text-sm text-[#475569] dark:text-zinc-400">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-[#DC2626] hover:underline dark:text-[#E8262B]">
          Sign In
        </Link>
      </div>
    </AuthBackdropShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { sendPasswordReset, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await sendPasswordReset(email);
    if (res.ok) {
      setSent(true);
      setError(null);
      showToast('Password reset link sent to your email.');
    } else {
      setError(res.error ?? 'Failed to send reset link');
    }
  };

  return (
    <AuthBackdropShell
      title="Reset Password"
      subtitle="Enter your email address to receive a password reset link"
      onBack={() => navigate(-1)}
    >
      {sent ? (
        <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center dark:border-white/10 dark:bg-[#141419]">
          <p className="text-sm font-semibold text-[#09090B] dark:text-white">
            Reset instructions sent to <span className="text-[#DC2626] dark:text-[#E8262B]">{email}</span>
          </p>
          <MilesTechButton fullWidth pill onClick={() => navigate('/login')}>
            Back to Sign In
          </MilesTechButton>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#18181B] dark:text-zinc-200">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
            />
          </div>
          {error && (
            <p className="text-center text-xs font-semibold text-[#FF5252]">
              {error}
            </p>
          )}
          <MilesTechButton type="submit" fullWidth pill size="lg">
            Send Reset Link
          </MilesTechButton>
        </form>
      )}
    </AuthBackdropShell>
  );
};
