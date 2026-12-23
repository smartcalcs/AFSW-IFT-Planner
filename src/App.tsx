import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  Gauge,
} from 'lucide-react';
import afswLogo from './assets/afsw-logo.webp';
import { evaluateAssessment } from './engine/rulesEngine';
import { generateMesocyclePlan } from './engine/planGenerator';
import {
  exportStateAsJsonFile,
  getDefaultPersistedState,
  loadPersistedState,
  resolveCandidateInputs,
  sanitizeImportedState,
  savePersistedState,
} from './utils/storage';
import {
  decodeIntakeFromHash,
  formatRecruiterResultsMessage,
} from './utils/shareLink';
import { copyTextSafe } from './utils/clipboard';
import {
  clearScoreHistory,
  createCheckInFromInputs,
  loadScoreHistory,
  saveScoreHistory,
} from './utils/scoreHistory';
import { IntakeTab } from './components/IntakeTab';
import { GapDashboardTab } from './components/GapDashboardTab';
import { PlanTab } from './components/PlanTab';
import { PerformanceHubTab } from './components/PerformanceHubTab';
import { MockIftTimerModal } from './components/MockIftTimerModal';
import { ComplianceFooter } from './components/ComplianceFooter';
import type {
  AarEntry,
  ActiveTab,
  IntakeFormInputs,
  PersistedAppState,
  PlanViewMode,
  ScoreCheckIn,
} from './types/afsw';

const TABS: {
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: typeof ClipboardList;
}[] = [
  { id: 'intake', label: '1. Intake', mobileLabel: '1. Intake', icon: ClipboardList },
  { id: 'gaps', label: '2. Gap Dashboard', mobileLabel: '2. Gaps', icon: Gauge },
  { id: 'plan', label: '3. 4-Week Plan', mobileLabel: '3. Plan', icon: CalendarDays },
  { id: 'hub', label: '4. Performance Hub', mobileLabel: '4. Hub', icon: Activity },
];

function initializeAppFromUrlOrStorage(): {
  initialState: PersistedAppState;
  initialTab: ActiveTab;
  loadedFromHash: boolean;
} {
  const baseState = loadPersistedState();
  if (typeof window !== 'undefined' && window.location.hash) {
    const decodedInputs = decodeIntakeFromHash(window.location.hash);
    if (decodedInputs) {
      const mergedState: PersistedAppState = {
        ...baseState,
        inputs: decodedInputs,
      };
      savePersistedState(mergedState);
      return {
        initialState: mergedState,
        initialTab: 'gaps',
        loadedFromHash: true,
      };
    }
  }
  return {
    initialState: baseState,
    initialTab: 'intake',
    loadedFromHash: false,
  };
}

