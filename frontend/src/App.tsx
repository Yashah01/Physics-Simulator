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
import { AuthModal } from './components/AuthModal';
import { BlueprintModal } from './components/BlueprintModal';
import { CatalogView } from './components/CatalogView';
import { ClassroomPanel } from './components/ClassroomPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExperimentRoulette } from './components/ExperimentRoulette';
import { HistoryDashboard } from './components/HistoryDashboard';
import { LabWorkspace } from './components/LabWorkspace';
import { LoginScreen } from './components/LoginScreen';
import { Navbar, type AppView } from './components/Navbar';
import { ProfileModal } from './components/ProfileModal';
import { ProtectedRoute } from './components/ProtectedRoute';

function getDefaultParams(exp: ExperimentBlueprint): SimulationParams {
  const out: SimulationParams = {};
  for (const s of exp.sliders) out[s.key] = s.defaultValue;
  for (const t of exp.toggles) out[t.key] = t.defaultValue;
  return out;
}

function getInitialExperiment(): ExperimentBlueprint {
  if (typeof window !== 'undefined') {
    const queryExp = new URLSearchParams(window.location.search).get('exp');
    if (queryExp) {
      const matched = findExperimentByIdOrSlug(queryExp);
      if (matched) return matched;
    }
  }
  return EXPERIMENTS_CATALOG[0];
}

const Shell: React.FC = () => {
  const { lastNotice, clearNotice } = useAuth();
  const [view, setView] = useState<AppView>('lab');
  const [activeExp, setActiveExp] = useState<ExperimentBlueprint>(getInitialExperiment);
  const [params, setParams] = useState<SimulationParams>(() => getDefaultParams(activeExp));
  const [architectQuery, setArchitectQuery] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const launchExperiment = (exp: ExperimentBlueprint, customParams?: SimulationParams) => {
    setActiveExp(exp);
    setParams(customParams ?? getDefaultParams(exp));
    setView('lab');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('exp', exp.id);
      window.history.replaceState(null, '', url.toString());
    }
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
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenProfileModal={() => setProfileModalOpen(true)}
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

      <main className={`flex-1 p-3 sm:p-5 ${view === 'lab' ? 'pb-48 sm:pb-44' : ''}`}>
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
          <ProtectedRoute
            onRedirectLogin={() => setAuthModalOpen(true)}
            onGoLab={() => setView('lab')}
          >
            <HistoryDashboard
              onResumeSimulation={handleResumeSaved}
              onOpenLogin={() => setAuthModalOpen(true)}
            />
          </ProtectedRoute>
        )}

        {view === 'classrooms' && (
          <ProtectedRoute
            allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}
            onRedirectLogin={() => setAuthModalOpen(true)}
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

      {view === 'lab' && (
        <ExperimentRoulette
          activeExperiment={activeExp}
          onSelectExperiment={(exp) => launchExperiment(exp)}
          keyboardDisabled={authModalOpen || profileModalOpen || architectQuery !== null}
        />
      )}

      {architectQuery !== null && (
        <BlueprintModal
          initialQuery={architectQuery}
          onClose={() => setArchitectQuery(null)}
          onLaunchBlueprint={(bp) => launchExperiment(bp)}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => setAuthModalOpen(false)}
      />

      {profileModalOpen && (
        <ProfileModal
          onClose={() => setProfileModalOpen(false)}
          onOpenHistory={() => setView('history')}
          onOpenClassrooms={() => setView('classrooms')}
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
