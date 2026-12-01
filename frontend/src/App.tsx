import React, { Suspense, lazy, useState } from 'react';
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
import { ErrorBoundary } from './components/ErrorBoundary';
import { IntroHomeScreen } from './components/IntroHomeScreen';
import { Navbar, type AppView } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';

const LabWorkspace = lazy(() =>
  import('./components/LabWorkspace').then((m) => ({ default: m.LabWorkspace })),
);
const CatalogView = lazy(() =>
  import('./components/CatalogView').then((m) => ({ default: m.CatalogView })),
);
const ClassroomPanel = lazy(() =>
  import('./components/ClassroomPanel').then((m) => ({ default: m.ClassroomPanel })),
);
const HistoryDashboard = lazy(() =>
  import('./components/HistoryDashboard').then((m) => ({ default: m.HistoryDashboard })),
);
const BlueprintModal = lazy(() =>
  import('./components/BlueprintModal').then((m) => ({ default: m.BlueprintModal })),
);
const LoginScreen = lazy(() =>
  import('./components/LoginScreen').then((m) => ({ default: m.LoginScreen })),
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal })),
);

function preloadLabChunks(): void {
  void import('./components/LabWorkspace');
}

const SKIP_INTRO_KEY = 'ql_skip_intro';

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

function getInitialView(): AppView {
  if (typeof window !== 'undefined') {
    const hasExpQuery = Boolean(new URLSearchParams(window.location.search).get('exp'));
    const skipIntro = localStorage.getItem(SKIP_INTRO_KEY) === 'true';
    if (hasExpQuery || skipIntro) {
      return 'lab';
    }
  }
  return 'home';
}

const Shell: React.FC = () => {
  const { lastNotice, clearNotice } = useAuth();
  const [view, setView] = useState<AppView>(getInitialView);
  const [skipIntroNextTime, setSkipIntroNextTime] = useState<boolean>(
    () => typeof window !== 'undefined' && localStorage.getItem(SKIP_INTRO_KEY) === 'true',
  );
  const [activeExp, setActiveExp] = useState<ExperimentBlueprint>(getInitialExperiment);
  const [params, setParams] = useState<SimulationParams>(() => getDefaultParams(activeExp));
  const [architectQuery, setArchitectQuery] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState<'STUDENT' | 'TEACHER' | undefined>(
    undefined,
  );
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const handleToggleSkipIntro = (skip: boolean) => {
    setSkipIntroNextTime(skip);
    if (skip) {
      localStorage.setItem(SKIP_INTRO_KEY, 'true');
    } else {
      localStorage.removeItem(SKIP_INTRO_KEY);
    }
  };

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

  const openAuthModalWithRole = (initialRole?: 'STUDENT' | 'TEACHER') => {
    setAuthInitialRole(initialRole);
    setAuthModalOpen(true);
  };

  const handleResumeSaved = (record: SavedSimulationRecord) => {
    const exp = findExperimentByIdOrSlug(record.experimentId) ?? EXPERIMENTS_CATALOG[0];
    launchExperiment(exp, { ...getDefaultParams(exp), ...record.variables });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {view !== 'home' && (
        <Navbar
          activeView={view}
          onChangeView={setView}
          onOpenArchitect={(q) => setArchitectQuery(q)}
          onOpenAuthModal={() => openAuthModalWithRole()}
          onOpenProfileModal={() => setProfileModalOpen(true)}
        />
      )}

      {view !== 'home' && lastNotice && (
        <div className="max-w-[1460px] w-full mx-auto px-3 sm:px-5 mt-3">
          <div className="lab-panel px-4 py-2.5 border-[var(--accent-primary)] flex items-center justify-between text-xs font-mono-tech">
            <span className="text-[var(--accent-primary)]">{lastNotice}</span>
            <button type="button" onClick={clearNotice} aria-label="Dismiss notice">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {view === 'home' ? (
        <IntroHomeScreen
          activeExperiment={activeExp}
          onSelectExperiment={(exp) => {
            setActiveExp(exp);
            setParams(getDefaultParams(exp));
          }}
          onPreloadLab={preloadLabChunks}
          onEnterLab={(preset) => {
            if (preset) {
              launchExperiment(preset);
            } else {
              setView('lab');
            }
          }}
          onEnterClassrooms={() => setView('classrooms')}
          onOpenAuth={openAuthModalWithRole}
          skipIntroNextTime={skipIntroNextTime}
          onToggleSkipIntro={handleToggleSkipIntro}
          modalOpen={authModalOpen}
        />
      ) : (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-12">
              <div className="lab-panel px-5 py-3 text-xs font-mono-tech opacity-80">
                Initializing 3D Physics Workspace...
              </div>
            </div>
          }
        >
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
        </Suspense>
      )}

      {architectQuery !== null && (
        <Suspense fallback={null}>
          <BlueprintModal
            initialQuery={architectQuery}
            onClose={() => setArchitectQuery(null)}
            onLaunchBlueprint={(bp) => launchExperiment(bp)}
          />
        </Suspense>
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialRole={authInitialRole}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          if (view === 'home') {
            setView('lab');
          }
        }}
      />

      {profileModalOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            onClose={() => setProfileModalOpen(false)}
            onOpenHistory={() => setView('history')}
            onOpenClassrooms={() => setView('classrooms')}
          />
        </Suspense>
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
