import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CalendarDays,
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
import { IntakeTab } from './components/IntakeTab';
import { GapDashboardTab } from './components/GapDashboardTab';
import { PlanTab } from './components/PlanTab';
import { PerformanceHubTab } from './components/PerformanceHubTab';
import { ComplianceFooter } from './components/ComplianceFooter';
import type {
  AarEntry,
  ActiveTab,
  IntakeFormInputs,
  PersistedAppState,
  PlanViewMode,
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

export default function App() {
  const [state, setState] = useState<PersistedAppState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('intake');
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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

  const handleSwitchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="print-shell min-h-screen flex flex-col bg-[#0B0F15] text-slate-100 pb-20 md:pb-0">
      {/* Solid #000000 Top Emblem Header Bar (seamless zero-border logo blending) */}
      <header
        data-testid="emblem-header"
        className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#000000] print:hidden"
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex min-h-[64px] items-center justify-between gap-2 sm:gap-4 py-2">
            {/* Brand Emblem + Title + Zero-PII Badge */}
            <button
              type="button"
              onClick={() => handleSwitchTab('intake')}
              className="flex items-center gap-2 sm:gap-3.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
            >
              <img
                src={afswLogo}
                alt="USAF Special Warfare Emblem"
                data-testid="afsw-emblem-img"
                className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 object-contain border-0 bg-[#000000]"
              />
              <div className="min-w-0">
                <p className="font-display text-[13px] sm:text-lg font-bold tracking-tight text-white leading-snug">
                  AFSW IFT &amp; DFT Readiness Planner
                </p>
                <span className="mt-0.5 block text-[10px] sm:text-[11px] font-medium text-slate-400 tracking-wide">
                  100% On-Device • Zero PII
                </span>
              </div>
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

            {/* Primary Export Action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={handleExportJson}
                aria-label="Export Plan (.json)"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#131A24] px-2.5 sm:px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Export Plan (.json)</span>
                <span className="sm:hidden">JSON</span>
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
              AFSW IFT &amp; DFT Readiness Planner
            </p>
            <p className="text-[11px] text-slate-300">
              100% On-Device • Zero PII • {assessment.track.label} ({state.inputs.mode} Mode)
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
            onOpenPlan={() => handleSwitchTab('plan')}
          />
        )}

        {activeTab === 'plan' && (
          <PlanTab
            inputs={engineInputs}
            assessment={assessment}
            plan={plan}
            aarLogs={state.aarLogs}
            travelModeByDay={state.travelModeByDay}
            planViewMode={state.planViewMode}
            onChangePlanViewMode={handleChangePlanViewMode}
            onToggleTravelMode={handleToggleTravelMode}
            onUpdateAar={handleUpdateAar}
          />
        )}

        {activeTab === 'hub' && (
          <PerformanceHubTab
            assessment={assessment}
            aarLogs={state.aarLogs}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onClearAarLogs={handleClearAarLogs}
          />
        )}
      </main>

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
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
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
