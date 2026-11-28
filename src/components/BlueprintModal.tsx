import React, { useEffect, useState } from 'react';
import { Cpu, Play, Sparkles, X } from 'lucide-react';
import type { ExperimentBlueprint } from '../types/experiment';
import { apiRequest } from '../utils/apiClient';
import { FormulaDisplay } from './FormulaDisplay';
import { HardwareButton } from './TactileControls';

interface ArchitectApiResponse {
  source: string;
  matchedScore: number;
  blueprint: ExperimentBlueprint;
  relatedExperiments: Array<{ id: string; number: number; title: string; category: string }>;
}

interface BlueprintModalProps {
  initialQuery: string;
  onClose: () => void;
  onLaunchBlueprint: (blueprint: ExperimentBlueprint) => void;
}

export const BlueprintModal: React.FC<BlueprintModalProps> = ({
  initialQuery,
  onClose,
  onLaunchBlueprint,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<ArchitectApiResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const runArchitect = async (qText: string) => {
    if (!qText.trim()) return;
    setLoading(true);
    try {
      const res = await apiRequest<ArchitectApiResponse>('/api/experiments/architect', {
        method: 'POST',
        body: JSON.stringify({ query: qText }),
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runArchitect(initialQuery);
  }, [initialQuery]);

  const bp = result?.blueprint;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
      <div className="lab-panel w-full max-w-3xl max-h-[88vh] overflow-y-auto p-5 flex flex-col gap-4 border-[var(--accent-primary)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--accent-primary)]" />
            <h3 className="font-display text-lg font-bold">
              Simulation Architect // Dynamic Blueprint Compiler
            </h3>
          </div>
          <HardwareButton onClick={onClose}>
            <X className="w-4 h-4" />
          </HardwareButton>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runArchitect(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Describe any physics experiment (e.g. "Photoelectric Effect", "Black Hole")'
            className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-sm"
          />
          <HardwareButton type="submit" variant="primary" disabled={loading}>
            <Cpu className="w-4 h-4" /> {loading ? 'Compiling...' : 'Generate Blueprint'}
          </HardwareButton>
        </form>

        {bp && (
          <div className="flex flex-col gap-3 text-xs">
            {/* 1. Experiment Metadata */}
            <div className="p-3 rounded-lg bg-[var(--bg-hardware-deep)]/75 border border-[var(--border-subtle)]">
              <div className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)]">
                1. Experiment Metadata • {result?.source}
              </div>
              <div className="font-display text-base font-bold mt-0.5">{bp.title}</div>
              <div className="opacity-80 mt-0.5">
                Category: <strong>{bp.category}</strong> — {bp.objective}
              </div>
            </div>

            {/* 2. Physics Engine & Mathematics */}
            <div className="p-3 rounded-lg bg-[var(--bg-hardware-deep)]/75 border border-[var(--border-subtle)]">
              <div className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)] mb-1.5">
                2. Physics Engine & Mathematics
              </div>
              <div className="flex flex-wrap gap-4 items-center">
                {bp.equations.map((eq, i) => (
                  <FormulaDisplay key={i} latex={eq} />
                ))}
              </div>
              <div className="mt-2 opacity-75">
                Calculated Variables:{' '}
                {bp.calculatedVariables.map((v) => `${v.label} (${v.unit})`).join(', ')}
              </div>
            </div>

            {/* 3. Interactive UI Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[var(--bg-hardware-deep)]/75 border border-[var(--border-subtle)]">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)] mb-1">
                  3. Interactive Controls & Sensors
                </div>
                <ul className="space-y-1 opacity-85">
                  {bp.sliders.map((s) => (
                    <li key={s.key}>
                      • {s.label}: [{s.min} .. {s.max} {s.unit}]
                    </li>
                  ))}
                  <li>• Sensors: {bp.sensors.map((se) => se.label).join(', ')}</li>
                </ul>
              </div>

              {/* 4. Real-Time Animation Sequence */}
              <div className="p-3 rounded-lg bg-[var(--bg-hardware-deep)]/75 border border-[var(--border-subtle)]">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)] mb-1">
                  4. Real-Time Rendering Sequence
                </div>
                <p className="opacity-85">
                  <strong>t=0:</strong> {bp.initialStateDescription}
                </p>
                <p className="opacity-85 mt-1">
                  <strong>t&gt;0:</strong> {bp.dynamicBehaviorDescription}
                </p>
              </div>
            </div>

            {/* 5 & 6. Live Plotting & Verification */}
            <div className="p-3 rounded-lg bg-[var(--bg-hardware-deep)]/75 border border-[var(--border-subtle)]">
              <div className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)] mb-1">
                5. Live Plotting & 6. Verification State
              </div>
              <p className="opacity-85">
                <strong>Graph:</strong> {bp.graph.xLabel} vs {bp.graph.yLabel} ({bp.graph.graphType}
                ) — {bp.graph.expectedCurve}
              </p>
              <p className="opacity-90 mt-1 text-[var(--accent-mass)]">
                <strong>Verification Condition:</strong> {bp.verificationCondition}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <HardwareButton onClick={onClose}>Close</HardwareButton>
              <HardwareButton
                variant="primary"
                onClick={() => {
                  onLaunchBlueprint(bp);
                  onClose();
                }}
              >
                <Play className="w-4 h-4" /> Instantiate 3D Simulation
              </HardwareButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
