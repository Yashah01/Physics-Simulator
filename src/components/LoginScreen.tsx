import React, { useState } from 'react';
import { Fingerprint, KeyRound, LogIn, ShieldCheck, UserPlus, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { HardwareButton } from './TactileControls';

interface LoginScreenProps {
  onSuccess: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  const { user, loginLocal, registerLocal, loginWithOAuth, continueAsGuest, loginWithPasskey } =
    useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [oauthPromptProvider, setOauthPromptProvider] = useState<
    'google' | 'github' | 'facebook' | null
  >(null);
  const [oauthEmail, setOauthEmail] = useState('physicist@quantumlab.edu');
  const [oauthName, setOauthName] = useState('OAuth Researcher');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const savedPasskeyId = localStorage.getItem('ql_passkey_id');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginLocal(email, password);
      } else {
        await registerLocal(name, email, password, role);
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleOAuthConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthPromptProvider) return;
    setError(null);
    setBusy(true);
    try {
      await loginWithOAuth(oauthPromptProvider, oauthEmail, oauthName);
      setOauthPromptProvider(null);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OAuth sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto my-6 lab-panel p-6 flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            QuantumLab Access Control
          </h2>
          <p className="text-xs opacity-75 mt-1">
            {user?.role === 'GUEST'
              ? 'Active Guest Session detected — signing in will merge all your saved guest runs automatically.'
              : 'Authenticate with OAuth, Email/Password, Hardware Passkey, or Guest Session.'}
          </p>
        </div>
        <ShieldCheck className="w-7 h-7 text-[var(--accent-primary)] shrink-0" />
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/10 text-xs font-mono-tech text-[var(--accent-secondary)]">
          {error}
        </div>
      )}

      {/* OAuth Providers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <HardwareButton
          disabled={busy}
          onClick={() => {
            setOauthPromptProvider('google');
            setOauthEmail('alex.mercer@gmail.com');
            setOauthName('Alex Mercer (Google)');
          }}
        >
          Continue with Google
        </HardwareButton>
        <HardwareButton
          disabled={busy}
          onClick={() => {
            setOauthPromptProvider('github');
            setOauthEmail('alex.mercer@gmail.com');
            setOauthName('Alex Mercer (GitHub)');
          }}
        >
          Continue with GitHub
        </HardwareButton>
        <HardwareButton
          disabled={busy}
          onClick={() => {
            setOauthPromptProvider('facebook');
            setOauthEmail('physicist@meta-lab.org');
            setOauthName('Lab Researcher (FB)');
          }}
        >
          Continue with Facebook
        </HardwareButton>
      </div>

      {oauthPromptProvider && (
        <form
          onSubmit={handleOAuthConfirm}
          className="p-3.5 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-hardware-deep)]/70 flex flex-col gap-2.5"
        >
          <div className="text-xs font-mono-tech text-[var(--accent-primary)] uppercase">
            {oauthPromptProvider} OAuth Identity Verification & Email Linking
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={oauthName}
              onChange={(e) => setOauthName(e.target.value)}
              placeholder="Display Name"
              className="px-3 py-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs"
              required
            />
            <input
              type="email"
              value={oauthEmail}
              onChange={(e) => setOauthEmail(e.target.value)}
              placeholder="Verified Email (links existing accounts)"
              className="px-3 py-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <HardwareButton onClick={() => setOauthPromptProvider(null)}>Cancel</HardwareButton>
            <HardwareButton type="submit" variant="primary" disabled={busy}>
              Complete {oauthPromptProvider} Sign-In
            </HardwareButton>
          </div>
        </form>
      )}

      {/* Email / Password Tabs */}
      <div className="flex gap-2">
        <HardwareButton
          active={mode === 'login'}
          onClick={() => setMode('login')}
          className="flex-1"
        >
          <LogIn className="w-3.5 h-3.5" /> Sign In
        </HardwareButton>
        <HardwareButton
          active={mode === 'register'}
          onClick={() => setMode('register')}
          className="flex-1"
        >
          <UserPlus className="w-3.5 h-3.5" /> Create Account
        </HardwareButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {mode === 'register' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="opacity-75">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Dr. Ada Lovelace"
                className="px-3 py-2 rounded-md bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="opacity-75">Account Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'STUDENT' | 'TEACHER')}
                className="px-3 py-2 rounded-md bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
              >
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher / Instructor</option>
              </select>
            </label>
          </div>
        )}

        <label className="flex flex-col gap-1 text-xs">
          <span className="opacity-75">Email Address</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="student@quantumlab.edu"
            className="px-3 py-2 rounded-md bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="opacity-75">Password (min 8 chars)</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            placeholder="••••••••"
            className="px-3 py-2 rounded-md bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
          />
        </label>

        <HardwareButton type="submit" variant="primary" disabled={busy} className="mt-1">
          <KeyRound className="w-4 h-4" />
          {mode === 'login' ? 'Authenticate & Merge Guest Data' : 'Register Permanent Lab Account'}
        </HardwareButton>
      </form>

      {/* Quick Demo Presets + Passkey + Guest */}
      <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-2.5">
        <div className="text-[11px] font-mono-tech uppercase opacity-65">
          Instant Seeded Lab Accounts & Anonymous Guest Mode
        </div>
        <div className="flex flex-wrap gap-2">
          <HardwareButton
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await loginLocal('student@quantumlab.edu', 'QuantumStudent!1');
                onSuccess();
              } finally {
                setBusy(false);
              }
            }}
          >
            Demo Student
          </HardwareButton>
          <HardwareButton
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await loginLocal('teacher@quantumlab.edu', 'QuantumTeacher!1');
                onSuccess();
              } finally {
                setBusy(false);
              }
            }}
          >
            Demo Teacher
          </HardwareButton>
          <HardwareButton
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await loginLocal('admin@quantumlab.edu', 'QuantumAdmin!1');
                onSuccess();
              } finally {
                setBusy(false);
              }
            }}
          >
            Demo Admin
          </HardwareButton>
          {savedPasskeyId && (
            <HardwareButton
              variant="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await loginWithPasskey(savedPasskeyId);
                  onSuccess();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Passkey login failed');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Fingerprint className="w-3.5 h-3.5" /> Passkey Sign-In
            </HardwareButton>
          )}
          <HardwareButton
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
          >
            <UserRound className="w-3.5 h-3.5" /> Continue as Guest
          </HardwareButton>
        </div>
      </div>
    </div>
  );
};
