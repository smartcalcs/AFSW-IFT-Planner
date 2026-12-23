import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flag,
  Flame,
  Gauge,
  HeartPulse,
  Printer,
  Share2,
  ShieldAlert,
  Target,
  Timer,
  Zap,
} from 'lucide-react';
import { formatPlanForClipboard } from '../engine/planGenerator';
import { copyTextSafe } from '../utils/clipboard';
import {
  evaluateAutoTaper,
  IFT_TAPER_BANNER_TEXT,
  SHIP_ZERO_INJURY_BANNER_TEXT,
} from '../utils/taper';
import { SwbSafetyBanner } from './SwbSafetyBanner';
import type {
  AarEntry,
  AarLogMap,
  AssessmentResult,
  CandidateInputs,
  DayPlan,
  MesocyclePlan,
  PlanViewMode,
} from '../types/afsw';

interface PlanTabProps {
  inputs: CandidateInputs;
  nextIftDate: string;
  shipDate: string;
  assessment: AssessmentResult;
  plan: MesocyclePlan;
  aarLogs: AarLogMap;
  travelModeByDay: Record<string, boolean>;
  planViewMode: PlanViewMode;
  onChangePlanViewMode: (mode: PlanViewMode) => void;
  onToggleTravelMode: (dayId: string) => void;
  onUpdateAar: (dayId: string, patch: Partial<AarEntry>) => void;
  onCopyResultsForRecruiter: () => Promise<boolean>;
  onLaunchMockIftTimer: () => void;
}

const DEFAULT_AAR = (dayId: string): AarEntry => ({
  dayId,
  completed: false,
  rpe: null,
  painFlag: 'None',
  notes: '',
  updatedAt: '',
});

function renderCoachBullet(bullet: string) {
  const colonIdx = bullet.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 38) {
    const lead = bullet.slice(0, colonIdx + 1);
    const rest = bullet.slice(colonIdx + 1).trim();
    return (
      <>
        <span className="font-semibold text-white">{lead}</span>{' '}
        <span className="text-slate-200">{rest}</span>
      </>
    );
  }
  return <span className="text-slate-200">{bullet}</span>;
}

