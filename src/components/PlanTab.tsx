import { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Dumbbell,
  Flag,
  Flame,
  Printer,
  Share2,
  ShieldAlert,
  Target,
  Timer,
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
} from '../types/afsw';

interface PlanTabProps {
  inputs: CandidateInputs;
  nextIftDate: string;
  shipDate: string;
  assessment: AssessmentResult;
  plan: MesocyclePlan;
  aarLogs: AarLogMap;
  travelModeByDay: Record<string, boolean>;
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
          <label htmlFor={`effort-${day.id}`} className="sr-only">
            Session Effort for {day.dayLabel}
          </label>
          <select
            id={`effort-${day.id}`}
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
  isBodyweightPlan,
  travelMode,
  aar,
  onToggleTravel,
  onUpdateAar,
  onLaunchMockIftTimer,
}: {
  day: DayPlan;
  isBodyweightPlan: boolean;
  travelMode: boolean;
  aar: AarEntry;
  onToggleTravel: () => void;
  onUpdateAar: (patch: Partial<AarEntry>) => void;
  onLaunchMockIftTimer: () => void;
}) {
  const showSwbBanner = day.hasSwimBlock || day.isDryLandSwimSubstitute;
  const isMockIftDay = day.id === 'w4-d5' || day.category === 'MOCK_IFT';
  const usingBodyweight =
    !isBodyweightPlan &&
    travelMode &&
    Boolean(day.bodyweightBullets && day.bodyweightBullets.length > 0);
  const bullets = usingBodyweight ? day.bodyweightBullets! : day.coachBullets;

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
      {/* Day Header — Title + Duration/Effort + Optional Travel Toggle + Mark Done */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-3.5 border-b border-slate-800/80 bg-[#0F1620]">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {day.category === 'MOCK_IFT' && (
              <Flag className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            )}
            <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-snug">
              {day.title}
            </h3>
          </div>
          {day.category !== 'REST' && (
            <p className="text-xs text-slate-400">
              ~{day.estDurationMin} min · {day.hrZoneTarget}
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

          {!isBodyweightPlan &&
            day.hasStrengthBlock &&
            day.bodyweightBullets &&
            day.bodyweightBullets.length > 0 && (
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

      {/* Body Content — Single Clean Track-Ready Bulleted View */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Non-bypassable Red Shallow Water Blackout Banner pinned above EVERY swim workout */}
        {showSwbBanner && <SwbSafetyBanner compact />}

        {usingBodyweight && (
          <p className="text-xs font-medium text-amber-300">
            Travel Mode active — swapped to bodyweight equivalents (no gym needed).
          </p>
        )}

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

        {/* Persistent Inline AAR Log Box */}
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
  const taper = evaluateAutoTaper(nextIftDate, shipDate);

  const tierShort =
    plan.tier === 1
      ? 'Tier 1 · Foundation'
      : plan.tier === 2
        ? 'Tier 2 · Competitive'
        : 'Tier 3 · Pre-Ship Pipeline';

  const handleCopyPlan = async () => {
    const summaryText = formatPlanForClipboard(inputs, assessment, plan, selectedWeek);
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

  const handlePrintPlan = () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  const planRenderKey = `${plan.generatedForTrack}-${plan.equipment}-${plan.effectiveTrainingDays}-${inputs.poolDays}-${plan.impactLevel}-${plan.impactYears}-${plan.priorInjury12m ? 'inj' : 'noinj'}`;
  const isBodyweightPlan = plan.equipment === 'Bodyweight';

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
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  4-Week Training Plan
                </h1>
                <span
                  data-testid="plan-equipment-badge"
                  className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-950/60 px-2.5 py-1 text-xs font-semibold text-sky-200"
                >
                  <Dumbbell className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                  Equipment Access: {plan.equipment}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">
                {tierShort} · {assessment.track.shortLabel} ({inputs.mode} Mode) ·{' '}
                {plan.effectiveTrainingDays} days/wk · Impact: {plan.impactLevel} ({plan.impactYears} yr) ·{' '}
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
                onClick={handlePrintPlan}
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

          {plan.injuryProtectiveRampNotice && (
            <div
              role="alert"
              data-testid="injury-protective-ramp-notice"
              className="flex items-start gap-2.5 rounded-lg border border-red-500/45 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-100 leading-relaxed"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
              <span>{plan.injuryProtectiveRampNotice}</span>
            </div>
          )}

          {plan.scheduleCapNote && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
              <span>{plan.scheduleCapNote}</span>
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
            <div className="border-t border-slate-800/80 pt-3 text-xs text-slate-300 space-y-1">
              <p>
                <span className="font-semibold text-white">Week {week.weekNumber}:</span>{' '}
                {week.theme}
              </p>
              <p
                data-testid="plan-impact-ramp-summary"
                className="text-slate-400"
              >
                Running Progression: {plan.impactRampSummary} · Week {week.weekNumber} Run Volume:{' '}
                <span className="font-mono text-slate-200">{week.totalRunMiles} mi</span>
              </p>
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
        <div key={planRenderKey} className="space-y-3.5">
          {week.days.map((day) => (
            <DayCard
              key={`${planRenderKey}-${day.id}`}
              day={day}
              isBodyweightPlan={isBodyweightPlan}
              travelMode={Boolean(travelModeByDay[day.id])}
              aar={aarLogs[day.id] ?? DEFAULT_AAR(day.id)}
              onToggleTravel={() => onToggleTravelMode(day.id)}
              onUpdateAar={(patch) => onUpdateAar(day.id, patch)}
              onLaunchMockIftTimer={onLaunchMockIftTimer}
            />
          ))}
        </div>
      </div>

      {/* Print-Only Full 4-Week Track-Ready Sheet */}
      <div key={`print-${planRenderKey}`} className="hidden print:block space-y-5">
        <div
          data-testid="print-equipment-line"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400 pb-2 text-xs font-semibold"
        >
          <span>
            Equipment Access: {plan.equipment} · {plan.effectiveTrainingDays} training days/wk
            {assessment.track.hasWaterEvents ? ` · Pool: ${inputs.poolDays}/wk` : ''}
          </span>
          <span>
            Impact: {plan.impactLevel} ({plan.impactYears} yr) · {tierShort} ·{' '}
            {assessment.track.shortLabel} ({inputs.mode} Mode)
          </span>
        </div>
        <p data-testid="print-impact-ramp-line" className="text-[11px]">
          <strong>Running Progression:</strong> {plan.impactRampSummary}
        </p>
        {plan.injuryProtectiveRampNotice && (
          <div
            data-testid="print-injury-protective-ramp-notice"
            className="rounded border-2 border-red-700 p-2.5 text-xs font-semibold"
          >
            {plan.injuryProtectiveRampNotice}
          </div>
        )}
        {plan.scheduleCapNote && (
          <div className="rounded border border-amber-700 p-2 text-[11px] font-medium">
            {plan.scheduleCapNote}
          </div>
        )}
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
          <p className="text-[10px] font-bold uppercase tracking-wider">
            Top Priority Right Now
          </p>
          <p className="text-sm font-bold">{plan.topPriorityTitle}</p>
          <p className="text-xs leading-snug">{plan.topPriorityMessage}</p>
        </div>

        {plan.weeks.map((wk, wkIdx) => (
          <section
            key={wk.weekNumber}
            className={`space-y-3 ${wkIdx > 0 ? 'print-week-break' : ''}`}
          >
            <div className="border-b-2 border-slate-900 pb-2 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-bold">
                  Week {wk.weekNumber}: {wk.theme}
                </h2>
                {!wk.isDeload && (
                  <span className="text-[11px] font-mono">
                    Run Volume: {wk.totalRunMiles} mi
                  </span>
                )}
              </div>
              <p className="text-xs">{wk.focusSummary}</p>
            </div>

            <div className="space-y-2.5">
              {wk.days.map((day) => {
                const travelMode = !isBodyweightPlan && Boolean(travelModeByDay[day.id]);
                const showSwbBanner = day.hasSwimBlock || day.isDryLandSwimSubstitute;
                const bullets =
                  travelMode && day.bodyweightBullets && day.bodyweightBullets.length > 0
                    ? day.bodyweightBullets
                    : day.coachBullets;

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
                      {day.category !== 'REST' && (
                        <span className="text-[10px] font-mono">
                          ~{day.estDurationMin} min · {day.hrZoneTarget}
                        </span>
                      )}
                    </div>

                    {showSwbBanner && <SwbSafetyBanner compact />}

                    <ul className="space-y-1 text-[11px] leading-snug">
                      {bullets.map((b, idx) => (
                        <li key={idx}>• {b}</li>
                      ))}
                    </ul>

                    {day.safetyReminders.length > 0 && (
                      <div
                        data-testid={`print-reminders-${day.id}`}
                        className="rounded border border-amber-700/80 px-2 py-1 text-[10px] leading-snug space-y-0.5"
                      >
                        {day.safetyReminders.map((rem, idx) => (
                          <p key={idx}>
                            <strong>Safety:</strong> {rem}
                          </p>
                        ))}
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