export default function App() {
  const [boot] = useState(() => initializeAppFromUrlOrStorage());
  const [state, setState] = useState<PersistedAppState>(boot.initialState);
  const [activeTab, setActiveTab] = useState<ActiveTab>(boot.initialTab);
  const [scoreHistory, setScoreHistory] = useState<ScoreCheckIn[]>(() =>
    loadScoreHistory(),
  );
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [recruiterToast, setRecruiterToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Cleanly remove #data=... from the URL after hydrating from a recruiter share link
  // and also handle same-tab #data=... navigation via hashchange.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (boot.loadedFromHash) {
      const cleanUrl = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', cleanUrl);
    }

    const handleHashChange = () => {
      if (!window.location.hash) return;
      const decodedInputs = decodeIntakeFromHash(window.location.hash);
      if (!decodedInputs) return;
      setState((prev) => {
        const merged: PersistedAppState = {
          ...prev,
          inputs: decodedInputs,
        };
        savePersistedState(merged);
        return merged;
      });
      setActiveTab('gaps');
      const cleanUrl = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', cleanUrl);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [boot.loadedFromHash]);

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  const engineInputs = useMemo(
    () => resolveCandidateInputs(state.inputs),
    [state.inputs],
  );
  const assessment = useMemo(() => evaluateAssessment(engineInputs), [engineInputs]);
  const plan = useMemo(
    () => generateMesocyclePlan(engineInputs, assessment),
    [engineInputs, assessment],
  );

  const handleChangeInputs = (nextInputs: IntakeFormInputs) => {
    setState((prev) => ({
      ...prev,
      inputs: nextInputs,
    }));
  };

  const handleToggleTravelMode = (dayId: string) => {
    setState((prev) => ({
      ...prev,
      travelModeByDay: {
        ...prev.travelModeByDay,
        [dayId]: !prev.travelModeByDay[dayId],
      },
    }));
  };

  const handleChangePlanViewMode = (mode: PlanViewMode) => {
    setState((prev) => ({
      ...prev,
      planViewMode: mode,
    }));
  };

  const handleUpdateAar = (dayId: string, patch: Partial<AarEntry>) => {
    setState((prev) => {
      const existing: AarEntry = prev.aarLogs[dayId] ?? {
        dayId,
        completed: false,
        rpe: null,
        painFlag: 'None',
        notes: '',
        updatedAt: '',
      };
      return {
        ...prev,
        aarLogs: {
          ...prev.aarLogs,
          [dayId]: {
            ...existing,
            ...patch,
            dayId,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleExportJson = () => {
    exportStateAsJsonFile(state);
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        const sanitized = sanitizeImportedState(parsed);
        if (!sanitized) {
          setImportFeedback({
            type: 'error',
            text: 'Invalid plan JSON format. Select a file exported from AFSW Readiness Planner.',
          });
          return;
        }
        setState(sanitized);
        setImportFeedback({
          type: 'success',
          text: 'Plan and AAR logs imported cleanly into browser localStorage.',
        });
      } catch {
        setImportFeedback({
          type: 'error',
          text: 'Could not parse JSON file. Verify the file is valid JSON.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    setImportFeedback(null);
    setState(getDefaultPersistedState());
  };

  const handleClearAarLogs = () => {
    setState((prev) => ({
      ...prev,
      aarLogs: {},
    }));
  };

  const handleCopyResultsForRecruiter = async (): Promise<boolean> => {
    const summary = formatRecruiterResultsMessage(state.inputs, assessment, plan);
    const ok = await copyTextSafe(summary);
    if (ok) {
      setRecruiterToast('Copied! Paste into a text or email to your recruiter');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setRecruiterToast(null);
        toastTimerRef.current = null;
      }, 3000);
    }
    return ok;
  };

  const handleLogCheckIn = () => {
    const entry = createCheckInFromInputs(engineInputs);
    setScoreHistory((prev) => {
      const next = [...prev, entry];
      saveScoreHistory(next);
      return next;
    });
  };

  const handleClearScoreHistory = () => {
    clearScoreHistory();
    setScoreHistory([]);
  };

  const handleSwitchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="print-shell min-h-screen flex flex-col bg-[#0B0F15] text-slate-100 pb-28 md:pb-0">
      {/* Solid #000000 Top Emblem Header Bar (seamless zero-border logo blending) */}
      <header
        data-testid="emblem-header"
        className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#000000] print:hidden"
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex min-h-[64px] items-center justify-between gap-2 sm:gap-4 py-2">
            {/* Brand Emblem + Title */}
            <button
              type="button"
              onClick={() => handleSwitchTab('intake')}
              className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
            >
              <img
                src={afswLogo}
                alt="USAF Special Warfare Emblem"
                data-testid="afsw-emblem-img"
                className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 object-contain border-0 bg-[#000000]"
              />
              <p className="min-w-0 font-display text-sm sm:text-lg font-bold tracking-tight text-white leading-tight">
                Air Force Special Warfare IFT &amp; DFT Readiness Planner
              </p>
            </button>

            {/* Desktop Primary Navigation */}
            <nav
              aria-label="Primary sections"
              className="hidden lg:flex items-center gap-5"
            >
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSwitchTab(tab.id)}
                    className={`relative h-12 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-400"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Primary Export Action (hidden on mobile; Export/Import lives in Intake card) */}
            <div className="hidden sm:block shrink-0">
              <button
                type="button"
                onClick={handleExportJson}
                aria-label="Export Plan (.json)"
                className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#131A24] px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span>Export Plan (.json)</span>
              </button>
            </div>
          </div>

          {/* Tablet (md to lg) horizontal nav strip */}
          <nav
            aria-label="Tablet sections"
            className="hidden md:flex lg:hidden items-center gap-6 border-t border-slate-800/80"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSwitchTab(tab.id)}
                  className={`relative h-11 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Print-Only Emblem Header (preserved cleanly at top of printed PDFs) */}
      <div className="hidden print:flex print-header-emblem items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src={afswLogo}
            alt="USAF Special Warfare Emblem"
            className="h-12 w-12 object-contain border-0 bg-[#000000]"
          />
          <div>
            <p className="font-display text-lg font-bold tracking-tight text-white">
              Air Force Special Warfare IFT &amp; DFT Readiness Planner
            </p>
            <p className="text-[11px] text-slate-300">
              {assessment.track.label} ({state.inputs.mode} Mode)
            </p>
          </div>
        </div>
        <div className="text-right font-mono text-[10px] text-slate-300">
          <p>{assessment.tierLabel}</p>
          <p>
            {assessment.phase} · {assessment.phaseWeeksLabel} ·{' '}
            {state.planViewMode === 'full_protocol' ? 'Full Protocol' : 'Focused'}
          </p>
        </div>
      </div>

      {/* Main Content Canvas */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 lg:px-8 pt-6 print:px-0 print:pt-0">
        {activeTab === 'intake' && (
          <IntakeTab
            inputs={state.inputs}
            onChangeInputs={handleChangeInputs}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onResetDefaults={handleResetDefaults}
            onContinueToGaps={() => handleSwitchTab('gaps')}
            importFeedback={importFeedback}
          />
        )}

        {activeTab === 'gaps' && (
          <GapDashboardTab
            inputs={engineInputs}
            assessment={assessment}
            scoreHistory={scoreHistory}
            onLogCheckIn={handleLogCheckIn}
            onClearScoreHistory={handleClearScoreHistory}
            onCopyResultsForRecruiter={handleCopyResultsForRecruiter}
            onOpenPlan={() => handleSwitchTab('plan')}
          />
        )}

        {activeTab === 'plan' && (
          <PlanTab
            inputs={engineInputs}
            nextIftDate={state.inputs.nextIftDate}
            shipDate={state.inputs.shipDate}
            assessment={assessment}
            plan={plan}
            aarLogs={state.aarLogs}
            travelModeByDay={state.travelModeByDay}
            planViewMode={state.planViewMode}
            onChangePlanViewMode={handleChangePlanViewMode}
            onToggleTravelMode={handleToggleTravelMode}
            onUpdateAar={handleUpdateAar}
            onCopyResultsForRecruiter={handleCopyResultsForRecruiter}
            onLaunchMockIftTimer={() => setIsTimerOpen(true)}
          />
        )}

        {activeTab === 'hub' && (
          <PerformanceHubTab
            assessment={assessment}
            aarLogs={state.aarLogs}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onClearAarLogs={handleClearAarLogs}
            onLaunchMockIftTimer={() => setIsTimerOpen(true)}
          />
        )}
      </main>

      {/* Built-in Mock IFT Sequence & Rest Timer Modal */}
      <MockIftTimerModal
        open={isTimerOpen}
        track={assessment.track}
        onClose={() => setIsTimerOpen(false)}
      />

      {/* 3-Second Recruiter Copy Confirmation Toast */}
      {recruiterToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="recruiter-copy-toast"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-xl border border-emerald-500/60 bg-[#0D1E1B]/95 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-100 shadow-2xl backdrop-blur-md flex items-center gap-2.5 print:hidden"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{recruiterToast}</span>
        </div>
      )}

      {/* Persistent Support & Compliance Footer (visible on all tabs and printed plans) */}
      <ComplianceFooter />

      {/* Mobile Bottom Tab Bar (Thumb-Zone Ergonomics, >=44px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800/90 bg-[#000000]/95 backdrop-blur-md md:hidden print:hidden"
      >
        <div className="grid grid-cols-4 h-16">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSwitchTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isActive ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {tab.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
