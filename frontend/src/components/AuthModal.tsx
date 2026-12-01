import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  MailCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sensoryEngine } from '../utils/sensoryEngine';
import { HardwareButton } from './TactileControls';

type SelectedRole = 'STUDENT' | 'TEACHER';

interface AuthModalProps {
  isOpen?: boolean;
  embedded?: boolean;
  initialRole?: SelectedRole;
  onClose?: () => void;
  onSuccess: () => void;
}

const STUDENT_LEVELS = [
  'Middle School (Grades 6–8)',
  'High School / Secondary (Grades 9–10)',
  'Higher Secondary / Pre-Uni (Grades 11–12 / AP / IB / ISC / CBSE)',
  'Undergraduate (B.Tech / B.Sc. / Engineering)',
  'Self-Learner / Hobbyist',
];

const TEACHER_DEPARTMENTS = [
  'Classical Mechanics & Kinematics',
  'Electromagnetism & Circuits',
  'Optics & Wave Physics',
  'Thermodynamics & Fluid Mechanics',
  'Quantum & Modern Physics',
  'General Physics / STEM',
];

const TEACHING_LEVELS = [
  'K-12 / High School',
  'Undergraduate / University',
  'Coaching / Preparatory Institute',
  'Independent Educator / Content Creator',
];

const TITLE_PREFIXES = ['Prof.', 'Dr.', 'Mr.', 'Ms.', 'Mx.'];

const RFC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function computePasswordStrength(password: string): {
  label: 'Weak' | 'Fair' | 'Strong';
  score: number;
  color: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { label: 'Weak', score: 33, color: '#EF4444' };
  if (score === 2) return { label: 'Fair', score: 66, color: '#F59E0B' };
  return { label: 'Strong', score: 100, color: '#10B981' };
}

const StudentRoleSvg: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14" fill="none" aria-hidden="true">
    <ellipse
      cx="32"
      cy="34"
      rx="26"
      ry="10"
      transform="rotate(-24 32 34)"
      stroke="#38BDF8"
      strokeWidth="2"
      opacity="0.85"
    />
    <ellipse
      cx="32"
      cy="34"
      rx="26"
      ry="10"
      transform="rotate(24 32 34)"
      stroke="#6366F1"
      strokeWidth="2"
      opacity="0.75"
    />
    <polygon
      points="32,14 50,23 32,32 14,23"
      fill="#38BDF8"
      fillOpacity="0.24"
      stroke="#38BDF8"
      strokeWidth="2"
    />
    <path d="M22 27 V38 C22 42 42 42 42 38 V27" stroke="currentColor" strokeWidth="2" />
    <circle cx="52" cy="24" r="3" fill="#38BDF8" />
  </svg>
);

