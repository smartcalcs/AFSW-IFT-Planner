import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardPlus,
  Printer,
  Share2,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { computeBaselineVsLatestDeltas } from '../utils/scoreHistory';
import type {
  AssessmentResult,
  CandidateInputs,
  EventStatus,
  ScoreCheckIn,
} from '../types/afsw';

interface GapDashboardTabProps {
  inputs: CandidateInputs;
  assessment: AssessmentResult;
  scoreHistory: ScoreCheckIn[];
  onLogCheckIn: () => void;
  onClearScoreHistory: () => void;
  onCopyResultsForRecruiter: () => Promise<boolean>;
  onOpenPlan: () => void;
}

function statusBadgeStyle(status: EventStatus): { label: string; className: string } {
  switch (status) {
    case 'COMPETITIVE':
      return {
        label: 'Competitive',
        className: 'border-emerald-500/40 bg-emerald-950/70 text-emerald-300',
      };
    case 'MIN_MET':
      return {
        label: 'Min Met',
        className: 'border-amber-500/40 bg-amber-950/70 text-amber-300',
      };
    case 'NOT_TESTED':
      return {
        label: 'Not Tested',
        className: 'border-red-500/40 bg-red-950/70 text-red-300',
      };
    case 'BELOW_MIN':
    default:
      return {
        label: 'Below Min',
        className: 'border-red-500/40 bg-red-950/70 text-red-300',
      };
  }
}

function tierTone(tier: 1 | 2 | 3) {
  if (tier === 3) return 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300';
  if (tier === 2) return 'border-amber-500/40 bg-amber-950/60 text-amber-300';
  return 'border-red-500/40 bg-red-950/60 text-red-300';
}

function mskiTone(risk: AssessmentResult['mskiRiskTier']) {
  if (risk === 'LOW') return 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300';
  if (risk === 'MODERATE') return 'border-amber-500/40 bg-amber-950/60 text-amber-300';
  return 'border-red-500/40 bg-red-950/60 text-red-300';
}

