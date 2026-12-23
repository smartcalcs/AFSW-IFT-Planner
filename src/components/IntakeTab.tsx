import { useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_DFT_TARGETS,
  TRACK_LIST,
  TRACK_STANDARDS,
} from '../data/standards';
import { evaluateBiometrics, parseTimeToSeconds } from '../engine/rulesEngine';
import {
  hasCompleteBiometrics,
  resolveCandidateInputs,
} from '../utils/storage';
import { InstallAppButton, InstallTipBanner } from './InstallAppButton';
import type { InstallTriggerOutcome } from '../hooks/useInstallPrompt';
import type {
  AssessmentMode,
  EquipmentLevel,
  ImpactLevel,
  ImpactYears,
  IntakeFormInputs,
  PoolDays,
  Sex,
  TrackId,
  UwStatus,
  WeeklyDays,
} from '../types/afsw';

interface IntakeTabProps {
  inputs: IntakeFormInputs;
  onChangeInputs: (next: IntakeFormInputs) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onResetDefaults: () => void;
  onContinueToGaps: () => void;
  importFeedback: { type: 'success' | 'error'; text: string } | null;
  isStandalone: boolean;
  onTriggerInstall: () => Promise<InstallTriggerOutcome>;
}

const WEEKLY_DAY_OPTIONS: WeeklyDays[] = [3, 4, 5, 6];
const POOL_DAY_OPTIONS: PoolDays[] = [0, 1, 2, 3, 4];
const EQUIPMENT_OPTIONS: EquipmentLevel[] = ['Bodyweight', 'Bar+DBs', 'Full Gym'];
const IMPACT_LEVEL_OPTIONS: ImpactLevel[] = ['High', 'Moderate', 'Low'];
const IMPACT_YEARS_OPTIONS: ImpactYears[] = ['<0.5', '0.5-1', '1-2', '2-3', '3+'];