const TeacherRoleSvg: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14" fill="none" aria-hidden="true">
    <rect
      x="10"
      y="12"
      width="44"
      height="30"
      rx="4"
      fill="#F59E0B"
      fillOpacity="0.16"
      stroke="#F59E0B"
      strokeWidth="2"
    />
    <path d="M18 28 Q24 18 30 28 T42 28" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="26" y1="42" x2="20" y2="54" stroke="currentColor" strokeWidth="2" />
    <line x1="38" y1="42" x2="44" y2="54" stroke="currentColor" strokeWidth="2" />
    <circle
      cx="48"
      cy="18"
      r="5"
      fill="#10B981"
      fillOpacity="0.25"
      stroke="#10B981"
      strokeWidth="1.8"
    />
    <path
      d="M46 18 L47.5 19.5 L50.5 16.5"
      stroke="#10B981"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen = true,
  embedded = false,
  initialRole,
  onClose,
  onSuccess,
}) => {
  const {
    user,
    loginLocal,
    registerLocal,
    loginWithOAuth,
    requestPasswordReset,
    continueAsGuest,
    loginWithPasskey,
  } = useAuth();

  const [step, setStep] = useState<'role' | 'form'>(initialRole ? 'form' : 'role');
  const [selectedRole, setSelectedRole] = useState<SelectedRole>(initialRole ?? 'STUDENT');
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');

  // Sign-In fields
  const [email, setEmail] = useState(() => localStorage.getItem('ql_remember_workstation') ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberWorkstation, setRememberWorkstation] = useState(() =>
    Boolean(localStorage.getItem('ql_remember_workstation')),
  );
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  // Onboarding Profile fields
  const [fullName, setFullName] = useState('');
  const [titlePrefix, setTitlePrefix] = useState('Prof.');
  const [academicLevel, setAcademicLevel] = useState(STUDENT_LEVELS[2]);
  const [institution, setInstitution] = useState('');
  const [classInviteCode, setClassInviteCode] = useState('');
  const [department, setDepartment] = useState(TEACHER_DEPARTMENTS[0]);
  const [teachingLevel, setTeachingLevel] = useState(TEACHING_LEVELS[1]);

  // OAuth role-aware prompt
  const [oauthProvider, setOauthProvider] = useState<'google' | 'github' | null>(null);
  const [oauthEmail, setOauthEmail] = useState('');
  const [oauthName, setOauthName] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const savedPasskeyId = localStorage.getItem('ql_passkey_id');
  const strength = useMemo(() => computePasswordStrength(password), [password]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setForgotMode(false);
    setForgotMessage(null);
    if (initialRole) {
      setSelectedRole(initialRole);
      setStep('form');
    } else {
      setStep('role');
    }
  }, [isOpen, initialRole]);

  useEffect(() => {
    if (!isOpen || embedded || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, embedded, onClose]);

  if (!isOpen) return null;

  const isStudent = selectedRole === 'STUDENT';
  const roleAccent = isStudent ? '#38BDF8' : '#F59E0B';

  const handleSelectRole = (role: SelectedRole) => {
    sensoryEngine.playButtonClick();
    setSelectedRole(role);
    setError(null);
    setForgotMode(false);
    setForgotMessage(null);
    setStep('form');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!RFC_EMAIL_REGEX.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await loginLocal(email, password, rememberWorkstation);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Full Name must be at least 2 characters.');
      return;
    }
    if (!RFC_EMAIL_REGEX.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!isStudent && !institution.trim()) {
      setError('School / College / University Name is required for Educators.');
      return;
    }

    setBusy(true);
    try {
      await registerLocal({
        name: fullName.trim(),
        email: email.trim(),
        password,
        role: selectedRole,
        titlePrefix: isStudent ? undefined : titlePrefix,
        institution: institution.trim() || undefined,
        academicLevel: isStudent ? academicLevel : undefined,
        department: isStudent ? undefined : department,
        teachingLevel: isStudent ? undefined : teachingLevel,
        classInviteCode: isStudent ? classInviteCode.trim().toUpperCase() || undefined : undefined,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!RFC_EMAIL_REGEX.test(email.trim())) {
      setError('Enter your registered email address to dispatch reset instructions.');
      return;
    }
    setBusy(true);
    try {
      const msg = await requestPasswordReset(email.trim());
      setForgotMessage(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispatch reset link');
    } finally {
      setBusy(false);
    }
  };

  const handleOAuthConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthProvider) return;
    setError(null);
    setBusy(true);
    try {
      await loginWithOAuth(oauthProvider, oauthEmail, oauthName, selectedRole);
      setOauthProvider(null);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OAuth sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const cardBody = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="lab-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 shadow-2xl"
      style={{
        borderColor: step === 'form' ? `${roleAccent}80` : 'var(--border-subtle)',
      }}
    >
      {/* Modal Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          {step === 'form' && (
            <button
              type="button"
              onClick={() => {
                sensoryEngine.playButtonClick();
                setStep('role');
                setError(null);
                setForgotMode(false);
              }}
              className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono-tech border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" /> Change Role
            </button>
          )}
          <h2 className="font-display text-2xl font-bold tracking-tight">Welcome to QuantumLab</h2>
          <p className="text-xs opacity-75 mt-1">
            {step === 'role'
              ? 'Select your laboratory workspace role to continue'
              : user?.role === 'GUEST'
                ? 'Active Guest Session — signing in or registering merges your saved guest runs automatically.'
                : `Configured for ${isStudent ? 'Student' : 'Educator'} Physics Laboratory`}
          </p>
        </div>

        {!embedded && onClose && (
          <HardwareButton onClick={onClose} aria-label="Close Auth Modal">
            <X className="w-4 h-4" />
          </HardwareButton>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/10 text-xs font-mono-tech text-[var(--accent-secondary)]">
          {error}
        </div>
      )}

      {/* STEP 1: DUAL-ROLE SELECTOR HERO */}
      {step === 'role' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Student Card */}
            <button
              type="button"
              onClick={() => handleSelectRole('STUDENT')}
              className="group text-left p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/65 hover:border-[#38BDF8] hover:scale-[1.02] transition-all duration-200 cursor-pointer flex flex-col gap-3 shadow-md hover:shadow-[0_0_24px_rgba(56,189,248,0.22)]"
            >
              <div className="flex items-center justify-between">
                <StudentRoleSvg />
                <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-full bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/40">
                  STUDENT
                </span>
              </div>
              <div>
                <h3 className="font-display text-lg font-bold">I am a Student</h3>
                <p className="text-xs opacity-75 mt-1 leading-relaxed">
                  Run simulations, log lab observations, save experiment presets, and join classroom
                  assignments.
                </p>
              </div>
            </button>

            {/* Teacher / Educator Card */}
            <button
              type="button"
              onClick={() => handleSelectRole('TEACHER')}
              className="group text-left p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/65 hover:border-[#F59E0B] hover:scale-[1.02] transition-all duration-200 cursor-pointer flex flex-col gap-3 shadow-md hover:shadow-[0_0_24px_rgba(245,158,11,0.22)]"
            >
              <div className="flex items-center justify-between">
                <TeacherRoleSvg />
                <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40">
                  EDUCATOR
                </span>
              </div>
              <div>
                <h3 className="font-display text-lg font-bold">I am a Teacher</h3>
                <p className="text-xs opacity-75 mt-1 leading-relaxed">
                  Create virtual lab rooms, assign experiments, monitor student telemetry, and
                  export lab reports.
                </p>
              </div>
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tech opacity-65">
              Quick Demo: student@quantumlab.edu / teacher@quantumlab.edu
            </span>
            <HardwareButton
              onClick={async () => {
                setBusy(true);
                try {
                  await continueAsGuest();
                  onSuccess();
                } finally {
                  setBusy(false);
                }
              }}
            >
              <UserRound className="w-3.5 h-3.5" /> Continue as Guest (Local Session Only)
            </HardwareButton>
          </div>
        </div>
      )}

      {/* STEP 2: SIGN IN / CREATE ACCOUNT */}
      {step === 'form' && (
        <div className="flex flex-col gap-4">
          {/* Segmented Tab Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                sensoryEngine.playButtonClick();
                setTab('signin');
                setForgotMode(false);
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-mono-tech font-semibold transition-all cursor-pointer ${
                tab === 'signin'
                  ? 'bg-[var(--bg-hardware)] shadow-[var(--shadow-raised)] text-[var(--text-primary)]'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                sensoryEngine.playButtonClick();
                setTab('signup');
                setForgotMode(false);
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-mono-tech font-semibold transition-all cursor-pointer ${
                tab === 'signup'
                  ? 'bg-[var(--bg-hardware)] shadow-[var(--shadow-raised)] text-[var(--text-primary)]'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              Create Account (Sign Up)
            </button>
          </div>

          {/* SIGN IN TAB */}
          {tab === 'signin' && !forgotMode && (
            <form onSubmit={handleSignIn} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-80 font-medium">Email Address</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder={isStudent ? 'student@quantumlab.edu' : 'teacher@quantumlab.edu'}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-80 font-medium">Password</span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full px-3 py-2 pr-10 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-65 hover:opacity-100 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberWorkstation}
                    onChange={(e) => setRememberWorkstation(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span className="opacity-80">Remember this workstation</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setForgotMessage(null);
                    setError(null);
                  }}
                  className="text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              <HardwareButton
                type="submit"
                variant="primary"
                disabled={busy}
                style={{ borderColor: roleAccent }}
              >
                <KeyRound className="w-4 h-4" />
                {isStudent ? 'Enter Lab as Student' : 'Enter Lab as Educator'}
              </HardwareButton>

              <div className="relative py-2 flex items-center">
                <div className="flex-grow border-t border-[var(--border-subtle)]" />
                <span className="mx-3 font-mono-tech text-[10px] opacity-60">OR CONTINUE WITH</span>
                <div className="flex-grow border-t border-[var(--border-subtle)]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <HardwareButton
                  disabled={busy}
                  onClick={() => {
                    setOauthProvider('google');
                    setOauthEmail(
                      isStudent ? 'alex.student@gmail.com' : 'elena.educator@university.edu',
                    );
                    setOauthName(isStudent ? 'Alex Mercer (Google)' : 'Prof. Elena (Google)');
                  }}
                >
                  Continue with Google
                </HardwareButton>
                <HardwareButton
                  disabled={busy}
                  onClick={() => {
                    setOauthProvider('github');
                    setOauthEmail(
                      isStudent ? 'alex.student@gmail.com' : 'elena.educator@university.edu',
                    );
                    setOauthName(isStudent ? 'Alex Mercer (GitHub)' : 'Prof. Elena (GitHub)');
                  }}
                >
                  Continue with GitHub
                </HardwareButton>
              </div>

              {oauthProvider && (
                <div className="p-3 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-hardware-deep)]/75 flex flex-col gap-2">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)]">
                    {oauthProvider} OAuth • Role: {selectedRole}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={oauthName}
                      onChange={(e) => setOauthName(e.target.value)}
                      placeholder="Display Name"
                      className="px-2.5 py-1.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs"
                    />
                    <input
                      type="email"
                      value={oauthEmail}
                      onChange={(e) => setOauthEmail(e.target.value)}
                      placeholder="Verified Email"
                      className="px-2.5 py-1.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <HardwareButton onClick={() => setOauthProvider(null)}>Cancel</HardwareButton>
                    <HardwareButton variant="primary" disabled={busy} onClick={handleOAuthConfirm}>
                      Authorize {oauthProvider}
                    </HardwareButton>
                  </div>
                </div>
              )}

              {/* Quick Demo + Passkey + Guest Footer */}
              <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <HardwareButton
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await loginLocal(
                          isStudent ? 'student@quantumlab.edu' : 'teacher@quantumlab.edu',
                          isStudent ? 'QuantumStudent!1' : 'QuantumTeacher!1',
                        );
                        onSuccess();
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Demo {isStudent ? 'Student' : 'Teacher'}
                  </HardwareButton>
                  {savedPasskeyId && (
                    <HardwareButton
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await loginWithPasskey(savedPasskeyId);
                          onSuccess();
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Fingerprint className="w-3.5 h-3.5" /> Passkey
                    </HardwareButton>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await continueAsGuest();
                      onSuccess();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="text-xs opacity-75 hover:opacity-100 underline cursor-pointer"
                >
                  Continue as Guest (Local Session Only)
                </button>
              </div>
            </form>
          )}

          {/* INLINE FORGOT PASSWORD DISPATCH */}
          {tab === 'signin' && forgotMode && (
            <form onSubmit={handleForgotDispatch} className="flex flex-col gap-3">
              <div className="p-3 rounded-lg bg-[var(--bg-hardware-deep)]/70 border border-[var(--border-subtle)] text-xs">
                Enter your account email and we will dispatch a laboratory password reset link.
              </div>
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-80">Email Address</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                />
              </label>
              {forgotMessage && (
                <div className="p-2.5 rounded-lg border border-[#10B981]/50 bg-[#10B981]/10 text-xs text-[#10B981] flex items-center gap-2">
                  <MailCheck className="w-4 h-4 shrink-0" />
                  <span>{forgotMessage}</span>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <HardwareButton onClick={() => setForgotMode(false)}>
                  Back to Sign In
                </HardwareButton>
                <HardwareButton type="submit" variant="primary" disabled={busy}>
                  Send Reset Link
                </HardwareButton>
              </div>
            </form>
          )}

          {/* SIGN UP TAB (STUDENT OR TEACHER) */}
          {tab === 'signup' && (
            <form onSubmit={handleSignUp} className="flex flex-col gap-3">
              {isStudent ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Full Name *</span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        minLength={2}
                        placeholder="Alex Mercer"
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Email Address *</span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="alex@school.edu"
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Password (min 8 chars) *</span>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={8}
                          className="w-full px-3 py-2 pr-9 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-65 cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Confirm Password *</span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                      />
                    </label>
                  </div>

                  {/* Real-time Password Strength Meter */}
                  {password.length > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-hardware-deep)] overflow-hidden">
                        <div
                          className="h-full transition-all duration-200"
                          style={{ width: `${strength.score}%`, backgroundColor: strength.color }}
                        />
                      </div>
                      <span
                        className="font-mono-tech text-[10px]"
                        style={{ color: strength.color }}
                      >
                        {strength.label}
                      </span>
                    </div>
                  )}

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="opacity-80 font-medium">Academic Level / Grade *</span>
                    <select
                      value={academicLevel}
                      onChange={(e) => setAcademicLevel(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
                    >
                      {STUDENT_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">
                        Institution / School (Optional)
                      </span>
                      <input
                        type="text"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        placeholder="e.g., Techno India University / High School"
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Class Invite Code (Optional)</span>
                      <input
                        type="text"
                        value={classInviteCode}
                        onChange={(e) => setClassInviteCode(e.target.value.toUpperCase())}
                        placeholder="QLAB-42 or QL-XXXX"
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs font-mono-tech uppercase"
                      />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <label className="sm:col-span-3 flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Title *</span>
                      <select
                        value={titlePrefix}
                        onChange={(e) => setTitlePrefix(e.target.value)}
                        className="px-2.5 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
                      >
                        {TITLE_PREFIXES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="sm:col-span-9 flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Full Name *</span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        minLength={2}
                        placeholder="Elena Vance"
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="opacity-80 font-medium">Institutional / Work Email *</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="elena.vance@university.edu"
                      className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                    />
                    <span className="text-[11px] opacity-65">
                      Use your school or university email for faster educator verification.
                    </span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Password (min 8 chars) *</span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Confirm Password *</span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
                      />
                    </label>
                  </div>

                  {password.length > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-hardware-deep)] overflow-hidden">
                        <div
                          className="h-full transition-all duration-200"
                          style={{ width: `${strength.score}%`, backgroundColor: strength.color }}
                        />
                      </div>
                      <span
                        className="font-mono-tech text-[10px]"
                        style={{ color: strength.color }}
                      >
                        {strength.label}
                      </span>
                    </div>
                  )}

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="opacity-80 font-medium">
                      School / College / University Name *
                    </span>
                    <input
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      required
                      placeholder="MIT / Delhi Technological University"
                      className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Subject Specialization *</span>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
                      >
                        {TEACHER_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="opacity-80 font-medium">Teaching Level *</span>
                      <select
                        value={teachingLevel}
                        onChange={(e) => setTeachingLevel(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
                      >
                        {TEACHING_LEVELS.map((tl) => (
                          <option key={tl} value={tl}>
                            {tl}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </>
              )}

              <HardwareButton
                type="submit"
                variant="primary"
                disabled={busy}
                style={{ borderColor: roleAccent }}
                className="mt-1"
              >
                <Check className="w-4 h-4" />
                {isStudent ? 'Create Student Lab Account' : 'Create Educator Lab Account'}
              </HardwareButton>
            </form>
          )}
        </div>
      )}
    </div>
  );

  if (embedded) {
    return <div className="my-4 flex justify-center">{cardBody}</div>;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="QuantumLab Authentication"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl">
        {cardBody}
      </div>
    </div>
  );
};
