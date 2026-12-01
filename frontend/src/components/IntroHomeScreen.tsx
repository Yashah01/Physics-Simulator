import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Cpu,
  GraduationCap,
  Keyboard,
  Layers,
  Moon,
  Presentation,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLabTheme } from '../context/ThemeContext';
import { EXPERIMENTS_CATALOG, findExperimentByIdOrSlug } from '../data/experimentsCatalog';
import type { ExperimentBlueprint } from '../types/experiment';
import { sensoryEngine } from '../utils/sensoryEngine';
import { ExperimentRoulette } from './ExperimentRoulette';
import { HeroFieldCanvas } from './HeroFieldCanvas';
import { ThemeBreakerSwitch } from './TactileControls';

interface IntroHomeScreenProps {
  activeExperiment: ExperimentBlueprint;
  onSelectExperiment: (exp: ExperimentBlueprint) => void;
  onPreloadLab?: () => void;
  onEnterLab: (presetExperiment?: ExperimentBlueprint) => void;
  onEnterClassrooms: () => void;
  onOpenAuth: (initialRole?: 'STUDENT' | 'TEACHER') => void;
  skipIntroNextTime: boolean;
  onToggleSkipIntro: (skip: boolean) => void;
  modalOpen?: boolean;
}

const TRANSITION_MS = 420;

interface QuickPreset {
  id: string;
  label: string;
  accent: string;
  experiment: ExperimentBlueprint;
}

interface DomainShowcaseCard {
  id: string;
  domain: string;
  description: string;
  experiment: ExperimentBlueprint;
  accent: string;
  diagram: 'mechanics' | 'waves' | 'quantum';
}

const KEYBOARD_SHORTCUTS = [
  { keys: '← / →', action: 'Step backward or forward in the Experiment Roulette' },
  { keys: '↑ / ↓', action: 'Fine-tune focused tactile hardware dials and knobs' },
  { keys: 'Wheel', action: 'Coast horizontally across all 100 simulation cards' },
  { keys: 'Esc', action: 'Close active authentication, blueprint, or overlay dialog' },
];

const MechanicsDiagramSvg: React.FC = () => (
  <svg viewBox="0 0 220 96" className="w-full h-24" fill="none" aria-hidden="true">
    <line
      x1="16"
      y1="80"
      x2="204"
      y2="80"
      stroke="currentColor"
      strokeOpacity="0.22"
      strokeWidth="1.5"
    />
    <path
      d="M 28 78 Q 108 4 192 78"
      stroke="#38BDF8"
      strokeWidth="2.2"
      strokeDasharray="5 4"
      className="intro-svg-dash"
    />
    <line x1="28" y1="78" x2="62" y2="42" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
    <polygon points="64,40 55,41 61,48" fill="#F59E0B" />
    <line
      x1="108"
      y1="41"
      x2="108"
      y2="66"
      stroke="#FF3366"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle
      cx="108"
      cy="41"
      r="6"
      fill="#38BDF8"
      fillOpacity="0.25"
      stroke="#38BDF8"
      strokeWidth="2"
    />
    <circle cx="152" cy="52" r="4.5" fill="#F59E0B" className="intro-svg-float" />
  </svg>
);

const WavesDiagramSvg: React.FC = () => (
  <svg viewBox="0 0 220 96" className="w-full h-24" fill="none" aria-hidden="true">
    <line
      x1="16"
      y1="48"
      x2="204"
      y2="48"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="1.2"
    />
    <path
      d="M 16 48 Q 39 14, 62 48 T 108 48 T 154 48 T 200 48"
      stroke="#818CF8"
      strokeWidth="2.2"
      fill="none"
      className="intro-svg-wave"
    />
    <path
      d="M 16 48 Q 39 74, 62 48 T 108 48 T 154 48 T 200 48"
      stroke="#00E5FF"
      strokeWidth="1.8"
      strokeOpacity="0.7"
      fill="none"
    />
    <circle cx="62" cy="48" r="3.5" fill="#00E5FF" />
    <circle cx="108" cy="48" r="3.5" fill="#818CF8" />
    <circle cx="154" cy="48" r="3.5" fill="#00E5FF" />
  </svg>
);

