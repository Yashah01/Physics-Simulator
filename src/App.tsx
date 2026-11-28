import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { EXPERIMENTS_CATALOG, findExperimentByIdOrSlug } from './data/experimentsCatalog';
import type {
  ExperimentBlueprint,
  SavedSimulationRecord,
  SimulationParams,
} from './types/experiment';
import { BlueprintModal } from './components/BlueprintModal';
import { CatalogView } from './components/CatalogView';
import { ClassroomPanel } from './components/ClassroomPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryDashboard } from './components/HistoryDashboard';
import { LabWorkspace } from './components/LabWorkspace';
import { LoginScreen } from './components/LoginScreen';
import { Navbar, type AppView } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';

function getDefaultParams(exp: ExperimentBlueprint): SimulationParams {
  const out: SimulationParams = {};
  for (const s of exp.sliders) out[s.key] = s.defaultValue;
  for (const t of exp.toggles) out[t.key] = t.defaultValue;
  return out;
}

const Shell: React.FC = () => {
  const { lastNotice, clearNotice } = useAuth();
  const [view, setView] = useState<AppView>('lab');
  const [activeExp, setActiveExp] = useState<ExperimentBlueprint>(EXPERIMENTS_CATALOG[0]);
  const [params, setParams] = useState<SimulationParams>(() =>
    getDefaultParams(EXPERIMENTS_CATALOG[0]),
  );
  const [architectQuery, setArchitectQuery] = useState<string | null>(null);

  const launchExperiment = (exp: ExperimentBlueprint, customParams?: SimulationParams) => {
    setActiveExp(exp);
    setParams(customParams ?? getDefaultParams(exp));
    setView('lab');
  };

  const handleResumeSaved = (record: SavedSimulationRecord) => {
    const exp = findExperimentByIdOrSlug(record.experimentId) ?? EXPERIMENTS_CATALOG[0];
    launchExperiment(exp, { ...getDefaultParams(exp), ...record.variables });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar
        activeView={view}
        onChangeView={setView}
        onOpenArchitect={(q) => setArchitectQuery(q)}
      />

      {lastNotice && (
        <div className="max-w-[1460px] w-full mx-auto px-3 sm:px-5 mt-3">
          <div className="lab-panel px-4 py-2.5 border-[var(--accent-primary)] flex items-center justify-between text-xs font-mono-tech">
            <span className="text-[var(--accent-primary)]">{lastNotice}</span>
            <button type="button" onClick={clearNotice} aria-label="Dismiss notice">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 p-3 sm:p-5">
        {view === 'lab' && (
          <LabWorkspace
            experiment={activeExp}
            params={params}
            onParamsChange={setParams}
            onResetDefaults={() => setParams(getDefaultParams(activeExp))}
          />
        )}

        {view === 'catalog' && (
          <CatalogView
            activeExperimentId={activeExp.id}
            onSelectExperiment={(exp) => launchExperiment(exp)}
            onOpenArchitect={(q) => setArchitectQuery(q)}
          />
        )}

        {view === 'history' && (
          <ProtectedRoute onRedirectLogin={() => setView('login')} onGoLab={() => setView('lab')}>
            <HistoryDashboard
              onResumeSimulation={handleResumeSaved}
              onOpenLogin={() => setView('login')}
            />
          </ProtectedRoute>
        )}

        {view === 'classrooms' && (
          <ProtectedRoute
            allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}
            onRedirectLogin={() => setView('login')}
            onGoLab={() => setView('lab')}
          >
            <ClassroomPanel
              onLaunchExperiment={(expId) => {
                const found = findExperimentByIdOrSlug(expId);
                if (found) launchExperiment(found);
              }}
            />
          </ProtectedRoute>
        )}

        {view === 'login' && <LoginScreen onSuccess={() => setView('history')} />}
      </main>

      {architectQuery !== null && (
        <BlueprintModal
          initialQuery={architectQuery}
          onClose={() => setArchitectQuery(null)}
          onLaunchBlueprint={(bp) => launchExperiment(bp)}
        />
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
