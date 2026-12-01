import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  Check,
  ChevronDown,
  ChevronUp,
  Gauge,
  Heart,
  Layers,
  MapPin,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useLabTheme } from '../context/ThemeContext';
import { EXPERIMENT_CATEGORIES, EXPERIMENTS_CATALOG } from '../data/experimentsCatalog';
import type { ExperimentBlueprint, ExperimentCategory } from '../types/experiment';
import { sensoryEngine } from '../utils/sensoryEngine';
import { ExperimentIcon } from './ExperimentIcon';
import { getDomainAccent } from './ExperimentRoulette';
import { FormulaDisplay } from './FormulaDisplay';
import { HardwareButton } from './TactileControls';

interface CatalogViewProps {
  activeExperimentId: string;
  onSelectExperiment: (exp: ExperimentBlueprint) => void;
  onOpenArchitect: (initialQuery: string) => void;
}

type DifficultyTier = ExperimentBlueprint['difficulty'];

const FAVORITES_STORAGE_KEY = 'ql_favorite_labs';
const TOP_SEGMENT_CATEGORIES: ExperimentCategory[] = [
  'Classical Mechanics',
  'Optics & Light',
  'Electromagnetism',
  'Modern & Quantum Physics',
];
const MORE_SEGMENT_CATEGORIES: ExperimentCategory[] = [
  'Fluid Mechanics',
  'Thermodynamics',
  'Waves & Acoustics',
  'Relativity & Advanced',
];
const DIFFICULTY_TIERS: DifficultyTier[] = ['Introductory', 'Intermediate', 'Advanced'];

function loadFavoriteIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

interface FilterCheckboxProps {
  checked: boolean;
  label: string;
  count?: number;
  onToggle: () => void;
}

