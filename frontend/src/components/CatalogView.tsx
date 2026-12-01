import React, { useMemo, useState } from 'react';
import { Atom, Play, Search, Sparkles } from 'lucide-react';
import { EXPERIMENT_CATEGORIES, EXPERIMENTS_CATALOG } from '../data/experimentsCatalog';
import type { ExperimentBlueprint } from '../types/experiment';
import { FormulaDisplay } from './FormulaDisplay';
import { HardwareButton } from './TactileControls';

interface CatalogViewProps {
  activeExperimentId: string;
  onSelectExperiment: (exp: ExperimentBlueprint) => void;
  onOpenArchitect: (initialQuery: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  activeExperimentId,
  onSelectExperiment,
  onOpenArchitect,
}) => {
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXPERIMENTS_CATALOG.filter((exp) => {
      if (category !== 'All' && exp.category !== category) return false;
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.objective.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q) ||
        String(exp.number) === q
      );
    });
  }, [category, search]);

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-4">
      <div className="lab-panel p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Atom className="w-6 h-6 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-display text-xl font-bold">
                100 Interactive 3D Physics Experiments
              </h2>
              <p className="text-xs opacity-75">
                Every experiment features real-time 60Hz numerical integration, custom WebGL
                shaders, and live telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter 100 experiments or query AI Architect..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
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

        <div className="flex flex-wrap gap-1.5">
          <HardwareButton active={category === 'All'} onClick={() => setCategory('All')}>
            All (100)
          </HardwareButton>
          {EXPERIMENT_CATEGORIES.map((cat) => (
            <HardwareButton key={cat} active={category === cat} onClick={() => setCategory(cat)}>
              {cat}
            </HardwareButton>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.map((exp) => {
          const isCurrent = exp.id === activeExperimentId;
          return (
            <div
              key={exp.id}
              className={`lab-panel p-4 flex flex-col justify-between gap-3 ${
                isCurrent ? 'border-[var(--accent-primary)]' : ''
              }`}
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[var(--bg-hardware-deep)] text-[var(--accent-primary)]">
                    #{String(exp.number).padStart(3, '0')} • {exp.category}
                  </span>
                  <span className="font-mono-tech text-[10px] opacity-65">{exp.difficulty}</span>
                </div>
                <h3 className="font-display text-sm font-bold leading-snug">{exp.title}</h3>
                <p className="text-xs opacity-75 line-clamp-2">{exp.objective}</p>
                <div className="mt-1 p-2 rounded bg-[var(--bg-hardware-deep)]/60 overflow-x-auto text-xs">
                  <FormulaDisplay latex={exp.equations[0] ?? ''} />
                </div>
              </div>

              <HardwareButton
                variant={isCurrent ? 'primary' : 'default'}
                onClick={() => onSelectExperiment(exp)}
              >
                <Play className="w-3.5 h-3.5" />
                {isCurrent ? 'Active in Viewport' : 'Launch 3D Simulation'}
              </HardwareButton>
            </div>
          );
        })}
      </div>
    </div>
  );
};
