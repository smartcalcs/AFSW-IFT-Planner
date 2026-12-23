import { useRef, useState } from 'react';
import {
  Activity,
  Download,
  Droplets,
  Flame,
  HeartPulse,
  Moon,
  ShieldAlert,
  Timer,
  Trash2,
  Upload,
  Utensils,
} from 'lucide-react';
import { formatSecondsToMMSS } from '../engine/rulesEngine';
import {
  OFFICIAL_IFT_SEQUENCE_RULES,
  SWTW_AUXILIARY_SOFT_TISSUE,
  SWTW_CONDITIONING_WARMUP,
  SWTW_COOLDOWN_STRETCHES,
  SWTW_CRAWL_WARMUP,
  SWTW_FOOD_GROUPS,
  SWTW_HR_TALK_RPE_CHART,
  SWTW_HYDRATION_CHART,
  SWTW_HYDRATION_GUIDELINES,
  SWTW_IN_PLACE_WARMUP,
  SWTW_NUTRITION_GUIDELINES,
  SWTW_PERFORMANCE_PLATES,
  SWTW_POOR_SLEEP_CONSEQUENCES,
  SWTW_REGEN_GUIDANCE,
  SWTW_RIR_CHART,
  SWTW_RPE_GUIDANCE,
  SWTW_RUCK_TECHNIQUE,
  SWTW_RUNNING_WARMUP,
  SWTW_SLEEP_CHECKLIST,
  SWTW_SLEEP_INTRO,
} from '../data/swtwReference';
import { SwbSafetyBanner } from './SwbSafetyBanner';
import { InstallAppButton } from './InstallAppButton';
import type { InstallTriggerOutcome } from '../hooks/useInstallPrompt';
import type { AarLogMap, AssessmentResult } from '../types/afsw';

interface PerformanceHubTabProps {
  assessment: AssessmentResult;
  aarLogs: AarLogMap;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onClearAarLogs: () => void;
  onLaunchMockIftTimer: () => void;
  isStandalone: boolean;
  onTriggerInstall: () => Promise<InstallTriggerOutcome>;
}

type HubSubTab =
  | 'rpe_hr_rir'
  | 'warmup_mobility'
  | 'fuel_hydration_sleep'
  | 'ruck_ift_rules';

const SUB_TABS: { id: HubSubTab; label: string; shortLabel: string }[] = [
  { id: 'rpe_hr_rir', label: 'RPE, HR & RIR', shortLabel: 'RPE & HR' },
  { id: 'warmup_mobility', label: 'Warm-Up & Mobility', shortLabel: 'Warm-Up' },
  {
    id: 'fuel_hydration_sleep',
    label: 'Fuel, Hydration & Sleep',
    shortLabel: 'Fuel & Sleep',
  },
  { id: 'ruck_ift_rules', label: 'Ruck & IFT Rules', shortLabel: 'Ruck & IFT' },
];

function hydrationToneClasses(tone: 'green' | 'amber' | 'red' | 'critical') {
  switch (tone) {
    case 'green':
      return 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300';
    case 'amber':
      return 'border-amber-500/40 bg-amber-950/60 text-amber-200';
    case 'red':
      return 'border-red-500/50 bg-red-950/70 text-red-200';
    case 'critical':
      return 'border-red-600/80 bg-red-950 text-red-100 font-bold';
  }
}