const FilterCheckbox: React.FC<FilterCheckboxProps> = ({ checked, label, count, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={checked}
    className="w-full flex items-center justify-between gap-2 py-1.5 text-left text-xs group cursor-pointer"
  >
    <span className="flex items-center gap-2.5 min-w-0">
      <span
        className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
          checked
            ? 'bg-[var(--accent-secondary)] border-[var(--accent-secondary)] text-white'
            : 'border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/60 group-hover:border-[var(--accent-primary)]'
        }`}
      >
        {checked && <Check className="w-3 h-3 stroke-[3]" />}
      </span>
      <span
        className={`truncate ${
          checked ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
        }`}
      >
        {label}
      </span>
    </span>
    {typeof count === 'number' && (
      <span className="font-mono-tech text-[10px] opacity-55 shrink-0">{count}</span>
    )}
  </button>
);

export const CatalogView: React.FC<CatalogViewProps> = ({
  activeExperimentId,
  onSelectExperiment,
  onOpenArchitect,
}) => {
  const { isLight } = useLabTheme();

  const [selectedCategories, setSelectedCategories] = useState<ExperimentCategory[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<DifficultyTier[]>([]);
  const [maxLabNumber, setMaxLabNumber] = useState<number>(100);
  const [onlyShaders, setOnlyShaders] = useState(false);
  const [onlyKnobs, setOnlyKnobs] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [search, setSearch] = useState('');

  const [favoriteIds, setFavoriteIds] = useState<string[]>(loadFavoriteIds);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [openSections, setOpenSections] = useState({
    discipline: true,
    scope: true,
    capabilities: true,
  });

  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const toggleCategory = (cat: ExperimentCategory) => {
    sensoryEngine.playButtonClick();
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat],
    );
  };

  const selectSegmentCategory = (cat: ExperimentCategory | 'All') => {
    sensoryEngine.playButtonClick();
    setMoreMenuOpen(false);
    setSelectedCategories(cat === 'All' ? [] : [cat]);
  };

  const toggleDifficulty = (tier: DifficultyTier) => {
    sensoryEngine.playButtonClick();
    setSelectedDifficulties((prev) =>
      prev.includes(tier) ? prev.filter((item) => item !== tier) : [...prev, tier],
    );
  };

  const toggleFavorite = (expId: string) => {
    sensoryEngine.playButtonClick();
    setFavoriteIds((prev) => {
      const next = prev.includes(expId) ? prev.filter((id) => id !== expId) : [...prev, expId];
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const resetAllFilters = () => {
    sensoryEngine.playButtonClick();
    setSelectedCategories([]);
    setSelectedDifficulties([]);
    setMaxLabNumber(100);
    setOnlyShaders(false);
    setOnlyKnobs(false);
    setOnlyFavorites(false);
    setSearch('');
  };

  const categoryCounts = useMemo(() => {
    const counts = new Map<ExperimentCategory, number>();
    for (const exp of EXPERIMENTS_CATALOG) {
      counts.set(exp.category, (counts.get(exp.category) ?? 0) + 1);
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXPERIMENTS_CATALOG.filter((exp) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(exp.category)) {
        return false;
      }
      if (selectedDifficulties.length > 0 && !selectedDifficulties.includes(exp.difficulty)) {
        return false;
      }
      if (exp.number > maxLabNumber) {
        return false;
      }
      if (onlyShaders && !exp.kernel.endsWith('Shader')) {
        return false;
      }
      if (onlyKnobs && !exp.sliders.some((s) => s.controlType === 'knob')) {
        return false;
      }
      if (onlyFavorites && !favoriteIds.includes(exp.id)) {
        return false;
      }
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.objective.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q) ||
        String(exp.number) === q
      );
    });
  }, [
    selectedCategories,
    selectedDifficulties,
    maxLabNumber,
    onlyShaders,
    onlyKnobs,
    onlyFavorites,
    favoriteIds,
    search,
  ]);

  const activeChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];
    for (const cat of selectedCategories) {
      chips.push({
        id: `cat-${cat}`,
        label: cat,
        onRemove: () => setSelectedCategories((prev) => prev.filter((item) => item !== cat)),
      });
    }
    for (const diff of selectedDifficulties) {
      chips.push({
        id: `diff-${diff}`,
        label: diff,
        onRemove: () => setSelectedDifficulties((prev) => prev.filter((item) => item !== diff)),
      });
    }
    if (maxLabNumber < 100) {
      chips.push({
        id: 'lab-range',
        label: `#001 – #${String(maxLabNumber).padStart(3, '0')}`,
        onRemove: () => setMaxLabNumber(100),
      });
    }
    if (onlyShaders) {
      chips.push({
        id: 'shaders',
        label: 'WebGL Shaders',
        onRemove: () => setOnlyShaders(false),
      });
    }
    if (onlyKnobs) {
      chips.push({
        id: 'knobs',
        label: 'Rotary Knobs',
        onRemove: () => setOnlyKnobs(false),
      });
    }
    if (onlyFavorites) {
      chips.push({
        id: 'favorites',
        label: 'Saved Favorites',
        onRemove: () => setOnlyFavorites(false),
      });
    }
    if (search.trim()) {
      chips.push({
        id: 'search',
        label: `"${search.trim()}"`,
        onRemove: () => setSearch(''),
      });
    }
    return chips;
  }, [
    selectedCategories,
    selectedDifficulties,
    maxLabNumber,
    onlyShaders,
    onlyKnobs,
    onlyFavorites,
    search,
  ]);

  const isMoreSegmentActive =
    selectedCategories.length === 1 && MORE_SEGMENT_CATEGORIES.includes(selectedCategories[0]);

  return (
    <div className="max-w-[1440px] mx-auto flex flex-col gap-5">
      {/* Top Centered Segmented Domain Strip */}
      <div className="flex justify-center">
        <div
          ref={moreMenuRef}
          className="relative inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl lab-panel shadow-lg"
        >
          <button
            type="button"
            onClick={() => selectSegmentCategory('All')}
            className={`px-3.5 py-2 rounded-xl font-display text-xs font-semibold transition-all cursor-pointer ${
              selectedCategories.length === 0
                ? 'bg-[var(--bg-hardware)] text-[var(--text-primary)] shadow-[var(--shadow-raised)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            All Domains
          </button>

          {TOP_SEGMENT_CATEGORIES.map((cat) => {
            const active = selectedCategories.length === 1 && selectedCategories[0] === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => selectSegmentCategory(cat)}
                className={`px-3.5 py-2 rounded-xl font-display text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-hardware)] text-[var(--text-primary)] shadow-[var(--shadow-raised)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat.replace('Modern & ', '').replace(' & Light', '')}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreMenuOpen((open) => !open)}
            className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl font-display text-xs font-semibold transition-all cursor-pointer ${
              isMoreSegmentActive
                ? 'bg-[var(--bg-hardware)] text-[var(--text-primary)] shadow-[var(--shadow-raised)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>{isMoreSegmentActive ? selectedCategories[0] : 'More Domains'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {moreMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 lab-panel p-1.5 shadow-2xl z-30 flex flex-col gap-1">
              {MORE_SEGMENT_CATEGORIES.map((cat) => {
                const active = selectedCategories.length === 1 && selectedCategories[0] === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => selectSegmentCategory(cat)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-semibold'
                        : 'hover:bg-[var(--accent-primary)]/10'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Two-Column Directory Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Sticky "Filter by" Sidebar */}
        <aside
          className={`w-full lg:w-[274px] shrink-0 lg:sticky lg:top-20 lab-panel rounded-2xl p-5 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between pb-3.5 border-b border-[var(--border-subtle)]">
            <h2 className="font-display text-xl font-bold tracking-tight">Filter by</h2>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-[11px] font-mono-tech text-[var(--accent-secondary)] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          {/* Accordion 1: Physics Discipline */}
          <div className="py-4 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setOpenSections((prev) => ({ ...prev, discipline: !prev.discipline }))}
              className="w-full flex items-center justify-between text-xs font-display font-bold uppercase tracking-wider cursor-pointer mb-2.5"
            >
              <span>Physics Discipline</span>
              {openSections.discipline ? (
                <ChevronUp className="w-4 h-4 opacity-70" />
              ) : (
                <ChevronDown className="w-4 h-4 opacity-70" />
              )}
            </button>
            {openSections.discipline && (
              <div className="flex flex-col gap-0.5">
                {EXPERIMENT_CATEGORIES.map((cat) => (
                  <FilterCheckbox
                    key={cat}
                    checked={selectedCategories.includes(cat)}
                    label={cat}
                    count={categoryCounts.get(cat) ?? 0}
                    onToggle={() => toggleCategory(cat)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Accordion 2: Difficulty Tier & Lab Range Slider */}
          <div className="py-4 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setOpenSections((prev) => ({ ...prev, scope: !prev.scope }))}
              className="w-full flex items-center justify-between text-xs font-display font-bold uppercase tracking-wider cursor-pointer mb-2.5"
            >
              <span>Difficulty &amp; Scope</span>
              {openSections.scope ? (
                <ChevronUp className="w-4 h-4 opacity-70" />
              ) : (
                <ChevronDown className="w-4 h-4 opacity-70" />
              )}
            </button>
            {openSections.scope && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  {DIFFICULTY_TIERS.map((tier) => (
                    <FilterCheckbox
                      key={tier}
                      checked={selectedDifficulties.includes(tier)}
                      label={tier}
                      onToggle={() => toggleDifficulty(tier)}
                    />
                  ))}
                </div>

                <div className="pt-1">
                  <div className="flex items-center justify-between text-[11px] font-mono-tech mb-2">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)]">
                      #001
                    </span>
                    <span className="opacity-70">Catalog Range</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)]">
                      #{String(maxLabNumber).padStart(3, '0')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={maxLabNumber}
                    onChange={(e) => setMaxLabNumber(Number(e.target.value))}
                    aria-label="Maximum experiment catalog number"
                    className="w-full accent-[var(--accent-secondary)] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Accordion 3: Capabilities & Saved */}
          <div className="pt-4">
            <button
              type="button"
              onClick={() =>
                setOpenSections((prev) => ({ ...prev, capabilities: !prev.capabilities }))
              }
              className="w-full flex items-center justify-between text-xs font-display font-bold uppercase tracking-wider cursor-pointer mb-2.5"
            >
              <span>Engine &amp; Controls</span>
              {openSections.capabilities ? (
                <ChevronUp className="w-4 h-4 opacity-70" />
              ) : (
                <ChevronDown className="w-4 h-4 opacity-70" />
              )}
            </button>
            {openSections.capabilities && (
              <div className="flex flex-col gap-0.5">
                <FilterCheckbox
                  checked={onlyShaders}
                  label="GPU / WebGL Shaders"
                  onToggle={() => {
                    sensoryEngine.playButtonClick();
                    setOnlyShaders((prev) => !prev);
                  }}
                />
                <FilterCheckbox
                  checked={onlyKnobs}
                  label="Rotary Hardware Knobs"
                  onToggle={() => {
                    sensoryEngine.playButtonClick();
                    setOnlyKnobs((prev) => !prev);
                  }}
                />
                <FilterCheckbox
                  checked={onlyFavorites}
                  label="Saved Favorites Only"
                  count={favoriteIds.length}
                  onToggle={() => {
                    sensoryEngine.playButtonClick();
                    setOnlyFavorites((prev) => !prev);
                  }}
                />
              </div>
            )}
          </div>
        </aside>

        {/* Right Main Results Grid & Header */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
          {/* Result Count + Search + Mobile Filter Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {filtered.length}
              </span>
              <span className="text-xs sm:text-sm text-[var(--text-muted)]">
                (Physics experiments matching)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:flex-1 sm:max-w-lg justify-end">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((open) => !open)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl lab-panel text-xs font-mono-tech cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Filters{activeChips.length > 0 ? ` (${activeChips.length})` : ''}</span>
              </button>

              <div className="relative flex-1 min-w-[190px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search 100 labs or query Architect..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <HardwareButton
                variant="primary"
                onClick={() => onOpenArchitect(search || 'Double Slit Experiment')}
              >
                <Sparkles className="w-3.5 h-3.5" /> Architect
              </HardwareButton>
            </div>
          </div>

          {/* Active Removable Filter Chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-secondary)] text-white text-xs font-medium shadow-sm hover:opacity-90 cursor-pointer transition-opacity"
                >
                  <span>{chip.label}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              ))}
              {activeChips.length > 1 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-mono-tech text-[var(--text-muted)] hover:text-[var(--text-primary)] underline px-1.5 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
          )}

          {/* Empty State */}
          {filtered.length === 0 ? (
            <div className="lab-panel rounded-2xl p-10 text-center flex flex-col items-center gap-3">
              <Atom className="w-8 h-8 text-[var(--accent-primary)] opacity-75" />
              <h3 className="font-display text-lg font-bold">No experiments match these filters</h3>
              <p className="text-xs text-[var(--text-muted)] max-w-md">
                Try clearing a filter pill or ask the Simulation Architect to synthesize a custom 3D
                apparatus blueprint for &ldquo;{search || 'your topic'}&rdquo;.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                <HardwareButton onClick={resetAllFilters}>
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
                </HardwareButton>
                <HardwareButton
                  variant="primary"
                  onClick={() => onOpenArchitect(search || 'Double Slit Experiment')}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Ask Architect
                </HardwareButton>
              </div>
            </div>
          ) : (
            /* 3-Column Visual Listing Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((exp) => {
                const isCurrent = exp.id === activeExperimentId;
                const isFavorite = favoriteIds.includes(exp.id);
                const accent = getDomainAccent(exp.category);
                const isShader = exp.kernel.endsWith('Shader');

                return (
                  <article
                    key={exp.id}
                    className={`lab-panel rounded-2xl p-3 flex flex-col justify-between gap-3 transition-all ${
                      isCurrent
                        ? 'border-[var(--accent-primary)] shadow-[var(--glow-primary)]'
                        : 'hover:border-[var(--accent-primary)]/65'
                    }`}
                  >
                    <div>
                      {/* Top Visual Apparatus Card Frame */}
                      <div
                        className="relative h-36 rounded-xl overflow-hidden border border-[var(--border-subtle)] flex items-center justify-center"
                        style={{
                          background: isLight
                            ? `radial-gradient(circle at 30% 25%, ${accent}24, rgba(226, 232, 240, 0.92))`
                            : `radial-gradient(circle at 30% 25%, ${accent}2E, rgba(11, 15, 25, 0.95))`,
                        }}
                      >
                        {/* Subtle Technical Coordinate Backdrop */}
                        <svg
                          viewBox="0 0 240 120"
                          className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
                          aria-hidden="true"
                        >
                          <line
                            x1="0"
                            y1="60"
                            x2="240"
                            y2="60"
                            stroke={accent}
                            strokeWidth="0.8"
                            strokeDasharray="4 4"
                          />
                          <line
                            x1="120"
                            y1="0"
                            x2="120"
                            y2="120"
                            stroke={accent}
                            strokeWidth="0.8"
                            strokeDasharray="4 4"
                          />
                          <circle
                            cx="120"
                            cy="60"
                            r="38"
                            fill="none"
                            stroke={accent}
                            strokeWidth="0.9"
                          />
                        </svg>

                        {/* Center Animated Experiment Icon Graphic */}
                        <div className="relative z-10 scale-[1.8] drop-shadow-md">
                          <ExperimentIcon
                            kernel={exp.kernel}
                            category={exp.category}
                            accentColor={accent}
                            active={isCurrent}
                          />
                        </div>

                        {/* Top-Left Floating Category Location Badge */}
                        <div className="absolute top-2.5 left-2.5 right-14 flex">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-medium truncate max-w-full">
                            <MapPin className="w-3 h-3 shrink-0" style={{ color: accent }} />
                            <span className="truncate">{exp.category}</span>
                          </span>
                        </div>

                        {/* Top-Right Difficulty Badge */}
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-white/90 font-mono-tech text-[9px]">
                          {exp.difficulty === 'Introductory'
                            ? 'Intro'
                            : exp.difficulty === 'Intermediate'
                              ? 'Inter'
                              : 'Adv'}
                        </span>

                        {/* Bottom-Left Equipment / Equation Count Badge */}
                        <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md text-white font-mono-tech text-[10px]">
                          <Layers className="w-3 h-3 opacity-80" />
                          <span>
                            #{String(exp.number).padStart(3, '0')} · {exp.equations.length} eq
                          </span>
                        </span>
                      </div>

                      {/* Title & Key Formula Strip */}
                      <div className="mt-3 px-1">
                        <h3 className="font-display text-base font-bold leading-snug line-clamp-1">
                          {exp.title}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-2 min-h-[30px]">
                          {exp.objective}
                        </p>
                        <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-hardware-deep)]/65 overflow-x-auto text-xs">
                          <FormulaDisplay latex={exp.equations[0] ?? ''} />
                        </div>
                      </div>

                      {/* 3-Cell Telemetry Spec Strip */}
                      <div className="grid grid-cols-3 gap-1.5 mt-3 px-1">
                        <div className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/40 text-[10px] font-mono-tech">
                          <SlidersHorizontal className="w-3 h-3 opacity-75 shrink-0" />
                          <span>{exp.sliders.length} Ctrl</span>
                        </div>
                        <div className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/40 text-[10px] font-mono-tech">
                          <Gauge className="w-3 h-3 opacity-75 shrink-0" />
                          <span>{exp.sensors.length} Sens</span>
                        </div>
                        <div className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/40 text-[10px] font-mono-tech">
                          <Sparkles className="w-3 h-3 opacity-75 shrink-0" />
                          <span>{isShader ? 'GLSL' : 'RK4 3D'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Primary CTA + Favorite Icon Button Row */}
                    <div className="flex items-center gap-2 pt-1 px-1">
                      <button
                        type="button"
                        onClick={() => onSelectExperiment(exp)}
                        className={`flex-1 py-2.5 px-4 rounded-xl font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          isCurrent
                            ? `bg-[var(--accent-primary)] ${isLight ? 'text-white' : 'text-slate-950'} shadow-[var(--glow-primary)]`
                            : 'bg-[var(--accent-secondary)] text-white hover:opacity-90'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isCurrent ? 'Active in Viewport' : 'Launch 3D Simulation'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleFavorite(exp.id)}
                        aria-label={
                          isFavorite
                            ? `Remove ${exp.title} from favorites`
                            : `Save ${exp.title} to favorites`
                        }
                        aria-pressed={isFavorite}
                        className={`w-10 h-10 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                          isFavorite
                            ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/45 hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