export function IntakeTab({
  inputs,
  onChangeInputs,
  onExportJson,
  onImportJsonFile,
  onResetDefaults,
  onContinueToGaps,
  importFeedback,
  isStandalone,
  onTriggerInstall,
}: IntakeTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [swimError, setSwimError] = useState<string | null>(null);
  const [showInstallTip, setShowInstallTip] = useState(false);

  const track = TRACK_STANDARDS[inputs.track];
  const biometricsEntered = hasCompleteBiometrics(inputs);
  const bio = biometricsEntered
    ? evaluateBiometrics(resolveCandidateInputs(inputs))
    : null;
  const showWaterFields = track.hasWaterEvents && inputs.mode === 'IFT';

  const updateField = <K extends keyof IntakeFormInputs>(
    key: K,
    value: IntakeFormInputs[K],
  ) => {
    onChangeInputs({ ...inputs, [key]: value });
  };

  type OptionalNumberKey =
    | 'pullups'
    | 'situps'
    | 'pushups'
    | 'age'
    | 'heightFt'
    | 'heightIn'
    | 'weightLbs'
    | 'waistIn';

  const handleOptionalNumberChange = (key: OptionalNumberKey, raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      updateField(key, null);
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      updateField(key, parsed);
    }
  };

  const handleOptionalNumberBlur = (
    key: OptionalNumberKey,
    min: number,
    max: number,
  ) => {
    const current = inputs[key];
    if (current === null) return;
    const clamped = Math.min(max, Math.max(min, current));
    if (clamped !== current) {
      updateField(key, clamped);
    }
  };

  const handleResetForm = () => {
    setRunError(null);
    setSwimError(null);
    onResetDefaults();
  };

  const handleTrackChange = (trackId: TrackId) => {
    const nextTrack = TRACK_STANDARDS[trackId];
    const parsedRun = parseTimeToSeconds(inputs.runTime);
    const nextRunTime =
      inputs.runTime.trim() === '' || inputs.mode === 'DFT' || parsedRun === null
        ? inputs.runTime
        : nextTrack.runDistanceMiles === 3.0 && parsedRun < 900
          ? ''
          : nextTrack.runDistanceMiles === 1.5 && parsedRun > 1050
            ? ''
            : inputs.runTime;

    onChangeInputs({
      ...inputs,
      track: trackId,
      runTime: nextRunTime,
      swimTime: nextTrack.hasWaterEvents ? inputs.swimTime : null,
      uwStatus: nextTrack.hasWaterEvents ? inputs.uwStatus : 'Not Tested',
      poolDays: nextTrack.hasWaterEvents ? inputs.poolDays : 0,
    });
  };

  const handleModeChange = (mode: AssessmentMode) => {
    if (mode === inputs.mode) return;
    if (mode === 'DFT') {
      const parsedRun = parseTimeToSeconds(inputs.runTime);
      onChangeInputs({
        ...inputs,
        mode: 'DFT',
        runTime:
          track.runDistanceMiles === 3.0 && parsedRun !== null && parsedRun > 1050
            ? ''
            : inputs.runTime,
      });
    } else {
      const parsedRun = parseTimeToSeconds(inputs.runTime);
      onChangeInputs({
        ...inputs,
        mode: 'IFT',
        runTime:
          track.runDistanceMiles === 3.0 && parsedRun !== null && parsedRun < 900
            ? ''
            : inputs.runTime,
      });
    }
  };

  const handleApplyDftScores = () => {
    onChangeInputs({
      ...inputs,
      pullups: inputs.dftTargets.pullups,
      situps: inputs.dftTargets.situps,
      pushups: inputs.dftTargets.pushups,
      runTime: inputs.dftTargets.runTime,
    });
    setRunError(null);
  };

  const handleRunTimeChange = (val: string) => {
    updateField('runTime', val);
    const trimmed = val.trim();
    if (trimmed === '') {
      setRunError(null);
      return;
    }
    if (!/^\d{1,3}:[0-5]\d$/.test(trimmed)) {
      setRunError('Use MM:SS format (e.g. 10:20)');
    } else {
      setRunError(null);
    }
  };

  const handleSwimTimeChange = (val: string) => {
    const trimmed = val.trim();
    if (trimmed === '') {
      updateField('swimTime', null);
      setSwimError(null);
      return;
    }
    updateField('swimTime', val);
    if (!/^\d{1,3}:[0-5]\d$/.test(trimmed)) {
      setSwimError('Use MM:SS format (e.g. 12:30) or leave blank');
    } else {
      setSwimError(null);
    }
  };

  const inputBase =
    'w-full h-11 rounded-lg border border-slate-700/80 bg-[#0D131C] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/25 tabular-nums';

  const labelBase = 'block text-xs font-medium text-slate-300 mb-1.5';

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Candidate Readiness Intake
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Enter your current AETC Form 1035 test scores, biometrics, and training history. All calculations run 100% locally in your browser with zero PII collected.
          </p>
        </div>
      </section>

      {/* Main 2-Column Structured Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Track, Mode & Test Scores */}
        <div className="space-y-6 lg:col-span-7">
          {/* Track & Mode */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-display text-xl font-bold tracking-tight text-white">
                01. AFSW Track &amp; Assessment Mode
              </h2>
              <span className="text-xs text-slate-400">
                {track.effectiveDate}
              </span>
            </div>

            <div>
              <label htmlFor="track-select" className={labelBase}>
                Career Track (AETC Form 1035 Standard)
              </label>
              <select
                id="track-select"
                value={inputs.track}
                onChange={(e) => handleTrackChange(e.target.value as TrackId)}
                className={inputBase}
              >
                <optgroup label="Enlisted">
                  {TRACK_LIST.filter((t) => t.category === 'Enlisted').map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Officer">
                  {TRACK_LIST.filter((t) => t.category === 'Officer').map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              </select>
              <p className="mt-1.5 text-xs text-slate-400">
                {track.hasWaterEvents
                  ? `Includes ${track.runDistanceMiles}-mi run, 2×25m underwater swims, and ${track.swimDistanceMeters?.toLocaleString()}m surface swim.`
                  : `Land-only combat support standard (${track.runDistanceMiles}-mi run). All swim and underwater fields are hidden.`}
              </p>
            </div>

            <div>
              <span className={labelBase}>Assessment Mode</span>
              <div
                role="group"
                aria-label="Assessment Mode"
                className="grid grid-cols-2 gap-2 rounded-lg bg-[#0B0F15] p-1 border border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => handleModeChange('IFT')}
                  aria-pressed={inputs.mode === 'IFT'}
                  className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    inputs.mode === 'IFT'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Full IFT
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('DFT')}
                  aria-pressed={inputs.mode === 'DFT'}
                  className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    inputs.mode === 'DFT'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  DFT (Land Only)
                </button>
              </div>
            </div>

            {inputs.mode === 'DFT' && (
              <div className="border-t border-slate-800/80 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-amber-300">
                      Editable DFT Screening Defaults (Land Only)
                    </p>
                    <p className="text-xs text-slate-400">
                      Gap Dashboard still calculates full gaps to your track&apos;s official AETC 1035 IFT minimums.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleApplyDftScores}
                      className="min-h-[44px] rounded-md border border-sky-500/40 bg-sky-950/50 px-3 text-xs font-semibold text-sky-300 hover:bg-sky-900/50 transition-colors whitespace-nowrap"
                    >
                      Load DFT Defaults as My Scores
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateField('dftTargets', { ...DEFAULT_DFT_TARGETS })
                      }
                      className="min-h-[44px] rounded-md border border-slate-700 px-3 text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap"
                    >
                      Reset DFT
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="dft-pullups" className="block text-[11px] text-slate-400 mb-1">
                      DFT Pull-Ups
                    </label>
                    <input
                      id="dft-pullups"
                      type="number"
                      min={0}
                      max={40}
                      value={inputs.dftTargets.pullups}
                      onChange={(e) =>
                        updateField('dftTargets', {
                          ...inputs.dftTargets,
                          pullups: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label htmlFor="dft-situps" className="block text-[11px] text-slate-400 mb-1">
                      DFT Sit-Ups
                    </label>
                    <input
                      id="dft-situps"
                      type="number"
                      min={0}
                      max={120}
                      value={inputs.dftTargets.situps}
                      onChange={(e) =>
                        updateField('dftTargets', {
                          ...inputs.dftTargets,
                          situps: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label htmlFor="dft-pushups" className="block text-[11px] text-slate-400 mb-1">
                      DFT Push-Ups
                    </label>
                    <input
                      id="dft-pushups"
                      type="number"
                      min={0}
                      max={120}
                      value={inputs.dftTargets.pushups}
                      onChange={(e) =>
                        updateField('dftTargets', {
                          ...inputs.dftTargets,
                          pushups: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label htmlFor="dft-run" className="block text-[11px] text-slate-400 mb-1">
                      DFT 1.5-mi Run
                    </label>
                    <input
                      id="dft-run"
                      type="text"
                      value={inputs.dftTargets.runTime}
                      onChange={(e) =>
                        updateField('dftTargets', {
                          ...inputs.dftTargets,
                          runTime: e.target.value,
                        })
                      }
                      placeholder="12:00"
                      className={`${inputBase} font-mono`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Optional Target Dates for Auto-Taper & Zero-Injury Ship Guard */}
            <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                Target Dates (Optional — Triggers Automatic Taper Alerts)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="input-next-ift-date" className={labelBase}>
                    Next Official IFT Date
                  </label>
                  <input
                    id="input-next-ift-date"
                    type="date"
                    value={inputs.nextIftDate}
                    onChange={(e) => updateField('nextIftDate', e.target.value)}
                    className={`${inputBase} font-mono [color-scheme:dark]`}
                  />
                </div>
                <div>
                  <label htmlFor="input-ship-date" className={labelBase}>
                    BMT / Ship Date
                  </label>
                  <input
                    id="input-ship-date"
                    type="date"
                    value={inputs.shipDate}
                    onChange={(e) => updateField('shipDate', e.target.value)}
                    className={`${inputBase} font-mono [color-scheme:dark]`}
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Activates a 48-hour IFT taper banner within 2 days of test day and a 14-day Zero-Injury ship rule before BMT.
              </p>
            </div>
          </section>

          {/* Current Event Performance */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold tracking-tight text-white">
                02. Current Event Performance
              </h2>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {inputs.mode === 'DFT' ? 'Land Screening' : 'Full Sequence'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="input-pullups" className={labelBase}>
                  Pull-Ups ({track.pullupsTimeLimitMin} min strict)
                </label>
                <input
                  id="input-pullups"
                  type="number"
                  min={0}
                  max={60}
                  value={inputs.pullups ?? ''}
                  placeholder={`e.g. ${track.pullupsMin}`}
                  onChange={(e) => handleOptionalNumberChange('pullups', e.target.value)}
                  onBlur={() => handleOptionalNumberBlur('pullups', 0, 60)}
                  className={`${inputBase} font-mono`}
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                  Min {track.pullupsMin} · Comp {track.pullupsComp}
                </p>
              </div>

              <div>
                <label htmlFor="input-situps" className={labelBase}>
                  Sit-Ups (2 min)
                </label>
                <input
                  id="input-situps"
                  type="number"
                  min={0}
                  max={160}
                  value={inputs.situps ?? ''}
                  placeholder={`e.g. ${track.situpsMin}`}
                  onChange={(e) => handleOptionalNumberChange('situps', e.target.value)}
                  onBlur={() => handleOptionalNumberBlur('situps', 0, 160)}
                  className={`${inputBase} font-mono`}
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                  Min {track.situpsMin} · Comp {track.situpsComp}
                </p>
              </div>

              <div>
                <label htmlFor="input-pushups" className={labelBase}>
                  Push-Ups (2 min)
                </label>
                <input
                  id="input-pushups"
                  type="number"
                  min={0}
                  max={160}
                  value={inputs.pushups ?? ''}
                  placeholder={`e.g. ${track.pushupsMin}`}
                  onChange={(e) => handleOptionalNumberChange('pushups', e.target.value)}
                  onBlur={() => handleOptionalNumberBlur('pushups', 0, 160)}
                  className={`${inputBase} font-mono`}
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                  Min {track.pushupsMin} · Comp {track.pushupsComp}
                </p>
              </div>

              <div>
                <label htmlFor="input-run" className={labelBase}>
                  {inputs.mode === 'DFT' ? '1.5-mi DFT Run (MM:SS)' : `${track.runDistanceMiles}-mi Run (MM:SS)`}
                </label>
                <input
                  id="input-run"
                  type="text"
                  value={inputs.runTime}
                  onChange={(e) => handleRunTimeChange(e.target.value)}
                  placeholder={track.runDistanceMiles === 3.0 ? 'e.g. 21:30' : 'e.g. 10:20'}
                  className={`${inputBase} font-mono ${runError ? 'border-red-500' : ''}`}
                />
                {runError ? (
                  <p className="mt-1 text-[11px] text-red-400">{runError}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                    IFT Min {Math.floor(track.runMinSec / 60)}:{(track.runMinSec % 60).toString().padStart(2, '0')} · Comp {Math.floor(track.runCompSec / 60)}:{(track.runCompSec % 60).toString().padStart(2, '0')}
                  </p>
                )}
              </div>

              {showWaterFields && track.swimDistanceMeters && (
                <>
                  <div>
                    <label htmlFor="input-uw" className={labelBase}>
                      2×25m Underwater (3-min cycles)
                    </label>
                    <select
                      id="input-uw"
                      value={inputs.uwStatus}
                      onChange={(e) => updateField('uwStatus', e.target.value as UwStatus)}
                      className={inputBase}
                    >
                      <option value="Pass">Pass</option>
                      <option value="Needs Work">Needs Work</option>
                      <option value="Not Tested">Not Tested</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="input-swim" className={labelBase}>
                      {track.swimDistanceMeters.toLocaleString()}m Surface Swim (MM:SS)
                    </label>
                    <input
                      id="input-swim"
                      type="text"
                      value={inputs.swimTime ?? ''}
                      onChange={(e) => handleSwimTimeChange(e.target.value)}
                      placeholder={track.swimDistanceMeters === 1500 ? '30:00' : '12:30'}
                      className={`${inputBase} font-mono ${swimError ? 'border-red-500' : ''}`}
                    />
                    {swimError ? (
                      <p className="mt-1 text-[11px] text-red-400">{swimError}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                        Min {Math.floor((track.swimMinSec ?? 0) / 60)}:{((track.swimMinSec ?? 0) % 60).toString().padStart(2, '0')} · Comp {Math.floor((track.swimCompSec ?? 0) / 60)}:{((track.swimCompSec ?? 0) % 60).toString().padStart(2, '0')}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Biometrics, Environment & Safety History */}
        <div className="space-y-6 lg:col-span-5">
          {/* Biometrics */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold tracking-tight text-white">
                03. Biometrics &amp; Demographics
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                {bio
                  ? `BMI ${bio.bmi.toFixed(1)}${bio.whtr !== null ? ` · WHtR ${bio.whtr.toFixed(2)}` : ''}`
                  : 'BMI —'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="input-age" className={labelBase}>
                  Age (17–42)
                </label>
                <input
                  id="input-age"
                  type="number"
                  min={17}
                  max={42}
                  value={inputs.age ?? ''}
                  placeholder="e.g. 22"
                  onChange={(e) => handleOptionalNumberChange('age', e.target.value)}
                  onBlur={() => handleOptionalNumberBlur('age', 17, 42)}
                  className={`${inputBase} font-mono`}
                />
              </div>

              <div>
                <span className={labelBase}>Sex</span>
                <div
                  role="group"
                  aria-label="Sex"
                  className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B0F15] p-1 border border-slate-800"
                >
                  {(['M', 'F'] as Sex[]).map((sexOpt) => (
                    <button
                      key={sexOpt}
                      type="button"
                      onClick={() => updateField('sex', sexOpt)}
                      aria-pressed={inputs.sex === sexOpt}
                      className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
                        inputs.sex === sexOpt
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sexOpt === 'M' ? 'Male' : 'Female'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="input-ft" className={labelBase}>
                  Height (ft / in)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    id="input-ft"
                    aria-label="Height feet"
                    type="number"
                    min={4}
                    max={7}
                    value={inputs.heightFt ?? ''}
                    placeholder="ft (5)"
                    onChange={(e) => handleOptionalNumberChange('heightFt', e.target.value)}
                    onBlur={() => handleOptionalNumberBlur('heightFt', 4, 7)}
                    className={`${inputBase} font-mono`}
                  />
                  <input
                    id="input-in"
                    aria-label="Height inches"
                    type="number"
                    min={0}
                    max={11}
                    value={inputs.heightIn ?? ''}
                    placeholder="in (10)"
                    onChange={(e) => handleOptionalNumberChange('heightIn', e.target.value)}
                    onBlur={() => handleOptionalNumberBlur('heightIn', 0, 11)}
                    className={`${inputBase} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="input-weight" className={labelBase}>
                  Weight (lbs)
                </label>
                <input
                  id="input-weight"
                  type="number"
                  min={85}
                  max={340}
                  value={inputs.weightLbs ?? ''}
                  placeholder="e.g. 170"
                  onChange={(e) => handleOptionalNumberChange('weightLbs', e.target.value)}
                  onBlur={() => handleOptionalNumberBlur('weightLbs', 85, 340)}
                  className={`${inputBase} font-mono`}
                />
              </div>

              <div className="col-span-2">
                <label htmlFor="input-waist" className={labelBase}>
                  Waist Circumference (in, optional — distinguishes Muscular High BMI vs Adiposity)
                </label>
                <input
                  id="input-waist"
                  type="number"
                  min={20}
                  max={60}
                  step={0.5}
                  value={inputs.waistIn ?? ''}
                  placeholder="Optional (e.g. 32)"
                  onChange={(e) => handleOptionalNumberChange('waistIn', e.target.value)}
                  onBlur={() => handleOptionalNumberBlur('waistIn', 20, 60)}
                  className={`${inputBase} font-mono`}
                />
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-3">
              {bio ? (
                <p className="text-xs font-medium text-slate-300">
                  Classification:{' '}
                  <span
                    className={
                      bio.categoryCode === 'HIGH_BMI_ADIPOSITY' ||
                      bio.categoryCode === 'UNDERWEIGHT'
                        ? 'text-red-300'
                        : bio.categoryCode === 'LOW_BMI' ||
                            bio.categoryCode === 'MUSCULAR_HIGH_BMI'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }
                  >
                    {bio.classificationLabel}
                  </span>
                </p>
              ) : (
                <p className="text-xs text-slate-400">
                  Enter height and weight to calculate BMI and biometric classification.
                </p>
              )}
            </div>
          </section>

          {/* Environment & Injury Screen */}
          <section className="rounded-xl border border-slate-800/90 bg-[#131A24] p-4 sm:p-6 space-y-5">
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              04. Schedule, Access &amp; Impact History
            </h2>

            <div className="space-y-4">
              <div>
                <span className={labelBase}>Weekly Training Days</span>
                <div className="grid grid-cols-4 gap-2">
                  {WEEKLY_DAY_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateField('weeklyDays', d)}
                      aria-pressed={inputs.weeklyDays === d}
                      className={`h-11 rounded-lg border text-xs font-semibold font-mono transition-colors ${
                        inputs.weeklyDays === d
                          ? 'border-sky-500 bg-sky-600/20 text-sky-200'
                          : 'border-slate-800 bg-[#0D131C] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {d} d/wk
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="input-equipment" className={labelBase}>
                    Equipment Access
                  </label>
                  <select
                    id="input-equipment"
                    value={inputs.equipment}
                    onChange={(e) =>
                      updateField('equipment', e.target.value as EquipmentLevel)
                    }
                    className={inputBase}
                  >
                    {EQUIPMENT_OPTIONS.map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                  </select>
                </div>

                {track.hasWaterEvents && (
                  <div>
                    <label htmlFor="input-pool-days" className={labelBase}>
                      Pool Access (Days / Wk)
                    </label>
                    <select
                      id="input-pool-days"
                      value={inputs.poolDays}
                      onChange={(e) =>
                        updateField('poolDays', Number(e.target.value) as PoolDays)
                      }
                      className={inputBase}
                    >
                      {POOL_DAY_OPTIONS.map((pd) => (
                        <option key={pd} value={pd}>
                          {pd === 0 ? '0 (No Pool Access)' : `${pd} day${pd > 1 ? 's' : ''}/wk`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="input-impact-level" className={labelBase}>
                    Current Weekly Impact Level
                  </label>
                  <select
                    id="input-impact-level"
                    value={inputs.impactLevel}
                    onChange={(e) =>
                      updateField('impactLevel', e.target.value as ImpactLevel)
                    }
                    className={inputBase}
                  >
                    {IMPACT_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="input-impact-years" className={labelBase}>
                    Running / Impact History
                  </label>
                  <select
                    id="input-impact-years"
                    value={inputs.impactYears}
                    onChange={(e) =>
                      updateField('impactYears', e.target.value as ImpactYears)
                    }
                    className={inputBase}
                  >
                    {IMPACT_YEARS_OPTIONS.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr} years
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-800/80 pt-4">
                <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
                  <input
                    id="input-prior-injury"
                    type="checkbox"
                    checked={inputs.priorInjury12m}
                    onChange={(e) => updateField('priorInjury12m', e.target.checked)}
                    className="mt-1 h-5 w-5 rounded border-slate-600 bg-[#0D131C] text-sky-500 focus:ring-sky-500"
                  />
                  <span className="text-xs leading-relaxed text-slate-300">
                    <span className="font-semibold text-white">
                      Prior training/lower-extremity injury in past 12 months
                    </span>{' '}
                    (boolean flag only — never enter medical details; activates 16-week protective ramp, unilateral leg symmetry work, and stop-on-pain screen)
                  </span>
                </label>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Zero-PII Confirmation & Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-800/90 pt-5">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>
            Zero PII stored or transmitted · Saved exclusively in browser localStorage
          </span>
        </div>

        <button
          type="button"
          onClick={onContinueToGaps}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-sky-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0"
        >
          Review Gap Dashboard
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom Backup & Reset Utility Bar (+ Unobtrusive Install App) */}
      <section
        aria-label="Backup & Reset"
        data-testid="intake-backup-reset-bar"
        className="rounded-xl border border-slate-800/90 bg-[#131A24] px-4 sm:px-5 py-4 space-y-3 print:hidden"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-0.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Backup &amp; Reset
            </h2>
            <p className="text-xs text-slate-400">
              Export or restore your local plan JSON, reset fields, or save this planner to your home screen.
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Import Plan JSON File"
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
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 text-sky-400" aria-hidden="true" />
              Export Plan (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Import Plan (.json)
            </button>

            <button
              type="button"
              data-testid="reset-form-btn"
              onClick={handleResetForm}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-700/90 bg-[#0D131C] px-3.5 text-xs font-semibold text-slate-300 transition-colors hover:border-red-500/50 hover:text-white whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Form
            </button>

            <InstallAppButton
              isStandalone={isStandalone}
              onTriggerInstall={onTriggerInstall}
              testId="intake-install-app-btn"
              tipOpen={showInstallTip}
              onManualTipToggle={(next) =>
                setShowInstallTip((prev) => (typeof next === 'boolean' ? next : !prev))
              }
            />
          </div>
        </div>

        {!isStandalone && showInstallTip && (
          <div className="flex justify-start sm:justify-end">
            <InstallTipBanner
              testId="intake-install-app-btn-tip"
              onDismiss={() => setShowInstallTip(false)}
            />
          </div>
        )}

        {importFeedback && (
          <div
            role="status"
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              importFeedback.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
                : 'border-red-500/40 bg-red-950/60 text-red-200'
            }`}
          >
            {importFeedback.text}
          </div>
        )}
      </section>
    </div>
  );
}