export function GapDashboardTab({
  inputs,
  assessment,
  scoreHistory,
  onLogCheckIn,
  onClearScoreHistory,
  onCopyResultsForRecruiter,
  onOpenPlan,
}: GapDashboardTabProps) {
  const [checkInSaved, setCheckInSaved] = useState(false);
  const [recruiterCopyStatus, setRecruiterCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const {
    track,
    biometrics,
    eventGaps,
    tier,
    tierLabel,
    phase,
    phaseWeeksLabel,
    phaseRationale,
    ruckingGatedOff,
    ruckingRuleSummary,
    mskiRiskTier,
    mskiFactors,
    modifiers,
    scheduleCapNote,
  } = assessment;

  const progressDeltas = computeBaselineVsLatestDeltas(scoreHistory, track);
  const baselineEntry = scoreHistory[0];
  const latestEntry = scoreHistory[scoreHistory.length - 1];

  const handleLogClick = () => {
    onLogCheckIn();
    setCheckInSaved(true);
    window.setTimeout(() => setCheckInSaved(false), 2400);
  };

  const handleCopyForRecruiter = async () => {
    const ok = await onCopyResultsForRecruiter();
    setRecruiterCopyStatus(ok ? 'copied' : 'error');
    window.setTimeout(() => setRecruiterCopyStatus('idle'), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Check-In Action Bar (localStorage Score History) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#131A24] px-4 sm:px-5 py-3.5 print:hidden">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-semibold text-white">
            Local Progress Check-Ins (Zero PII)
          </p>
          <p className="text-xs text-slate-400">
            {scoreHistory.length === 0
              ? 'Save today’s scores to establish your baseline, then log future Mock IFTs to see exact deltas.'
              : scoreHistory.length === 1
                ? `Baseline logged on ${baselineEntry.date}. Log one more check-in after training to compare Then vs. Now.`
                : `${scoreHistory.length} check-ins saved locally (${baselineEntry.date} → ${latestEntry.date}).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="gaps-copy-recruiter-btn"
            onClick={handleCopyForRecruiter}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              recruiterCopyStatus === 'copied'
                ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
                : recruiterCopyStatus === 'error'
                  ? 'border-red-500/60 bg-red-950/70 text-red-200'
                  : 'border-slate-700 bg-[#1A2332] text-slate-100 hover:border-sky-500/60 hover:text-white'
            }`}
          >
            {recruiterCopyStatus === 'copied' ? (
              <>
                <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                Copy Results for Recruiter
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="log-checkin-btn"
            onClick={handleLogClick}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              checkInSaved
                ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
                : 'border-sky-500/60 bg-sky-600 text-white hover:bg-sky-500'
            }`}
          >
            {checkInSaved ? (
              <>
                <Check className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                Check-In Saved!
              </>
            ) : (
              <>
                <ClipboardPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Log Check-In / Mock IFT
              </>
            )}
          </button>
        </div>
      </div>

      {/* Compact "Progress: Baseline vs. Latest" Card (rendered when 2+ entries exist) */}
      {progressDeltas.length > 0 && baselineEntry && latestEntry && (
        <section
          data-testid="progress-baseline-latest-card"
          aria-label="Progress: Baseline vs. Latest"
          className="rounded-xl border border-emerald-500/35 bg-[#101C1F] p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                Progress: Baseline vs. Latest
              </h2>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                ({baselineEntry.date} → {latestEntry.date} · {scoreHistory.length} logs)
              </span>
            </div>

            <button
              type="button"
              data-testid="clear-history-btn"
              onClick={onClearScoreHistory}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D131C] px-3 text-xs font-medium text-slate-300 hover:border-red-500/50 hover:text-red-300 transition-colors print:hidden"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {progressDeltas.map((row) => (
              <div
                key={row.id}
                className="rounded-lg border border-slate-800/90 bg-[#0B1218] p-3 space-y-1"
              >
                <p className="text-[11px] font-medium text-slate-400">{row.label}</p>
                <p className="font-mono text-xs sm:text-sm font-bold text-white tabular-nums">
                  {row.baselineDisplay} → {row.latestDisplay}
                </p>
                <p
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    row.direction === 'improved'
                      ? 'text-emerald-300'
                      : row.direction === 'declined'
                        ? 'text-red-300'
                        : 'text-slate-400'
                  }`}
                >
                  ({row.deltaDisplay})
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
      {/* Dominant Focal Anchor: Readiness Tier & Phase Routing */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-400">
              {track.label} · {inputs.mode === 'DFT' ? 'DFT (Land Only) Mode' : 'Full IFT Mode'} · {track.effectiveDate}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {tierLabel}
            </h1>
            <ul className="space-y-1 text-sm text-slate-300">
              {phaseRationale.map((line, i) => (
                <li key={i} className="leading-relaxed">
                  {line}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 lg:w-80">
            <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3">
              <p className="text-[11px] text-slate-400">Readiness Tier</p>
              <span
                className={`mt-1.5 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold font-mono ${tierTone(tier)}`}
              >
                Tier {tier}
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3">
              <p className="text-[11px] text-slate-400">Assigned Phase</p>
              <p className="mt-1.5 text-sm font-bold text-white font-mono tabular-nums">
                {phase}
              </p>
              <p className="text-[11px] text-slate-400">{phaseWeeksLabel}</p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3">
              <p className="text-[11px] text-slate-400">MSKI Risk Tier</p>
              <span
                className={`mt-1.5 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold font-mono ${mskiTone(mskiRiskTier)}`}
              >
                {mskiRiskTier}
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-3">
              <p className="text-[11px] text-slate-400">Rucking Gate</p>
              <span
                className={`mt-1.5 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold font-mono ${
                  ruckingGatedOff
                    ? 'border-red-500/40 bg-red-950/60 text-red-300'
                    : 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                }`}
              >
                {ruckingGatedOff ? 'GATED OFF' : 'ACTIVE'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Event-by-Event Gap Table */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131A24] overflow-hidden">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 py-4 border-b border-slate-800/90">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              Event-by-Event Standards &amp; Gap Matrix
            </h2>
            <p className="text-xs text-slate-400">
              {inputs.mode === 'DFT'
                ? 'Showing DFT screening check alongside full gaps to official AETC Form 1035 IFT minimums and competitive targets.'
                : 'Comparing current performance against AETC Form 1035 minimums and competitive selection targets.'}
            </p>
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {assessment.failedMinCount} below min · {assessment.belowCompCount} below comp
          </div>
        </div>

        {/* Mobile Stacked Event Rows (< md) — zero horizontal scrolling */}
        <div className="divide-y divide-slate-800/80 md:hidden print:hidden">
          {eventGaps.map((row) => {
            const badge = statusBadgeStyle(row.status);
            return (
              <div key={row.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-white">{row.name}</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                      {row.currentDisplay}
                    </p>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      row.status === 'COMPETITIVE'
                        ? 'bg-emerald-500'
                        : row.status === 'MIN_MET'
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                    }`}
                    style={{ width: `${row.progressToCompPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                  <div className="text-slate-400">
                    Min <span className="text-slate-200">{row.minDisplay}</span>
                  </div>
                  <div className="text-slate-400">
                    Comp <span className="text-sky-300">{row.compDisplay}</span>
                  </div>
                  <div
                    className={
                      row.status === 'BELOW_MIN' || row.status === 'NOT_TESTED'
                        ? 'text-red-300'
                        : 'text-emerald-300'
                    }
                  >
                    {row.gapToMinDisplay}
                  </div>
                  <div
                    className={
                      row.status === 'COMPETITIVE' ? 'text-emerald-300' : 'text-slate-300'
                    }
                  >
                    {row.gapToCompDisplay}
                  </div>
                </div>
                {inputs.mode === 'DFT' && row.dftTargetDisplay && (
                  <p className="text-xs font-mono tabular-nums">
                    DFT Check:{' '}
                    <span className={row.dftPassed ? 'text-emerald-300' : 'text-red-300'}>
                      {row.dftPassed ? 'Pass' : 'Fail'} ({row.dftTargetDisplay})
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop High-Density Table (>= md & print) */}
        <div className="hidden md:block print:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/90 bg-[#0D131C] text-[11px] font-semibold text-slate-400">
                <th className="py-3 pl-4 sm:pl-6 pr-3">Event</th>
                <th className="py-3 px-3">Current</th>
                {inputs.mode === 'DFT' && <th className="py-3 px-3">DFT Check</th>}
                <th className="py-3 px-3">IFT Min</th>
                <th className="py-3 px-3">Comp Target</th>
                <th className="py-3 px-3">Gap to Min</th>
                <th className="py-3 px-3">Gap to Comp</th>
                <th className="py-3 pl-3 pr-4 sm:pr-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {eventGaps.map((row) => {
                const badge = statusBadgeStyle(row.status);
                return (
                  <tr key={row.id} className="hover:bg-slate-800/25 transition-colors">
                    <td className="py-3.5 pl-4 sm:pl-6 pr-3">
                      <p className="font-semibold text-white">{row.name}</p>
                      <div className="mt-1.5 h-1.5 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            row.status === 'COMPETITIVE'
                              ? 'bg-emerald-500'
                              : row.status === 'MIN_MET'
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                          }`}
                          style={{ width: `${row.progressToCompPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                      {row.currentDisplay}
                    </td>
                    {inputs.mode === 'DFT' && (
                      <td className="py-3.5 px-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        {row.dftTargetDisplay ? (
                          <span
                            className={
                              row.dftPassed ? 'text-emerald-300' : 'text-red-300'
                            }
                          >
                            {row.dftPassed ? 'Pass' : 'Fail'} ({row.dftTargetDisplay})
                          </span>
                        ) : (
                          <span className="text-slate-500">N/A (Water)</span>
                        )}
                      </td>
                    )}
                    <td className="py-3.5 px-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {row.minDisplay}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-sky-300 tabular-nums whitespace-nowrap">
                      {row.compDisplay}
                    </td>
                    <td
                      className={`py-3.5 px-3 font-mono text-xs tabular-nums whitespace-nowrap ${
                        row.status === 'BELOW_MIN' || row.status === 'NOT_TESTED'
                          ? 'text-red-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {row.gapToMinDisplay}
                    </td>
                    <td
                      className={`py-3.5 px-3 font-mono text-xs tabular-nums whitespace-nowrap ${
                        row.status === 'COMPETITIVE'
                          ? 'text-emerald-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {row.gapToCompDisplay}
                    </td>
                    <td className="py-3.5 pl-3 pr-4 sm:pr-6 text-right whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md border px-2.5 py-1 text-xs font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Biometrics + MSKI Risk + Rucking Gate Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-xl font-bold tracking-tight text-white">
            Biometric &amp; Composition Classification
          </h2>

          <div className="grid grid-cols-3 gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <p className="text-xs text-slate-400">BMI</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {biometrics.bmi.toFixed(1)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">WHtR</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {biometrics.whtr !== null ? biometrics.whtr.toFixed(2) : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Est. FFM</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {biometrics.estimatedFfmKg} kg
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p
              className={`text-sm font-semibold ${
                biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY' ||
                biometrics.categoryCode === 'UNDERWEIGHT'
                  ? 'text-red-300'
                  : biometrics.categoryCode === 'LOW_BMI' ||
                      biometrics.categoryCode === 'MUSCULAR_HIGH_BMI'
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {biometrics.classificationLabel}
            </p>
            {scheduleCapNote && (
              <p className="text-xs leading-relaxed text-amber-200/90">
                Schedule Guard: {scheduleCapNote}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              MSKI Risk &amp; Rucking Gate
            </h2>
            <span
              className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold font-mono ${mskiTone(mskiRiskTier)}`}
            >
              MSKI: {mskiRiskTier}
            </span>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-300 border-b border-slate-800/80 pb-4">
            {mskiFactors.map((factor, idx) => (
              <li key={idx} className="leading-relaxed">
                • {factor}
              </li>
            ))}
          </ul>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400">Rucking Status</p>
            <p
              className={`text-sm font-medium leading-relaxed ${
                ruckingGatedOff ? 'text-red-300' : 'text-emerald-300'
              }`}
            >
              {ruckingRuleSummary}
            </p>
          </div>
        </section>
      </div>

      {/* Active Safety, Demographic & Pull-Up Modifiers */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold tracking-tight text-white">
            Active Programming &amp; Safety Modifiers
          </h2>
        </div>

        <div className="divide-y divide-slate-800/80">
          {modifiers.map((mod) => (
            <div key={mod.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">{mod.title}</h3>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    mod.severity === 'critical'
                      ? 'border-red-500/40 bg-red-950/60 text-red-300'
                      : mod.severity === 'caution'
                        ? 'border-amber-500/40 bg-amber-950/60 text-amber-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {mod.category}
                </span>
              </div>
              <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                {mod.directives.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 print:hidden">
        <button
          type="button"
          data-testid="print-dashboard-btn"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] h-12 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-5 text-sm font-semibold text-slate-100 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap"
        >
          <Printer className="h-4 w-4 text-sky-400" aria-hidden="true" />
          Print / Save as PDF
        </button>
        <button
          type="button"
          onClick={onOpenPlan}
          className="inline-flex min-h-[44px] h-12 items-center justify-center gap-2 rounded-lg bg-sky-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap"
        >
          Open 4-Week Mesocycle Plan
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
