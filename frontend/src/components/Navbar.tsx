import React, { useEffect, useRef, useState } from 'react';
import {
  Atom,
  BookOpen,
  ChevronDown,
  GraduationCap,
  History,
  LogOut,
  Search,
  Sparkles,
  SunMoon,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLabTheme } from '../context/ThemeContext';
import { sensoryEngine } from '../utils/sensoryEngine';
import { HardwareButton, ThemeBreakerSwitch } from './TactileControls';

export type AppView = 'home' | 'lab' | 'catalog' | 'history' | 'classrooms' | 'login';

interface NavbarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onOpenArchitect: (query: string) => void;
  onOpenAuthModal: () => void;
  onOpenProfileModal: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onChangeView,
  onOpenArchitect,
  onOpenAuthModal,
  onOpenProfileModal,
}) => {
  const { user, logout } = useAuth();
  const { toggleTheme } = useLabTheme();
  const [muted, setMuted] = useState(sensoryEngine.isMuted());
  const [quickQuery, setQuickQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isGuest = !user || user.role === 'GUEST';
  const isEducator = user?.role === 'TEACHER' || user?.role === 'ADMIN';
  const roleLabel = user?.role === 'TEACHER' ? 'EDUCATOR' : (user?.role ?? 'GUEST');
  const roleBadgeColor = isEducator ? '#F59E0B' : '#38BDF8';

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3">
      <div className="max-w-[1460px] mx-auto lab-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand / Return to Introductory Home Screen */}
        <button
          type="button"
          onClick={() => onChangeView('home')}
          aria-label="Return to QuantumLab Home Screen"
          title="Return to Introductory Home Screen"
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--accent-primary)] flex items-center justify-center shadow-[var(--glow-primary)] group-hover:scale-105 transition-transform">
            <Atom className="w-5 h-5 text-[var(--accent-primary)]" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-tight leading-none">
              QUANTUM<span className="text-[var(--accent-primary)]">LAB</span>
            </div>
            <div className="font-mono-tech text-[10px] opacity-65">3D PHYSICS ENGINE</div>
          </div>
        </button>

        {/* Search / Simulation Architect Trigger */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onOpenArchitect(quickQuery || 'Double Slit Experiment');
          }}
          className="hidden lg:flex items-center gap-1.5 flex-1 max-w-sm"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Ask Simulation Architect (e.g. Photoelectric)"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
            />
          </div>
          <HardwareButton type="submit" className="py-1.5 px-2.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          </HardwareButton>
        </form>

        {/* Navigation Links & Auth Cluster */}
        <nav className="flex flex-wrap items-center gap-1.5">
          <HardwareButton active={activeView === 'lab'} onClick={() => onChangeView('lab')}>
            <Atom className="w-3.5 h-3.5" /> Lab
          </HardwareButton>
          <HardwareButton active={activeView === 'catalog'} onClick={() => onChangeView('catalog')}>
            <BookOpen className="w-3.5 h-3.5" /> 100 Labs
          </HardwareButton>
          <HardwareButton active={activeView === 'history'} onClick={() => onChangeView('history')}>
            <History className="w-3.5 h-3.5" /> History
          </HardwareButton>
          <HardwareButton
            active={activeView === 'classrooms'}
            onClick={() => onChangeView('classrooms')}
          >
            <GraduationCap className="w-3.5 h-3.5" /> Classrooms
          </HardwareButton>

          <HardwareButton
            aria-label="Toggle Web Audio Physics Acoustics"
            onClick={() => {
              const next = !muted;
              sensoryEngine.setMuted(next);
              setMuted(next);
            }}
            title={muted ? 'Unmute Physics Audio Engine' : 'Mute Physics Audio Engine'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </HardwareButton>

          <ThemeBreakerSwitch />

          {/* Role-Based Auth Action Cluster */}
          {isGuest ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline-flex font-mono-tech text-[10px] px-2 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/75 opacity-80">
                Guest Mode
              </span>
              <HardwareButton variant="primary" onClick={onOpenAuthModal}>
                <UserPlus className="w-3.5 h-3.5" /> Sign In / Join Lab
              </HardwareButton>
            </div>
          ) : (
            <div ref={menuRef} className="relative">
              <HardwareButton
                active={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className="pr-2.5"
              >
                <span
                  className="w-5 h-5 rounded-full font-mono-tech text-[10px] font-bold flex items-center justify-center text-black"
                  style={{ backgroundColor: roleBadgeColor }}
                >
                  {getInitials(user.name)}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
                <span
                  className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded-full uppercase"
                  style={{
                    backgroundColor: `${roleBadgeColor}22`,
                    color: roleBadgeColor,
                    border: `1px solid ${roleBadgeColor}60`,
                  }}
                >
                  {roleLabel}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </HardwareButton>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 lab-panel p-1.5 shadow-2xl flex flex-col gap-1 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfileModal();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent-primary)]/15 flex items-center gap-2 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> My Lab
                    Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeView('history');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent-primary)]/15 flex items-center gap-2 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Saved
                    Experiment States
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeView('classrooms');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent-primary)]/15 flex items-center gap-2 cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-mass)]" />{' '}
                    {isEducator ? 'Classroom Hub' : 'Join Class'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      toggleTheme();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent-primary)]/15 flex items-center gap-2 cursor-pointer"
                  >
                    <SunMoon className="w-3.5 h-3.5" /> Theme Toggle
                  </button>
                  <div className="border-t border-[var(--border-subtle)] my-0.5" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-[var(--accent-secondary)] hover:bg-[var(--accent-secondary)]/15 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};