export function PerformanceHubTab({
  assessment,
  aarLogs,
  onExportJson,
  onImportJsonFile,
  onClearAarLogs,
  onLaunchMockIftTimer,
  isStandalone,
  onTriggerInstall,
}: PerformanceHubTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<HubSubTab>('rpe_hr_rir');
  const [checkedSleep, setCheckedSleep] = useState<Record<number, boolean>>({});

  const {
    track,
    heartRate,
    runSplits,
    swimSplits,
    pullUpTrack,
    nutritionGuidance,
    ruckingGatedOff,
    ruckingRuleSummary,
  } = assessment;

  const loggedEntries = Object.values(aarLogs)
    .filter((entry) => entry.completed || entry.rpe !== null || entry.notes.trim() !== '')
    .sort((a, b) => a.dayId.localeCompare(b.dayId));

  const completedCount = loggedEntries.filter((e) => e.completed).length;
  const rpeValues = loggedEntries.map((e) => e.rpe).filter((v): v is number => v !== null);
  const avgRpe =
    rpeValues.length > 0
      ? (rpeValues.reduce((sum, v) => sum + v, 0) / rpeValues.length).toFixed(1)
      : '—';
  const stopOnPainCount = loggedEntries.filter(
    (e) => e.painFlag === 'Stop-on-Pain Triggered',
  ).length;

  const toggleSleepItem = (idx: number) => {
    setCheckedSleep((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const sleepCheckedCount = Object.values(checkedSleep).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Header + Data Portability + Sub-Tab Navigation */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Performance Hub &amp; SWTW Manual Reference
            </h1>
            <p className="text-sm text-slate-400">
              Verbatim SWTW Pre-Accessions Manual references paired dynamically with your Tanaka HRmax ({heartRate.hrMax} bpm), splits, and local AAR logbook.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
            <button
              type="button"
              data-testid="hub-launch-timer-btn"
              onClick={onLaunchMockIftTimer}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap"
            >
              <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
              Launch Mock IFT Timer
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Import Plan JSON from Performance Hub"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportJsonFile(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#1A2332] px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              Export Plan (.json)
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#1A2332] px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              Import Plan (.json)
            </button>
          </div>
        </div>

        {/* Sub-Tabs (>=44px tap targets, zero horizontal overflow on 375px) */}
        <div
          role="tablist"
          aria-label="Performance Hub Sections"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-lg bg-[#0B0F15] p-1 border border-slate-800 print:hidden"
        >
          {SUB_TABS.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`hub-subtab-${tab.id}`}
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[44px] rounded-md px-2 sm:px-3 text-xs font-semibold transition-colors text-center ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: RPE, HR & RIR                                              */}
      {/* ===================================================================== */}
      {subTab === 'rpe_hr_rir' && (
        <div className="space-y-6">
          {/* SWTW Heart Rate / Talk Test / RPE Chart paired dynamically with Tanaka HRmax */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-slate-800/90">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold tracking-tight text-white">
                    SWTW Heart Rate, Talk Test &amp; RPE Reference (Manual p. 9)
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Paired dynamically with your Tanaka HRmax = round(208 − 0.7 × age)
                </p>
              </div>
              <span className="font-mono text-base sm:text-lg font-bold text-sky-300 tabular-nums">
                HRmax: {heartRate.hrMax} bpm
              </span>
            </div>

            <div className="px-4 sm:px-6 py-3 border-b border-slate-800/80 bg-[#0D131C] text-xs text-slate-300 leading-relaxed">
              {SWTW_RPE_GUIDANCE}
            </div>

            {/* Mobile Stacked Cards (< md) */}
            <div className="divide-y divide-slate-800/80 md:hidden">
              {SWTW_HR_TALK_RPE_CHART.map((row) => {
                const minBpm = Math.round(heartRate.hrMax * row.minPct);
                const maxBpm = Math.round(heartRate.hrMax * row.maxPct);
                return (
                  <div key={row.zone} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-block rounded px-2 py-0.5 font-mono text-xs font-bold ${row.swatchClass}`}
                      >
                        {row.zone} ({row.pctLabel})
                      </span>
                      <span className="font-mono text-sm font-bold text-sky-300 tabular-nums">
                        {minBpm}–{maxBpm} bpm
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">{row.trainingEffect}</span>
                      <span className="font-mono text-slate-300 tabular-nums">
                        RPE {row.rpe}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">Talk Test: {row.talkTest}</p>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/90 bg-[#0D131C] text-[11px] font-semibold text-slate-400">
                    <th className="py-3 pl-6 pr-3">Heart Rate Zone</th>
                    <th className="py-3 px-3">Computed Tanaka BPM</th>
                    <th className="py-3 px-3">Desired Training Effect</th>
                    <th className="py-3 px-3">Talk Test</th>
                    <th className="py-3 pl-3 pr-6 text-right">Perceived Exertion (1–10)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {SWTW_HR_TALK_RPE_CHART.map((row) => {
                    const minBpm = Math.round(heartRate.hrMax * row.minPct);
                    const maxBpm = Math.round(heartRate.hrMax * row.maxPct);
                    return (
                      <tr key={row.zone}>
                        <td className="py-3 pl-6 pr-3 whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-2 py-0.5 font-mono text-xs font-bold ${row.swatchClass}`}
                          >
                            {row.zone}
                          </span>
                          <span className="ml-2 font-mono text-xs text-slate-400 tabular-nums">
                            {row.pctLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-sky-300 tabular-nums whitespace-nowrap">
                          {minBpm}–{maxBpm} bpm
                        </td>
                        <td className="py-3 px-3 font-medium text-white">
                          {row.trainingEffect}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-300">
                          {row.talkTest}
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right font-mono font-bold text-white tabular-nums whitespace-nowrap">
                          RPE {row.rpe}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Repetition in Reserve (RIR) Chart (p. 10) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-800/90">
              <h2 className="font-display text-xl font-bold tracking-tight text-white">
                Repetition in Reserve (RIR) Physical Training Chart (Manual p. 10)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                RIR measures how many additional strict-form reps could have been completed at that weight or difficulty. Keep most strength sets in the 5–8 RPE (2–5 RIR) range.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/90 bg-[#0D131C] text-[11px] font-semibold text-slate-400">
                    <th className="py-3 pl-4 sm:pl-6 pr-3">Perceived Exertion (RPE; 1–10)</th>
                    <th className="py-3 px-3">Desired Effort</th>
                    <th className="py-3 pl-3 pr-4 sm:pr-6 text-right">Reps in Reserve (RIR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {SWTW_RIR_CHART.map((row) => (
                    <tr key={row.rpe}>
                      <td className="py-3 pl-4 sm:pl-6 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${row.swatchClass}`}
                        >
                          RPE {row.rpe}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-200 font-medium">
                        {row.desiredEffort}
                      </td>
                      <td className="py-3 pl-3 pr-4 sm:pr-6 text-right font-mono font-bold text-white tabular-nums whitespace-nowrap">
                        {row.rir} RIR
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Polarized Run Splits + Conditional Swim Splits */}
          <div className={`grid grid-cols-1 gap-6 ${swimSplits ? 'lg:grid-cols-2' : ''}`}>
            <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  Polarized Run Pacing Splits
                </h2>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  Based on {runSplits.runDistanceMiles}-mi ({formatSecondsToMMSS(runSplits.currentRunSec)})
                </span>
              </div>

              <div className="divide-y divide-slate-800/80 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Current Mile Pace</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatSecondsToMMSS(runSplits.mileSec)} / mi
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Baseline 400m Lap</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatSecondsToMMSS(runSplits.lap400Sec)} / 400m
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">400m Interval Target (Z4)</span>
                  <span className="font-mono font-semibold text-amber-300 tabular-nums">
                    {formatSecondsToMMSS(runSplits.interval400MinSec)} – {formatSecondsToMMSS(runSplits.interval400MaxSec)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">800m Interval Target (Z4)</span>
                  <span className="font-mono font-semibold text-amber-300 tabular-nums">
                    {formatSecondsToMMSS(runSplits.interval800MinSec)} – {formatSecondsToMMSS(runSplits.interval800MaxSec)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Zone 2 Easy Aerobic Pace (80% Vol)</span>
                  <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                    {formatSecondsToMMSS(runSplits.z2EasyMinSecPerMi)} – {formatSecondsToMMSS(runSplits.z2EasyMaxSecPerMi)} / mi
                  </span>
                </div>
              </div>
            </section>

            {/* Swim Splits — hidden for SERE / EOD */}
            {swimSplits && (
              <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold tracking-tight text-white">
                    {swimSplits.distanceMeters.toLocaleString()}m Swim Split Targets
                  </h2>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    Min {formatSecondsToMMSS(swimSplits.minCutoffSec)} · Comp {formatSecondsToMMSS(swimSplits.compTargetSec)}
                  </span>
                </div>

                <SwbSafetyBanner compact />

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-[11px] font-semibold text-slate-400">
                        <th className="py-2 pr-3">Benchmark</th>
                        <th className="py-2 px-2">Per 100m</th>
                        <th className="py-2 px-2">Per 50m</th>
                        <th className="py-2 pl-2 text-right">Per 25m</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                      <tr>
                        <td className="py-2.5 pr-3 font-sans text-slate-300">IFT Min Cutoff</td>
                        <td className="py-2.5 px-2 text-amber-300">
                          {formatSecondsToMMSS(swimSplits.minPer100mSec)}
                        </td>
                        <td className="py-2.5 px-2 text-amber-300">
                          {formatSecondsToMMSS(swimSplits.minPer50mSec)}
                        </td>
                        <td className="py-2.5 pl-2 text-right text-amber-300">
                          {formatSecondsToMMSS(swimSplits.minPer25mSec)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-3 font-sans text-slate-300">Competitive Target</td>
                        <td className="py-2.5 px-2 text-emerald-300">
                          {formatSecondsToMMSS(swimSplits.compPer100mSec)}
                        </td>
                        <td className="py-2.5 px-2 text-emerald-300">
                          {formatSecondsToMMSS(swimSplits.compPer50mSec)}
                        </td>
                        <td className="py-2.5 pl-2 text-right text-emerald-300">
                          {formatSecondsToMMSS(swimSplits.compPer25mSec)}
                        </td>
                      </tr>
                      {swimSplits.currentPer100mSec !== null && (
                        <tr>
                          <td className="py-2.5 pr-3 font-sans text-white font-medium">
                            Current Pace
                          </td>
                          <td className="py-2.5 px-2 text-sky-300">
                            {formatSecondsToMMSS(swimSplits.currentPer100mSec)}
                          </td>
                          <td className="py-2.5 px-2 text-sky-300">
                            {formatSecondsToMMSS(swimSplits.currentPer50mSec!)}
                          </td>
                          <td className="py-2.5 pl-2 text-right text-sky-300">
                            {formatSecondsToMMSS(swimSplits.currentPer25mSec!)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>

          {/* Active Pull-Up Track */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              Active Pull-Up Track
            </h2>
            <p className="text-sm font-semibold text-sky-300">{pullUpTrack.title}</p>
            <p className="text-xs text-slate-400 leading-relaxed">{pullUpTrack.summary}</p>
            <ul className="space-y-1.5 text-xs text-slate-300 pt-1">
              {pullUpTrack.weeklyStructure.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: WARM-UP & MOBILITY (READ-ONLY BULLET REFERENCE)            */}
      {/* ===================================================================== */}
      {subTab === 'warmup_mobility' && (
        <div data-testid="hub-warmup-mobility-panel" className="space-y-6">
          {/* Dynamic Warm-Up Protocols (Manual pp. 6-7) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  SWTW Dynamic Warm-Up Protocols (Manual pp. 6–7)
                </h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Read-only reference from the SWTW Pre-Accessions Manual. Spend 5–10 minutes warming up dynamically before training sessions, matching the warm-up style to your day&apos;s workout.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Running Warm-Up */}
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {SWTW_RUNNING_WARMUP.title}{' '}
                    <span className="font-mono text-[11px] text-slate-400 font-normal">
                      ({SWTW_RUNNING_WARMUP.sourcePage})
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {SWTW_RUNNING_WARMUP.instructions}
                  </p>
                </div>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  {SWTW_RUNNING_WARMUP.movements.map((m) => (
                    <li key={m.num} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                      />
                      <span>{m.movement}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* In-Place Warm-Up */}
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {SWTW_IN_PLACE_WARMUP.title}{' '}
                    <span className="font-mono text-[11px] text-slate-400 font-normal">
                      ({SWTW_IN_PLACE_WARMUP.sourcePage})
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {SWTW_IN_PLACE_WARMUP.instructions}
                  </p>
                </div>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  {SWTW_IN_PLACE_WARMUP.movements.map((m) => (
                    <li key={m.num} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                      />
                      <span>{m.movement}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Crawl Warm-Up */}
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {SWTW_CRAWL_WARMUP.title}{' '}
                    <span className="font-mono text-[11px] text-slate-400 font-normal">
                      ({SWTW_CRAWL_WARMUP.sourcePage})
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {SWTW_CRAWL_WARMUP.instructions}
                  </p>
                </div>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  {SWTW_CRAWL_WARMUP.movements.map((m) => (
                    <li key={m.num} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                      />
                      <span>{m.movement}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Conditioning Warm-Up Levels I-III */}
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {SWTW_CONDITIONING_WARMUP.title}{' '}
                    <span className="font-mono text-[11px] text-slate-400 font-normal">
                      ({SWTW_CONDITIONING_WARMUP.sourcePage})
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {SWTW_CONDITIONING_WARMUP.instructions}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-slate-300 mb-1.5">
                    8 Dynamic Movements (alternate with Back Pedal):
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-200">
                    {SWTW_CONDITIONING_WARMUP.movements.map((m) => (
                      <li key={m.num} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                        />
                        <span>{m.movement}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                  {SWTW_CONDITIONING_WARMUP.levels.map((lvl) => (
                    <div key={lvl.level} className="space-y-1">
                      <p className="text-xs font-semibold text-white">
                        {lvl.level}{' '}
                        <span className="font-mono text-[11px] text-sky-300 font-normal tabular-nums">
                          ({lvl.totalYards} yds)
                        </span>
                      </p>
                      <ul className="space-y-0.5 text-[11px] text-slate-300 font-mono">
                        {lvl.segments.map((seg, idx) => (
                          <li key={idx}>• {seg}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Cool-Down Stretches & Soft-Tissue Mobility (Manual p. 10) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <HeartPulse className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  SWTW Cool-Down Stretches &amp; Soft-Tissue Mobility (Manual p. 10)
                </h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {SWTW_REGEN_GUIDANCE}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Post-Workout Static Stretches */}
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-white">
                  Cool-Down Post-Workout Static Stretches
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {SWTW_COOLDOWN_STRETCHES.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-3"
                    >
                      <span className="flex items-start gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                        />
                        <span>{item.name}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {item.duration}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Auxiliary Foam Roller & Tennis Ball */}
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-white">
                  Auxiliary Pre / Post-Workout Soft-Tissue (Foam Roller &amp; Tennis Ball)
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {SWTW_AUXILIARY_SOFT_TISSUE.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-3"
                    >
                      <span className="flex items-start gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                        />
                        <span>{item.name}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {item.duration}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: FUEL, HYDRATION & SLEEP                                    */}
      {/* ===================================================================== */}
      {subTab === 'fuel_hydration_sleep' && (
        <div className="space-y-6">
          {/* Personalized Fueling & Energy Availability Guard */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Utensils className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold tracking-tight text-white">
                Performance Plate &amp; Nutrition Guidelines (Manual p. 11)
              </h2>
            </div>

            <div className="rounded-lg border border-sky-500/30 bg-sky-950/25 p-3.5 space-y-1.5 text-xs">
              <p className="text-slate-200">
                <span className="font-semibold text-white">Computed Energy Target: </span>
                {nutritionGuidance.energyTarget}
              </p>
              <p className="text-slate-200">
                <span className="font-semibold text-white">Computed Protein Target: </span>
                {nutritionGuidance.proteinTarget}
              </p>
              {nutritionGuidance.notes.map((n, i) => (
                <p key={i} className="text-slate-300">
                  • {n}
                </p>
              ))}
            </div>

            {/* 3 Performance Plates */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SWTW_PERFORMANCE_PLATES.map((plate) => (
                <div
                  key={plate.dayType}
                  className={`rounded-lg border p-4 space-y-2 ${plate.accentClass}`}
                >
                  <h3 className="font-display text-lg font-bold text-white">
                    {plate.dayType}
                  </h3>
                  <p className="text-xs font-semibold text-sky-200">
                    Focus: {plate.focus}
                  </p>
                  <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                    {plate.breakdown.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Verbatim Nutrition Guidelines & Food Groups */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80">
              <div className="space-y-3">
                {SWTW_NUTRITION_GUIDELINES.map((g) => (
                  <div key={g.title} className="space-y-1">
                    <h4 className="text-xs font-semibold text-white">{g.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{g.body}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0D131C] p-4">
                <h4 className="text-xs font-semibold text-white">
                  SWTW Performance Plate Food Categories
                </h4>
                {SWTW_FOOD_GROUPS.map((fg) => (
                  <div key={fg.label} className="space-y-0.5 text-xs">
                    <p className="font-semibold text-sky-300">{fg.label}</p>
                    <p className="text-slate-300 leading-relaxed">{fg.items}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Visual 8-Level SWTW Urine Color Hydration Chart (p. 12) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-800/90 flex items-center gap-2">
              <Droplets className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  SWTW Urine Color Hydration Chart (Manual p. 12)
                </h2>
                <p className="text-xs text-slate-400">
                  8-level visual urine color scale with Specific Gravity (USG) thresholds and SWTW Team Status.
                </p>
              </div>
            </div>

            {/* Mobile Stacked Hydration Rows (< md) */}
            <div className="divide-y divide-slate-800/80 md:hidden">
              {SWTW_HYDRATION_CHART.map((row) => (
                <div key={row.colorNumbers} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {row.swatches.map((hex, i) => (
                          <span
                            key={i}
                            aria-hidden="true"
                            className="h-7 w-7 rounded border border-slate-600/80"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-xs font-semibold text-white">
                        {row.colorNumbers}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-300 tabular-nums">
                      USG {row.specificGravity}
                    </span>
                  </div>
                  <div
                    className={`rounded-md border px-2.5 py-1.5 text-xs ${hydrationToneClasses(row.statusTone)}`}
                  >
                    <span className="font-semibold">{row.individualStatus}</span> — {row.teamStatus}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Hydration Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/90 bg-[#0D131C] text-[11px] font-semibold text-slate-400">
                    <th className="py-3 pl-6 pr-3">Color #</th>
                    <th className="py-3 px-3">Visual Urine Swatch</th>
                    <th className="py-3 px-3">Urine Specific Gravity</th>
                    <th className="py-3 px-3">Individual Hydration Status</th>
                    <th className="py-3 pl-3 pr-6">Team Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {SWTW_HYDRATION_CHART.map((row) => (
                    <tr key={row.colorNumbers}>
                      <td className="py-3 pl-6 pr-3 font-mono text-xs font-semibold text-white whitespace-nowrap">
                        {row.colorNumbers}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          {row.swatches.map((hex, idx) => (
                            <span
                              key={idx}
                              aria-hidden="true"
                              className="h-7 w-12 rounded border border-slate-600/80"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                        {row.specificGravity}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold text-white whitespace-nowrap">
                        {row.individualStatus}
                      </td>
                      <td className="py-3 pl-3 pr-6">
                        <span
                          className={`inline-block rounded-md border px-2.5 py-1 text-xs font-semibold ${hydrationToneClasses(row.statusTone)}`}
                        >
                          {row.teamStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-800/80 bg-[#0D131C] px-4 sm:px-6 py-4 space-y-2 text-xs text-slate-300 leading-relaxed">
              {SWTW_HYDRATION_GUIDELINES.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </section>

          {/* 14-Point Sleep & Performance Checklist (pp. 12-14) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Moon className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  14-Point Sleep &amp; Performance Checklist (Manual pp. 12–13)
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                Target: 7–9 hrs/night · {sleepCheckedCount}/14 practiced
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{SWTW_SLEEP_INTRO}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {SWTW_SLEEP_CHECKLIST.map((item, idx) => {
                const checked = Boolean(checkedSleep[idx]);
                return (
                  <label
                    key={idx}
                    className={`flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                      checked
                        ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
                        : 'border-slate-800 bg-[#0D131C] text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSleepItem(idx)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-[#0B0F15] text-emerald-500 focus:ring-emerald-500"
                    />
                    <span className="leading-relaxed">
                      <span className="font-mono text-sky-400 mr-1.5 tabular-nums">
                        {idx + 1}.
                      </span>
                      {item}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="rounded-lg border border-amber-500/35 bg-amber-950/25 p-3.5 space-y-1.5 text-xs">
              <p className="font-semibold text-amber-200">
                Warning Signs &amp; Consequences of Poor Sleep (Manual p. 14):
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-300">
                {SWTW_POOR_SLEEP_CONSEQUENCES.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: RUCK & IFT RULES                                           */}
      {/* ===================================================================== */}
      {subTab === 'ruck_ift_rules' && (
        <div className="space-y-6">
          {/* Ruck Technique & Boot Break-In (Manual p. 15) */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  SWTW Ruck Technique &amp; Boot Break-In ({SWTW_RUCK_TECHNIQUE.sourcePage})
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {SWTW_RUCK_TECHNIQUE.overview}
                </p>
              </div>
              <span
                className={`rounded-md border px-2.5 py-1 text-xs font-mono font-semibold ${
                  ruckingGatedOff
                    ? 'border-red-500/40 bg-red-950/60 text-red-300'
                    : 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                }`}
              >
                Your Ruck Gate: {ruckingGatedOff ? 'GATED OFF' : 'ACTIVE'}
              </span>
            </div>

            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2.5 ${
                ruckingGatedOff
                  ? 'border-red-500/40 bg-red-950/40 text-red-200'
                  : 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
              }`}
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{ruckingRuleSummary}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-white">Ruck Technique</h3>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {SWTW_RUCK_TECHNIQUE.techniqueBullets.map((b, i) => (
                    <li key={i}>• {b}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-white">Boot &amp; Footwear Break-In</h3>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {SWTW_RUCK_TECHNIQUE.bootBreakInBullets.map((b, i) => (
                    <li key={i}>• {b}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Official IFT Sequence, Rest Intervals (2m/2m/10m/30m) & Strict Form Grading Rules */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  Official IFT Sequence, Rest Intervals &amp; Strict Form Grading Rules
                </h2>
                <p className="text-xs text-slate-400">
                  AETC Form 1035 ({track.effectiveDate}) · Standard rest intervals: 2 min (Pull-Ups → Sit-Ups) · 2 min (Sit-Ups → Push-Ups) · 10 min (Push-Ups → Run) · 30 min (Run → Water Events).
                </p>
              </div>
              <button
                type="button"
                onClick={onLaunchMockIftTimer}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap print:hidden"
              >
                <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
                Launch Mock IFT Timer
              </button>
            </div>

            {track.hasWaterEvents && <SwbSafetyBanner compact />}

            <div className="space-y-3">
              {OFFICIAL_IFT_SEQUENCE_RULES.filter(
                (rule) => track.hasWaterEvents || rule.order <= 4,
              ).map((rule) => (
                <div
                  key={rule.order}
                  className="rounded-lg border border-slate-800 bg-[#0D131C] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-2">
                    <h3 className="text-sm font-semibold text-white">
                      <span className="font-mono text-sky-400 mr-2">
                        Event {rule.order}.
                      </span>
                      {rule.event}
                    </h3>
                    <span className="font-mono text-[11px] text-amber-300">
                      Next: {rule.restAfter}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                    {rule.gradingStandards.map((std, i) => (
                      <li key={i}>• {std}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Local AAR Logbook (always accessible across Performance Hub sub-tabs) */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131A24] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-800/90">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              After Action Report (AAR) Logbook
            </h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              {completedCount}/28 sessions completed · Avg RPE {avgRpe} · {stopOnPainCount} stop-on-pain flags
            </p>
          </div>
          {loggedEntries.length > 0 && (
            <button
              type="button"
              onClick={onClearAarLogs}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-300 hover:border-red-500/50 hover:text-red-300 transition-colors print:hidden"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear AAR Logs
            </button>
          )}
        </div>

        {loggedEntries.length === 0 ? (
          <div className="px-4 sm:px-6 py-8 text-center text-sm text-slate-400">
            No sessions logged yet. Open <span className="text-white font-medium">3. 4-Week Plan</span> and record RPE, pain screen status, and split notes directly inside any day card.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {loggedEntries.map((entry) => (
              <div
                key={entry.dayId}
                className="px-4 sm:px-6 py-3.5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-sky-300 uppercase">
                      {entry.dayId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        entry.completed ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                      }
                    >
                      {entry.completed ? 'Completed' : 'In Progress'}
                    </span>
                    {entry.rpe !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300 tabular-nums">
                          RPE {entry.rpe}/10
                        </span>
                      </>
                    )}
                    {entry.painFlag !== 'None' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            entry.painFlag === 'Stop-on-Pain Triggered'
                              ? 'text-red-300 font-semibold'
                              : 'text-amber-300'
                          }
                        >
                          {entry.painFlag}
                        </span>
                      </>
                    )}
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-slate-300 leading-relaxed">{entry.notes}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Install App Utility Bar (auto-hidden when already installed/standalone) */}
      {!isStandalone && (
        <section
          aria-label="Install App"
          data-testid="hub-install-bar"
          className="rounded-xl border border-slate-800/90 bg-[#131A24] px-4 sm:px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden"
        >
          <div className="space-y-0.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Quick Access on Your Phone
            </h2>
            <p className="text-xs text-slate-400">
              Save the readiness planner to your home screen for one-tap trackside access to your plan and Mock IFT Timer.
            </p>
          </div>

          <InstallAppButton
            isStandalone={isStandalone}
            onTriggerInstall={onTriggerInstall}
            testId="hub-install-app-btn"
          />
        </section>
      )}
    </div>
  );
}