const QuantumDiagramSvg: React.FC = () => (
  <svg viewBox="0 0 220 96" className="w-full h-24" fill="none" aria-hidden="true">
    <g transform="translate(110 48)">
      <circle cx="0" cy="0" r="32" stroke="#38BDF8" strokeOpacity="0.28" strokeDasharray="3 3" />
      <ellipse
        cx="0"
        cy="0"
        rx="46"
        ry="16"
        transform="rotate(-24)"
        stroke="#38BDF8"
        strokeWidth="1.8"
        strokeOpacity="0.82"
      />
      <ellipse
        cx="0"
        cy="0"
        rx="46"
        ry="16"
        transform="rotate(24)"
        stroke="#818CF8"
        strokeWidth="1.8"
        strokeOpacity="0.82"
      />
      <circle cx="0" cy="0" r="6" fill="#F59E0B" />
      <g className="intro-svg-orbit">
        <circle cx="42" cy="0" r="3.8" fill="#00E5FF" />
      </g>
    </g>
  </svg>
);

/**
 * Full-bleed interactive Hero experience and below-the-fold Showcase for QuantumLab.
 */
export const IntroHomeScreen: React.FC<IntroHomeScreenProps> = ({
  activeExperiment,
  onSelectExperiment,
  onPreloadLab,
  onEnterLab,
  onEnterClassrooms,
  onOpenAuth,
  skipIntroNextTime,
  onToggleSkipIntro,
  modalOpen = false,
}) => {
  const { user, resetGuestSession } = useAuth();
  const { isLight, toggleTheme } = useLabTheme();

  const [exiting, setExiting] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [magneticOffset, setMagneticOffset] = useState({ x: 0, y: 0 });
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShortcutsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcutsOpen]);

  const projectileExp = findExperimentByIdOrSlug('exp-006') ?? EXPERIMENTS_CATALOG[0];
  const pendulumExp = findExperimentByIdOrSlug('exp-001') ?? EXPERIMENTS_CATALOG[0];
  const quantumExp = findExperimentByIdOrSlug('exp-081') ?? EXPERIMENTS_CATALOG[0];
  const opticsExp = findExperimentByIdOrSlug('exp-058') ?? EXPERIMENTS_CATALOG[0];

  const quickPresets: QuickPreset[] = [
    {
      id: 'projectile',
      label: 'Try Projectile Motion',
      accent: '#38BDF8',
      experiment: projectileExp,
    },
    {
      id: 'pendulum',
      label: 'Pendulum Wave',
      accent: '#818CF8',
      experiment: pendulumExp,
    },
    {
      id: 'quantum',
      label: 'Quantum Orbitals',
      accent: '#00E5FF',
      experiment: quantumExp,
    },
  ];

  const domainCards: DomainShowcaseCard[] = [
    {
      id: 'mechanics',
      domain: 'Classical Mechanics',
      description: 'Projectile trajectories, collisions, and spring-damper systems.',
      experiment: projectileExp,
      accent: '#38BDF8',
      diagram: 'mechanics',
    },
    {
      id: 'waves-optics',
      domain: 'Waves & Optics',
      description: "Interference patterns, Snell's law refraction, and harmonic oscillators.",
      experiment: opticsExp,
      accent: '#818CF8',
      diagram: 'waves',
    },
    {
      id: 'em-quantum',
      domain: 'Electromagnetism & Quantum',
      description: 'Electric field vectors, circuit dynamics, and orbital probability clouds.',
      experiment: quantumExp,
      accent: '#00E5FF',
      diagram: 'quantum',
    },
  ];

  const triggerLabTransition = (preset?: ExperimentBlueprint) => {
    if (exiting) return;
    onPreloadLab?.();
    sensoryEngine.playButtonClick();
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'auto' });
      onEnterLab(preset);
    }, TRANSITION_MS);
  };

  const handleMagneticMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    setMagneticOffset({
      x: Math.max(-7, Math.min(7, dx * 7)),
      y: Math.max(-5, Math.min(5, dy * 5)),
    });
  };

  const handleResetGuest = async () => {
    sensoryEngine.playButtonClick();
    await resetGuestSession();
    setResetFeedback('Guest workspace reset cleanly');
    window.setTimeout(() => setResetFeedback(null), 3000);
  };

  const isSignedIn = Boolean(user && user.role !== 'GUEST');

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden select-none">
      {/* Live 60FPS Field-Line & Pendulum Constellation Background */}
      <HeroFieldCanvas paused={exiting} />

      {/* Choreographed Exit Overlay Container */}
      <div
        className="relative z-10 min-h-screen flex flex-col"
        style={{
          opacity: exiting ? 0 : 1,
          transform: exiting ? 'scale(0.96) translateY(-12px)' : 'scale(1) translateY(0)',
          transition:
            'opacity 420ms cubic-bezier(0.16, 1, 0.3, 1), transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
          pointerEvents: exiting ? 'none' : 'auto',
        }}
      >
        {/* Top Navigation Strip */}
        <header className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-hardware-deep)] border border-[var(--accent-primary)] flex items-center justify-center shadow-[var(--glow-primary)]">
              <Atom className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight leading-none">
                QUANTUM<span className="text-[var(--accent-primary)]">LAB</span>
              </div>
              <div className="font-mono-tech text-[10px] opacity-65">3D/2D PHYSICS SANDBOX</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech opacity-80 cursor-pointer px-2.5 py-1.5 rounded-full intro-glass-pill">
              <input
                type="checkbox"
                checked={skipIntroNextTime}
                onChange={(e) => {
                  sensoryEngine.playButtonClick();
                  onToggleSkipIntro(e.target.checked);
                }}
                className="accent-[var(--accent-primary)] w-3.5 h-3.5 rounded cursor-pointer"
              />
              <span>Skip intro next time</span>
            </label>

            <ThemeBreakerSwitch />

            <button
              type="button"
              onClick={() => triggerLabTransition(activeExperiment)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-mono-tech font-semibold intro-glass-pill hover:border-[var(--accent-primary)] cursor-pointer transition-all"
            >
              <span>Enter Lab</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>
          </div>
        </header>

        {/* Main Hero Focal Section */}
        <section className="flex-1 flex flex-col items-center justify-center text-center px-4 sm:px-8 pt-10 pb-14 sm:py-16 max-w-[1120px] mx-auto w-full">
          {/* Eyebrow Status Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full intro-glass-pill mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#38BDF8]" />
            </span>
            <span className="font-mono-tech text-[11px] tracking-wider font-semibold">
              INTERACTIVE 3D/2D PHYSICS SANDBOX • V2.0
            </span>
          </div>

          {/* High-Contrast Editorial Headline */}
          <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.06] max-w-4xl">
            Master Physics by{' '}
            <span className="bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#818CF8] bg-clip-text text-transparent">
              Bending Reality.
            </span>
          </h1>

          {/* Student-Focused Subheadline */}
          <p className="mt-5 text-sm sm:text-lg text-[var(--text-muted)] max-w-2xl leading-relaxed">
            Run real-time mechanics, wave, electromagnetism, and quantum simulations directly in
            your browser—built for curious students and modern classrooms.
          </p>

          {/* Primary Action Cluster */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 w-full">
            <button
              type="button"
              onMouseEnter={() => onPreloadLab?.()}
              onFocus={() => onPreloadLab?.()}
              onMouseMove={handleMagneticMove}
              onMouseLeave={() => setMagneticOffset({ x: 0, y: 0 })}
              onClick={() => triggerLabTransition(activeExperiment)}
              style={{
                transform: `translate3d(${magneticOffset.x}px, ${magneticOffset.y}px, 0)`,
                transition: 'transform 160ms ease-out, box-shadow 200ms ease',
              }}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full font-display font-bold text-sm sm:text-base bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-slate-950 shadow-[0_12px_34px_rgba(56,189,248,0.38)] hover:shadow-[0_16px_44px_rgba(56,189,248,0.52)] cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>Launch Physics Lab</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                sensoryEngine.playButtonClick();
                onOpenAuth();
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-mono-tech text-xs sm:text-sm font-semibold intro-glass-pill hover:border-[var(--accent-primary)] cursor-pointer transition-all"
            >
              <UserCheck className="w-4 h-4 text-[#38BDF8]" />
              <span>
                {isSignedIn && user
                  ? `Signed in: ${user.name.split(' ')[0]} (${user.role === 'TEACHER' ? 'Educator' : user.role})`
                  : 'Student / Teacher Sign In'}
              </span>
            </button>
          </div>

          {/* 1-Click Quick-Launch Experiment Presets */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider opacity-60 mr-1">
              Quick Launch:
            </span>
            {quickPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => triggerLabTransition(preset.experiment)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono-tech intro-glass-pill hover:border-[var(--accent-primary)] hover:-translate-y-0.5 cursor-pointer transition-all"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: preset.accent }}
                />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>

          {/* Compact Glassmorphic Role Quick-Cards */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full max-w-2xl text-left">
            <button
              type="button"
              onClick={() => {
                sensoryEngine.playButtonClick();
                if (user && user.role === 'STUDENT') {
                  triggerLabTransition(activeExperiment);
                } else {
                  onOpenAuth('STUDENT');
                }
              }}
              className="intro-glass-card p-4 rounded-2xl flex items-center gap-3.5 hover:border-[#38BDF8] hover:-translate-y-0.5 cursor-pointer transition-all group"
            >
              <div className="relative w-12 h-12 rounded-xl shrink-0 bg-[#38BDF8]/12 border border-[#38BDF8]/40 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-[#38BDF8]" />
                <Atom className="w-3.5 h-3.5 text-[#818CF8] absolute -top-1 -right-1 bg-[var(--bg-canvas)] rounded-full p-0.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm">Student Portal</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8] opacity-70 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                  Explore 100+ interactive labs &amp; save experiments
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                sensoryEngine.playButtonClick();
                if (user && (user.role === 'TEACHER' || user.role === 'ADMIN')) {
                  onEnterClassrooms();
                } else {
                  onOpenAuth('TEACHER');
                }
              }}
              className="intro-glass-card p-4 rounded-2xl flex items-center gap-3.5 hover:border-[#F59E0B] hover:-translate-y-0.5 cursor-pointer transition-all group"
            >
              <div className="relative w-12 h-12 rounded-xl shrink-0 bg-[#F59E0B]/12 border border-[#F59E0B]/40 flex items-center justify-center">
                <Presentation className="w-6 h-6 text-[#F59E0B]" />
                <span className="w-3 h-3 rounded-full border border-[#F59E0B] bg-[var(--bg-canvas)] absolute -bottom-1 -right-1 flex items-center justify-center">
                  <span className="w-1 h-1 rounded-full bg-[#F59E0B]" />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm">Educator Portal</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#F59E0B] opacity-70 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                  Create class codes &amp; share custom lab presets
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Homepage Interactive Experiment Roulette Scroller (100 Physics Labs) */}
        <section
          aria-label="Explore All 100 Physics Labs"
          onMouseEnter={() => onPreloadLab?.()}
          className="w-full pt-2 pb-6"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-8 mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
                100 Interactive Labs • Horizontal Roulette
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold mt-0.5">
                Spin &amp; Launch Any Experiment
              </h2>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              Drag, wheel-scroll, press ← / →, or click the active card to enter lab
            </span>
          </div>

          <ExperimentRoulette
            embedded
            activeExperiment={activeExperiment}
            onSelectExperiment={onSelectExperiment}
            onLaunchExperiment={(exp) => triggerLabTransition(exp)}
            keyboardDisabled={modalOpen || shortcutsOpen || exiting}
          />
        </section>

        {/* Below-the-Fold Showcase Strip 1: Live Interactive Mini-Preview ("Touch the Physics") */}
        <section className="max-w-[1200px] mx-auto w-full px-4 sm:px-8 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
                Touch the Physics
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Interactive Simulation Domains
              </h2>
            </div>

            <button
              type="button"
              onClick={() => triggerLabTransition(activeExperiment)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-mono-tech font-semibold intro-glass-pill hover:border-[var(--accent-primary)] cursor-pointer transition-all"
            >
              <span>Enter Simulation Lab</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {domainCards.map((card) => (
              <div
                key={card.id}
                className="intro-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[var(--accent-primary)] transition-all group"
              >
                <div>
                  <div className="rounded-xl bg-[var(--bg-hardware-deep)]/55 border border-[var(--border-subtle)] p-2.5 mb-4 overflow-hidden">
                    {card.diagram === 'mechanics' && <MechanicsDiagramSvg />}
                    {card.diagram === 'waves' && <WavesDiagramSvg />}
                    {card.diagram === 'quantum' && <QuantumDiagramSvg />}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: card.accent }}
                    />
                    <h3 className="font-display text-base font-bold">{card.domain}</h3>
                  </div>

                  <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] opacity-65 truncate pr-2">
                    Preset: #{card.experiment.number} {card.experiment.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerLabTransition(card.experiment)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono-tech font-semibold bg-[var(--bg-hardware)] border border-[var(--border-subtle)] group-hover:border-[var(--accent-primary)] cursor-pointer shrink-0 transition-all"
                  >
                    <span>Open Lab</span>
                    <ArrowRight className="w-3 h-3 text-[var(--accent-primary)]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Below-the-Fold Section 2: Built for Speed & Classrooms */}
        <section className="max-w-[1200px] mx-auto w-full px-4 sm:px-8 py-8">
          <div className="intro-glass-card rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-widest text-[#38BDF8] mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Built for Speed &amp; Classrooms</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/35 flex items-center justify-center shrink-0">
                  <Cpu className="w-4 h-4 text-[#38BDF8]" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm">Zero-Install 60FPS Engine</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    Runs smoothly on school Chromebooks, budget laptops, and mobile browsers.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#818CF8]/15 border border-[#818CF8]/35 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#818CF8]" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm">Tactile Parameter Control</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    Real-time sliders, vector overlays, and live telemetry graphs.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4 text-[#10B981]" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm">Classroom Sync</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    Instant 6-character class invite codes (QL-XXXX) for teachers and students.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Minimal Footer Bar */}
        <footer className="max-w-[1200px] mx-auto w-full px-4 sm:px-8 pt-4 pb-10 mt-auto">
          <div className="intro-glass-card rounded-2xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tech">
              <button
                type="button"
                onClick={() => {
                  sensoryEngine.playButtonClick();
                  setShortcutsOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-primary)]/12 cursor-pointer transition-colors"
              >
                <Keyboard className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Quick Keyboard Shortcuts</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-primary)]/12 cursor-pointer transition-colors"
              >
                {isLight ? (
                  <Moon className="w-3.5 h-3.5 text-[#4F46E5]" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#38BDF8]" />
                )}
                <span>Theme Switcher ({isLight ? 'Light' : 'Dark'})</span>
              </button>

              <button
                type="button"
                onClick={() => void handleResetGuest()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-secondary)]/12 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                <span>Reset Guest Data</span>
              </button>

              {resetFeedback && (
                <span className="text-[11px] text-[#10B981] font-semibold">{resetFeedback}</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => triggerLabTransition(activeExperiment)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-display font-bold bg-[var(--accent-primary)] text-slate-950 hover:opacity-95 cursor-pointer transition-opacity"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Start Experimenting Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </footer>
      </div>

      {/* Quick Keyboard Shortcuts Popover Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Keyboard Shortcuts"
        >
          <div className="lab-panel w-full max-w-md p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 font-display font-bold text-sm">
                <Keyboard className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Quick Keyboard Shortcuts</span>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close keyboard shortcuts"
                className="p-1 rounded-lg hover:bg-[var(--bg-hardware)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {KEYBOARD_SHORTCUTS.map((item) => (
                <div
                  key={item.keys}
                  className="flex items-center justify-between gap-3 text-xs py-1.5 px-2.5 rounded-lg bg-[var(--bg-hardware-deep)]/65 border border-[var(--border-subtle)]"
                >
                  <span className="font-mono-tech font-semibold text-[var(--accent-primary)] shrink-0">
                    {item.keys}
                  </span>
                  <span className="text-[var(--text-muted)] text-right">{item.action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
