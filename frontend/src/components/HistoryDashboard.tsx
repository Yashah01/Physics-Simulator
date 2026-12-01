import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Fingerprint, Play, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EXPERIMENT_CATEGORIES } from '../data/experimentsCatalog';
import type { PaginatedResponse } from '../types/auth';
import type { SavedSimulationRecord } from '../types/experiment';
import { apiRequest } from '../utils/apiClient';
import { HardwareButton } from './TactileControls';

interface HistoryDashboardProps {
  onResumeSimulation: (record: SavedSimulationRecord) => void;
  onOpenLogin: () => void;
}

export const HistoryDashboard: React.FC<HistoryDashboardProps> = ({
  onResumeSimulation,
  onOpenLogin,
}) => {
  const { user, registerPasskey } = useAuth();
  const [data, setData] = useState<PaginatedResponse<SavedSimulationRecord> | null>(null);
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '6' });
      if (category !== 'All') params.set('category', category);
      const res = await apiRequest<PaginatedResponse<SavedSimulationRecord>>(
        `/api/users/${user.id}/history?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch history');
    } finally {
      setLoading(false);
    }
  }, [user, page, category]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleDelete = async (id: string) => {
    await apiRequest(`/api/simulations/${id}`, { method: 'DELETE' });
    void loadHistory();
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-4">
      <div className="lab-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold">My Lab History & Saved States</h2>
            <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)]">
              {user.role}
            </span>
          </div>
          <p className="text-xs opacity-75 mt-1">
            Signed in as {user.name} {user.email ? `(${user.email})` : '(Temporary Guest Session)'}
            {user.linkedProviders.length > 0 &&
              ` • Linked OAuth: ${user.linkedProviders.join(', ')}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user.role === 'GUEST' ? (
            <HardwareButton variant="primary" onClick={onOpenLogin}>
              Upgrade Guest & Preserve Runs
            </HardwareButton>
          ) : (
            <HardwareButton
              onClick={async () => {
                await registerPasskey('Browser FIDO2 Passkey');
              }}
            >
              <Fingerprint className="w-4 h-4" /> Register Passkey
            </HardwareButton>
          )}
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-[var(--bg-hardware)] border border-[var(--border-subtle)] text-xs font-mono-tech"
          >
            <option value="All">All Categories</option>
            {EXPERIMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="lab-panel p-3 border-[var(--accent-secondary)] text-xs text-[var(--accent-secondary)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="lab-panel p-8 text-center font-mono-tech text-sm opacity-70">
          Loading saved simulation telemetry...
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="lab-panel p-8 text-center flex flex-col gap-2 items-center">
          <div className="font-display text-base font-semibold">No saved simulation states yet</div>
          <p className="text-xs opacity-75">
            Run any experiment in the 3D Lab and click "Save State" to snapshot variables and
            results here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {data.items.map((rec) => (
            <div key={rec.id} className="lab-panel p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono-tech text-[10px] uppercase text-[var(--accent-primary)]">
                      {rec.experimentCategory}
                    </span>
                    <h3 className="font-display text-base font-bold">{rec.title}</h3>
                    <div className="text-xs opacity-75">{rec.experimentTitle}</div>
                  </div>
                  <span className="font-mono-tech text-[10px] opacity-60">
                    {new Date(rec.createdAt).toLocaleString()}
                  </span>
                </div>

                {rec.snapshotUrl && (
                  <img
                    src={rec.snapshotUrl}
                    alt={rec.title}
                    className="mt-2.5 w-full h-28 object-cover rounded-lg border border-[var(--border-subtle)]"
                  />
                )}

                <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] font-mono-tech bg-[var(--bg-hardware-deep)]/70 p-2 rounded-lg">
                  {Object.entries(rec.results)
                    .slice(0, 4)
                    .map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-1">
                        <span className="opacity-65 truncate">{k}:</span>
                        <span className="text-[var(--accent-primary)]">{Number(v).toFixed(2)}</span>
                      </div>
                    ))}
                </div>

                {rec.notes && <p className="text-xs opacity-80 mt-2 italic">"{rec.notes}"</p>}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <HardwareButton
                  variant="primary"
                  onClick={() => onResumeSimulation(rec)}
                  className="flex-1"
                >
                  <Play className="w-3.5 h-3.5" /> Resume in 3D Lab
                </HardwareButton>
                <HardwareButton variant="danger" onClick={() => void handleDelete(rec.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </HardwareButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <HardwareButton disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="w-4 h-4" /> Prev
          </HardwareButton>
          <span className="font-mono-tech text-xs">
            Page {data.page} / {data.totalPages} ({data.total} runs)
          </span>
          <HardwareButton disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
            Next <ChevronRight className="w-4 h-4" />
          </HardwareButton>
        </div>
      )}
    </div>
  );
};
