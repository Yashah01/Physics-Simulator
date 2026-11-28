import React, { useState } from 'react';
import {
  Atom,
  BookOpen,
  GraduationCap,
  History,
  LogOut,
  Search,
  Sparkles,
  UserCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sensoryEngine } from '../utils/sensoryEngine';
import { HardwareButton, ThemeBreakerSwitch } from './TactileControls';

export type AppView = 'lab' | 'catalog' | 'history' | 'classrooms' | 'login';

interface NavbarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onOpenArchitect: (query: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeView, onChangeView, onOpenArchitect }) => {
  const { user, logout } = useAuth();
  const [muted, setMuted] = useState(sensoryEngine.isMuted());
  const [quickQuery, setQuickQuery] = useState('');

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3">
      <div className="max-w-[1460px] mx-auto lab-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onChangeView('lab')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--accent-primary)] flex items-center justify-center shadow-[var(--glow-primary)]">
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
          className="hidden md:flex items-center gap-1.5 flex-1 max-w-sm"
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

        {/* Navigation Links */}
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

          {user ? (
            <div className="flex items-center gap-1.5">
              <HardwareButton
                active={activeView === 'login'}
                onClick={() => onChangeView('login')}
                title="Switch Account or Upgrade Guest"
              >
                <UserCircle className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
              </HardwareButton>
              {user.role !== 'GUEST' && (
                <HardwareButton variant="danger" onClick={() => void logout()} title="Sign Out">
                  <LogOut className="w-3.5 h-3.5" />
                </HardwareButton>
              )}
            </div>
          ) : (
            <HardwareButton variant="primary" onClick={() => onChangeView('login')}>
              Sign In
            </HardwareButton>
          )}
        </nav>
      </div>
    </header>
  );
};