function InlineAarBox({
  day,
  aar,
  onUpdateAar,
}: {
  day: DayPlan;
  aar: AarEntry;
  onUpdateAar: (patch: Partial<AarEntry>) => void;
}) {
  return (
    <div
      data-testid={`aar-box-${day.id}`}
      className="border-t border-slate-800/80 pt-3.5 space-y-2.5 print:hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          After Action Report (Saved Locally)
        </span>
        {aar.updatedAt && (
          <span className="text-[11px] text-emerald-400/90 font-mono">Saved</span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-3">
          <label htmlFor={`rpe-${day.id}`} className="sr-only">
            Session Effort (RPE) for {day.dayLabel}
          </label>
          <select
            id={`rpe-${day.id}`}
            value={aar.rpe ?? ''}
            onChange={(e) =>
              onUpdateAar({
                rpe: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="h-11 w-full rounded-lg border border-slate-700/80 bg-[#0D131C] px-2.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
          >
            <option value="">Effort (1–10)</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
              <option key={v} value={v}>
                Effort {v} / 10
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label htmlFor={`pain-${day.id}`} className="sr-only">
            Pain Screen for {day.dayLabel}
          </label>
          <select
            id={`pain-${day.id}`}
            value={aar.painFlag}
            onChange={(e) =>
              onUpdateAar({
                painFlag: e.target.value as AarEntry['painFlag'],
              })
            }
            className={`h-11 w-full rounded-lg border bg-[#0D131C] px-2.5 text-xs focus:border-sky-400 focus:outline-none ${
              aar.painFlag === 'Stop-on-Pain Triggered'
                ? 'border-red-500/60 text-red-300'
                : aar.painFlag === 'Mild Soreness'
                  ? 'border-amber-500/50 text-amber-200'
                  : 'border-slate-700/80 text-slate-200'
            }`}
          >
            <option value="None">Pain Screen: Clean (None)</option>
            <option value="Mild Soreness">Pain Screen: Mild Soreness</option>
            <option value="Stop-on-Pain Triggered">
              Pain Screen: Stop-on-Pain Triggered
            </option>
          </select>
        </div>

        <div className="sm:col-span-5">
          <label htmlFor={`aar-notes-${day.id}`} className="sr-only">
            Training Notes for {day.dayLabel}
          </label>
          <input
            id={`aar-notes-${day.id}`}
            type="text"
            value={aar.notes}
            onChange={(e) => onUpdateAar({ notes: e.target.value })}
            placeholder="Log reps, splits, or recovery notes (no PII)..."
            className="h-11 w-full rounded-lg border border-slate-700/80 bg-[#0D131C] px-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

function DayCard({
  day,
  travelMode,
  aar,
  planViewMode,
  onToggleTravel,
  onUpdateAar,
  onLaunchMockIftTimer,
}: {
  day: DayPlan;
  travelMode: boolean;
  aar: AarEntry;
  planViewMode: PlanViewMode;
  onToggleTravel: () => void;
  onUpdateAar: (patch: Partial<AarEntry>) => void;
  onLaunchMockIftTimer: () => void;
}) {
  const isFullProtocol = planViewMode === 'full_protocol';
  const showSwbBanner = day.hasSwimBlock || day.isDryLandSwimSubstitute;
  const isMockIftDay = day.id === 'w4-d5' || day.category === 'MOCK_IFT';
  const usingBodyweight =
    travelMode && Boolean(day.bodyweightBullets && day.bodyweightBullets.length > 0);
  const bullets = usingBodyweight ? day.bodyweightBullets! : day.coachBullets;
  const protocolItems =
    usingBodyweight && day.fullProtocol.bodyweightProtocolItems
      ? day.fullProtocol.bodyweightProtocolItems
      : day.fullProtocol.protocolItems;

  return (
    <article
      data-testid={`day-card-${day.id}`}
      className={`rounded-xl border bg-[#131A24] overflow-hidden ${
        day.category === 'MOCK_IFT'
          ? 'border-amber-500/60'
          : aar.completed
            ? 'border-emerald-500/45'
            : 'border-slate-800/90'
      }`}
    >
      {/* Day Header — Title + Optional Travel Toggle + Mark Done */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-3.5 border-b border-slate-800/80 bg-[#0F1620]">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {day.category === 'MOCK_IFT' && (
              <Flag className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            )}
            <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-snug">
              {day.title}
            </h3>
          </div>

          {isFullProtocol && (
            <p className="text-xs font-mono text-sky-300/90 tabular-nums">
              ~{day.estDurationMin} min · {day.hrZoneTarget}
              {day.runMiles > 0 ? ` · ${day.runMiles} mi run` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {isMockIftDay && (
            <button
              type="button"
              data-testid="plan-launch-timer-btn"
              onClick={onLaunchMockIftTimer}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap"
            >
              <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
              Launch Mock IFT Timer
            </button>
          )}

          {day.hasStrengthBlock && day.bodyweightBullets && day.bodyweightBullets.length > 0 && (
            <button
              type="button"
              onClick={onToggleTravel}
              aria-pressed={travelMode}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                travelMode
                  ? 'border-amber-500/60 bg-amber-950/70 text-amber-200'
                  : 'border-slate-700 bg-[#1A2332] text-slate-200 hover:border-slate-500'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
              {travelMode ? 'Bodyweight Mode On' : 'Traveling / No Gym Today'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdateAar({ completed: !aar.completed })}
            aria-pressed={aar.completed}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              aar.completed
                ? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300'
                : 'border-slate-700 bg-[#0D131C] text-slate-300 hover:border-slate-500'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {aar.completed ? 'Done' : 'Mark Done'}
          </button>
        </div>
      </div>

      {/* Body Content */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Non-bypassable Red Shallow Water Blackout Banner pinned above EVERY swim workout in BOTH modes */}
        {showSwbBanner && <SwbSafetyBanner compact />}

        {usingBodyweight && (
          <p className="text-xs font-medium text-amber-300">
            Travel Mode active — swapped to bodyweight equivalents (no gym needed).
          </p>
        )}

        {!isFullProtocol ? (
          /* ================= FOCUSED MODE ================= */
          <>
            <ul className="space-y-2.5 text-sm leading-relaxed">
              {bullets.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                  />
                  <span className="min-w-0">{renderCoachBullet(bullet)}</span>
                </li>
              ))}
            </ul>

            {day.safetyReminders.length > 0 && (
              <div className="rounded-lg border border-amber-500/25 bg-amber-950/25 px-3 py-2 text-xs text-amber-200/95 space-y-1">
                {day.safetyReminders.map((rem, idx) => (
                  <p key={idx}>{rem}</p>
                ))}
              </div>
            )}
          </>
        ) : (
          /* ================= FULL PROTOCOL MODE ================= */
          <div data-testid={`full-protocol-panel-${day.id}`} className="space-y-4">
            {/* Session Intent, Energy System, Tanaka HR Zone/BPM, RPE & RIR Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#0D131C] p-3.5">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Session Intent
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {day.fullProtocol.sessionIntent}
                </p>
              </div>

              <div className="space-y-1">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Energy-System Focus
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {day.fullProtocol.energySystem}
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-800/80">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-400">
                  <HeartPulse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Tanaka HR Zone &amp; BPM
                </p>
                <p className="font-mono text-xs text-slate-100 leading-relaxed tabular-nums">
                  {day.fullProtocol.hrZoneDetail}
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-800/80">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  <Gauge className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  RPE &amp; Reps in Reserve (RIR)
                </p>
                <p className="font-mono text-xs text-slate-100 leading-relaxed tabular-nums">
                  {day.fullProtocol.rpeRirDetail}
                </p>
              </div>
            </div>

            {/* Detailed Set-by-Set Prescription with Explicit HR / RPE / RIR Targets */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Main Training Protocol &amp; Effort Targets
              </p>
              <div className="space-y-2">
                {protocolItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-800/90 bg-[#0F1620] p-3 space-y-1.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5">
                      <h4 className="text-sm font-semibold text-white">{item.label}</h4>
                      <span className="font-mono text-[11px] font-semibold text-sky-300 tabular-nums">
                        {item.effortCue}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {item.prescription}
                    </p>
                    {item.notes && (
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Cue: {item.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Active Biometric, Demographic & Progression Coaching Cues */}
            {(day.fullProtocol.coachingCues.length > 0 || day.safetyReminders.length > 0) && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-950/25 p-3.5 space-y-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Active Biometric, Demographic &amp; Progression Guardrails
                </p>
                <ul className="space-y-1.5 text-xs text-amber-100/95 leading-relaxed">
                  {day.fullProtocol.coachingCues.map((cue, idx) => (
                    <li key={`cue-${idx}`} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                      />
                      <span>{cue}</span>
                    </li>
                  ))}
                  {day.safetyReminders.map((rem, idx) => (
                    <li key={`rem-${idx}`} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                      />
                      <span>{rem}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Persistent Inline AAR Log Box in BOTH Modes */}
        <InlineAarBox day={day} aar={aar} onUpdateAar={onUpdateAar} />
      </div>
    </article>
  );
}

export function PlanTab({
  inputs,
  nextIftDate,
  shipDate,
  assessment,
  plan,
  aarLogs,
  travelModeByDay,
  planViewMode,
  onChangePlanViewMode,
  onToggleTravelMode,
  onUpdateAar,
  onCopyResultsForRecruiter,
  onLaunchMockIftTimer,
}: PlanTabProps) {
  const [selectedWeek, setSelectedWeek] = useState<1 | 2 | 3 | 4>(1);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [recruiterCopyStatus, setRecruiterCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const week = plan.weeks.find((w) => w.weekNumber === selectedWeek) ?? plan.weeks[0];
  const completedThisWeek = week.days.filter((d) => aarLogs[d.id]?.completed).length;
  const isFullProtocol = planViewMode === 'full_protocol';
  const z2Zone = assessment.heartRate.zones[1];
  const taper = evaluateAutoTaper(nextIftDate, shipDate);

  const tierShort =
    plan.tier === 1
      ? 'Tier 1 · Foundation'
      : plan.tier === 2
        ? 'Tier 2 · Competitive'
        : 'Tier 3 · Pre-Ship Pipeline';

  const handleCopyPlan = async () => {
    const summaryText = formatPlanForClipboard(
      inputs,
      assessment,
      plan,
      selectedWeek,
      planViewMode,
    );
    const ok = await copyTextSafe(summaryText);
    setCopyStatus(ok ? 'copied' : 'error');
    window.setTimeout(() => {
      setCopyStatus('idle');
    }, 2600);
  };

  const handleCopyResultsForRecruiter = async () => {
    const ok = await onCopyResultsForRecruiter();
    setRecruiterCopyStatus(ok ? 'copied' : 'error');
    window.setTimeout(() => {
      setRecruiterCopyStatus('idle');
    }, 3000);
  };

  return (
    <div className="space-y-5">
      {/* Screen View (hidden in print so the dedicated 4-week sheet prints cleanly) */}
      <div className="space-y-5 print:hidden">
        {/* Auto-Taper Banners (48-Hour IFT Taper & Final-14-Day Zero-Injury Ship Rule) */}
        {taper.iftTaperActive && (
          <section
            role="alert"
            data-testid="ift-taper-banner"
            className="flex items-start gap-3 rounded-xl border-2 border-amber-500/75 bg-amber-950/60 px-4 py-3.5 text-sm font-semibold text-amber-100 leading-relaxed"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
            <p>{IFT_TAPER_BANNER_TEXT}</p>
          </section>
        )}

        {taper.shipZeroInjuryActive && (
          <section
            role="alert"
            data-testid="ship-zero-injury-banner"
            className="flex items-start gap-3 rounded-xl border-2 border-red-500/80 bg-gradient-to-r from-red-950/80 via-red-950/70 to-amber-950/70 px-4 py-3.5 text-sm font-semibold text-red-100 leading-relaxed"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
            <p>{SHIP_ZERO_INJURY_BANNER_TEXT}</p>
          </section>
        )}

        {/* Prominent Persistent Segmented View Toggle at Top of 4-Week Plan Tab */}
        <section
          aria-label="Training Plan View Mode"
          className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                Plan Detail View
              </p>
              <p className="text-xs text-slate-400">
                Both modes execute the exact same training progression and safety rules.
              </p>
            </div>

            <div
              data-testid="plan-view-toggle"
              role="group"
              aria-label="Select 4-Week Plan View"
              className="grid grid-cols-2 gap-1 rounded-lg border border-slate-700/90 bg-[#0B0F15] p-1 w-full sm:w-auto sm:min-w-[290px]"
            >
              <button
                type="button"
                data-testid="view-mode-focused"
                aria-pressed={!isFullProtocol}
                onClick={() => onChangePlanViewMode('focused')}
                className={`min-h-[44px] rounded-md px-3.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  !isFullProtocol
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Focused
              </button>
              <button
                type="button"
                data-testid="view-mode-full-protocol"
                aria-pressed={isFullProtocol}
                onClick={() => onChangePlanViewMode('full_protocol')}
                className={`min-h-[44px] rounded-md px-3.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  isFullProtocol
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Full Protocol
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <p
              className={`leading-relaxed transition-colors ${
                !isFullProtocol ? 'text-slate-200' : 'text-slate-500'
              }`}
            >
              <span className={!isFullProtocol ? 'font-semibold text-sky-300' : 'font-semibold text-slate-400'}>
                Focused
              </span>{' '}
              — Clean, track-ready daily bullets with exact reps and target paces.
            </p>
            <p
              className={`leading-relaxed transition-colors ${
                isFullProtocol ? 'text-slate-200' : 'text-slate-500'
              }`}
            >
              <span className={isFullProtocol ? 'font-semibold text-sky-300' : 'font-semibold text-slate-400'}>
                Full Protocol
              </span>{' '}
              — Complete human-performance breakdown with HR zones, RPE/RIR targets, and progression guardrails.
            </p>
          </div>
        </section>

        {/* Top Priority Right Now Callout */}
        <section
          data-testid="top-priority-callout"
          aria-label="Top Priority Right Now"
          className="rounded-xl border border-sky-500/40 bg-[#101A28] p-4 sm:p-5 border-l-4 border-l-sky-400 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
            <Target className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
            Top Priority Right Now
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
            {plan.topPriorityTitle}
          </h2>
          <p className="text-sm text-slate-200 leading-relaxed">
            {plan.topPriorityMessage}
          </p>
        </section>

        {/* Plan Header, Actions & Week Switcher */}
        <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                4-Week Training Plan
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                {tierShort} · {assessment.track.shortLabel} ({inputs.mode} Mode) ·{' '}
                {completedThisWeek}/7 days done in Week {week.weekNumber}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
              <button
                type="button"
                data-testid="copy-plan-btn"
                onClick={handleCopyPlan}
                className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  copyStatus === 'copied'
                    ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
                    : copyStatus === 'error'
                      ? 'border-red-500/60 bg-red-950/70 text-red-200'
                      : 'border-sky-500/50 bg-sky-950/50 text-sky-100 hover:bg-sky-900/60 hover:text-white'
                }`}
              >
                {copyStatus === 'copied' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Copied!
                  </>
                ) : copyStatus === 'error' ? (
                  <>
                    <Copy className="h-4 w-4 text-red-400" aria-hidden="true" />
                    Copy Failed
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    Copy Plan for Email / Text
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="plan-copy-recruiter-btn"
                onClick={handleCopyResultsForRecruiter}
                className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  recruiterCopyStatus === 'copied'
                    ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
                    : recruiterCopyStatus === 'error'
                      ? 'border-red-500/60 bg-red-950/70 text-red-200'
                      : 'border-slate-700 bg-[#1A2332] text-slate-100 hover:border-sky-500/60 hover:text-white'
                }`}
              >
                {recruiterCopyStatus === 'copied' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    Copy Results for Recruiter
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="print-plan-btn"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap"
              >
                <Printer className="h-4 w-4 text-sky-400" aria-hidden="true" />
                Print / Save as PDF
              </button>
            </div>
          </div>

          {/* Week Switcher */}
          <div
            role="tablist"
            aria-label="Training Weeks"
            className="grid grid-cols-4 gap-1 rounded-lg bg-[#0B0F15] p-1 border border-slate-800"
          >
            {plan.weeks.map((w) => (
              <button
                key={w.weekNumber}
                type="button"
                role="tab"
                aria-selected={selectedWeek === w.weekNumber}
                onClick={() => setSelectedWeek(w.weekNumber)}
                className={`min-h-[44px] rounded-md px-1.5 sm:px-3 text-xs font-semibold transition-colors whitespace-nowrap overflow-hidden text-ellipsis ${
                  selectedWeek === w.weekNumber
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {w.weekNumber === 4 ? (
                  <>
                    <span className="sm:hidden">Wk 4</span>
                    <span className="hidden sm:inline">Wk 4 · Mock IFT</span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">Wk {w.weekNumber}</span>
                    <span className="hidden sm:inline">Week {w.weekNumber}</span>
                  </>
                )}
              </button>
            ))}
          </div>

          {plan.scheduleCapNote && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
              <span>{plan.scheduleCapNote}</span>
            </div>
          )}

          {/* Full Protocol Progression Guardrails & Physiology Strip */}
          {isFullProtocol && (
            <div
              data-testid="full-protocol-guardrails"
              className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 border-t border-slate-800/80 pt-3.5"
            >
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Polarized Run Volume
                </p>
                <p className="font-mono text-sm font-bold text-white tabular-nums">
                  {week.totalRunMiles} mi
                </p>
                <p className="font-mono text-[11px] text-sky-300 tabular-nums">
                  {week.z2RunPct}% Z2 / {week.z4RunPct}% Z4
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Tanaka HRmax
                </p>
                <p className="font-mono text-sm font-bold text-white tabular-nums">
                  {assessment.heartRate.hrMax} bpm
                </p>
                <p className="font-mono text-[11px] text-emerald-300 tabular-nums">
                  Z2 Easy: {z2Zone.minBpm}–{z2Zone.maxBpm} bpm
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Single-Run Cap (30d)
                </p>
                <p className="font-mono text-xs font-semibold text-emerald-300 leading-snug tabular-nums">
                  {week.singleRunCapCheck}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  2-Week Volume Cap
                </p>
                <p className="font-mono text-xs font-semibold text-emerald-300 leading-snug tabular-nums">
                  {week.twoWeekVolumeCapCheck}
                </p>
              </div>
            </div>
          )}

          {/* Selected Week Plain-English Summary */}
          {week.isDeload ? (
            <div
              data-testid="week4-taper-banner"
              className="rounded-lg border border-amber-500/45 bg-amber-950/35 px-4 py-3 text-sm text-amber-100 leading-relaxed"
            >
              {week.focusSummary}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
              <p>
                <span className="font-semibold text-white">Week {week.weekNumber}:</span>{' '}
                {week.theme}
              </p>
              {!isFullProtocol ? (
                <p className="text-slate-400">
                  Switch to <span className="text-sky-300 font-medium">Full Protocol</span> above for HR zones, RPE/RIR &amp; progression guardrails.
                </p>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-sky-300 font-medium">
                  <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Full Protocol Active — HR Zones, RPE/RIR &amp; Guardrails Inline
                </p>
              )}
            </div>
          )}
        </section>

        {/* Compact Warm-Up & Cool-Down Reminder Callout */}
        <aside
          data-testid="warmup-cooldown-reminder"
          aria-label="Warm-Up and Cool-Down Reminder"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-[#121923] px-4 py-3 text-xs sm:text-sm text-slate-200 leading-relaxed"
        >
          <Flame className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
          <p>
            <span className="font-semibold text-white">Warm-Up &amp; Cool-Down Reminder:</span>{' '}
            Always spend 5–10 minutes doing a dynamic warm-up before you start, and 5–10 minutes cooling down and stretching after every session.
          </p>
        </aside>

        {/* Monday–Sunday Day Cards */}
        <div className="space-y-3.5">
          {week.days.map((day) => (
            <DayCard
              key={day.id}
              day={day}
              travelMode={Boolean(travelModeByDay[day.id])}
              aar={aarLogs[day.id] ?? DEFAULT_AAR(day.id)}
              planViewMode={planViewMode}
              onToggleTravel={() => onToggleTravelMode(day.id)}
              onUpdateAar={(patch) => onUpdateAar(day.id, patch)}
              onLaunchMockIftTimer={onLaunchMockIftTimer}
            />
          ))}
        </div>
      </div>

      {/* Print-Only Full 4-Week Sheet (synced dynamically to Focused or Full Protocol view) */}
      <div className="hidden print:block space-y-5">
        {taper.iftTaperActive && (
          <div className="rounded border-2 border-amber-700 p-2.5 text-xs font-bold">
            {IFT_TAPER_BANNER_TEXT}
          </div>
        )}
        {taper.shipZeroInjuryActive && (
          <div className="rounded border-2 border-red-700 p-2.5 text-xs font-bold">
            {SHIP_ZERO_INJURY_BANNER_TEXT}
          </div>
        )}
        <div className="rounded border-2 border-slate-900 p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider">
              Top Priority Right Now
            </p>
            <p className="text-[10px] font-mono font-bold uppercase">
              Print Mode: {isFullProtocol ? 'Full Protocol' : 'Focused'}
            </p>
          </div>
          <p className="text-sm font-bold">{plan.topPriorityTitle}</p>
          <p className="text-xs leading-snug">{plan.topPriorityMessage}</p>
        </div>

        {plan.weeks.map((wk, wkIdx) => (
          <section
            key={wk.weekNumber}
            className={`space-y-3 ${wkIdx > 0 ? 'print-week-break' : ''}`}
          >
            <div className="border-b-2 border-slate-900 pb-2 space-y-1">
              <h2 className="text-base font-bold">
                Week {wk.weekNumber}: {wk.theme}
              </h2>
              <p className="text-xs">{wk.focusSummary}</p>
              {isFullProtocol && (
                <p className="text-[10px] font-mono">
                  Tanaka HRmax: {assessment.heartRate.hrMax} bpm · Run Volume: {wk.totalRunMiles} mi ({wk.z2RunPct}% Z2 / {wk.z4RunPct}% Z4) · Single-Run: {wk.singleRunCapCheck} · 2-Wk Cap: {wk.twoWeekVolumeCapCheck}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {wk.days.map((day) => {
                const travelMode = Boolean(travelModeByDay[day.id]);
                const showSwbBanner = day.hasSwimBlock || day.isDryLandSwimSubstitute;
                const bullets =
                  travelMode && day.bodyweightBullets && day.bodyweightBullets.length > 0
                    ? day.bodyweightBullets
                    : day.coachBullets;
                const protocolItems =
                  travelMode && day.fullProtocol.bodyweightProtocolItems
                    ? day.fullProtocol.bodyweightProtocolItems
                    : day.fullProtocol.protocolItems;

                return (
                  <article
                    key={day.id}
                    className="print-avoid-break rounded border border-slate-400 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-slate-300 pb-1">
                      <h3 className="text-xs font-bold">
                        {day.title}
                        {travelMode && day.bodyweightBullets ? ' (Bodyweight Travel Mode)' : ''}
                      </h3>
                      {isFullProtocol && (
                        <span className="text-[10px] font-mono">
                          ~{day.estDurationMin} min · {day.hrZoneTarget}
                        </span>
                      )}
                    </div>

                    {showSwbBanner && <SwbSafetyBanner compact />}

                    {!isFullProtocol ? (
                      <ul className="space-y-1 text-[11px] leading-snug">
                        {bullets.map((b, idx) => (
                          <li key={idx}>• {b}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="space-y-1.5 text-[10px] leading-snug">
                        <p>
                          <strong>Intent:</strong> {day.fullProtocol.sessionIntent}{' '}
                          <strong>Energy System:</strong> {day.fullProtocol.energySystem}
                        </p>
                        <p className="font-mono">
                          <strong>HR Target:</strong> {day.fullProtocol.hrZoneDetail} |{' '}
                          <strong>RPE/RIR:</strong> {day.fullProtocol.rpeRirDetail}
                        </p>
                        {day.category !== 'REST' && (
                          <p>
                            <strong>Prescribed Warm-Up:</strong> {day.fullProtocol.swtwWarmupLabel}
                          </p>
                        )}
                        <ul className="space-y-0.5">
                          {protocolItems.map((item, idx) => (
                            <li key={idx}>
                              • <strong>{item.label}:</strong> {item.prescription}{' '}
                              <span className="font-mono">[{item.effortCue}]</span>
                            </li>
                          ))}
                        </ul>
                        {day.category !== 'REST' && (
                          <p>
                            <strong>Cool-Down / Regen:</strong> SWTW Post-Workout Static Stretches (0:30–1:00 each) &amp; Soft-Tissue Checklist (Manual p. 10)
                          </p>
                        )}
                        {day.fullProtocol.coachingCues.length > 0 && (
                          <p>
                            <strong>Guardrails:</strong> {day.fullProtocol.coachingCues.join(' ')}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
