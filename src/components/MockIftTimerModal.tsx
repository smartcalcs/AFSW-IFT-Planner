import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatSecondsToMMSS } from '../engine/rulesEngine';
import { buildMockIftStages } from '../utils/iftTimerSequence';
import { playFinishBeep, playStartBeep } from '../utils/audioCue';
import { SwbSafetyBanner } from './SwbSafetyBanner';
import type { TrackStandard } from '../types/afsw';

interface MockIftTimerModalProps {
  open: boolean;
  track: TrackStandard;
  onClose: () => void;
}

export function MockIftTimerModal({
  open,
  track,
  onClose,
}: MockIftTimerModalProps) {
  const stages = useMemo(() => buildMockIftStages(track), [track]);
  const [stageIdx, setStageIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [elapsedOrRemainingSec, setElapsedOrRemainingSec] = useState<number>(
    () => stages[0]?.durationSec ?? 0,
  );
  const [recordedSplits, setRecordedSplits] = useState<Record<string, number>>({});

  // Wall-clock anchor for drift-free timing across background/mobile tabs
  const anchorTimeMsRef = useRef<number | null>(null);
  const anchorValueSecRef = useRef<number>(stages[0]?.durationSec ?? 0);

  const currentStage = stages[stageIdx] ?? stages[0];

  // Reset modal cleanly whenever opened or track changes
  useEffect(() => {
    if (!open) {
      setRunning(false);
      anchorTimeMsRef.current = null;
      return;
    }
    const first = stages[0];
    setStageIdx(0);
    setRunning(false);
    setCompleted(false);
    setRecordedSplits({});
    const initialVal = first?.mode === 'countdown' ? first.durationSec : 0;
    setElapsedOrRemainingSec(initialVal);
    anchorValueSecRef.current = initialVal;
    anchorTimeMsRef.current = null;
  }, [open, stages]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  // Tick interval while running
  useEffect(() => {
    if (!open || !running || completed || !currentStage) return;

    anchorTimeMsRef.current = Date.now();
    anchorValueSecRef.current = elapsedOrRemainingSec;

    const timerId = window.setInterval(() => {
      const now = Date.now();
      const deltaSec = Math.floor((now - (anchorTimeMsRef.current ?? now)) / 1000);

      if (currentStage.mode === 'countdown') {
        const nextRemaining = Math.max(0, anchorValueSecRef.current - deltaSec);
        setElapsedOrRemainingSec(nextRemaining);

        if (nextRemaining <= 0) {
          playFinishBeep(muted);
          window.clearInterval(timerId);
          setRunning(false);
          anchorTimeMsRef.current = null;
          // Auto-advance to the next stage ready to start (or complete)
          if (stageIdx < stages.length - 1) {
            const nextStage = stages[stageIdx + 1];
            const nextInit =
              nextStage.mode === 'countdown' ? nextStage.durationSec : 0;
            setStageIdx(stageIdx + 1);
            setElapsedOrRemainingSec(nextInit);
            anchorValueSecRef.current = nextInit;
          } else {
            setCompleted(true);
          }
        }
      } else {
        const nextElapsed = Math.max(0, anchorValueSecRef.current + deltaSec);
        setElapsedOrRemainingSec(nextElapsed);
      }
    }, 200);

    return () => window.clearInterval(timerId);
  }, [open, running, completed, currentStage, stageIdx, stages, muted]);

  if (!open || !currentStage) return null;

  const handleStartPause = () => {
    if (completed) return;
    if (!running) {
      playStartBeep(muted);
      setRunning(true);
    } else {
      setRunning(false);
      anchorTimeMsRef.current = null;
    }
  };

  const handleSkipOrFinishStage = () => {
    setRunning(false);
    anchorTimeMsRef.current = null;

    if (currentStage.mode === 'stopwatch' && elapsedOrRemainingSec > 0) {
      setRecordedSplits((prev) => ({
        ...prev,
        [currentStage.id]: elapsedOrRemainingSec,
      }));
    }
    playFinishBeep(muted);

    if (stageIdx < stages.length - 1) {
      const nextIdx = stageIdx + 1;
      const nextStage = stages[nextIdx];
      const nextInit = nextStage.mode === 'countdown' ? nextStage.durationSec : 0;
      setStageIdx(nextIdx);
      setElapsedOrRemainingSec(nextInit);
      anchorValueSecRef.current = nextInit;
    } else {
      setCompleted(true);
    }
  };

  const handleReset = () => {
    setRunning(false);
    anchorTimeMsRef.current = null;
    if (completed) {
      const first = stages[0];
      const initVal = first.mode === 'countdown' ? first.durationSec : 0;
      setCompleted(false);
      setStageIdx(0);
      setRecordedSplits({});
      setElapsedOrRemainingSec(initVal);
      anchorValueSecRef.current = initVal;
      return;
    }
    const resetVal =
      currentStage.mode === 'countdown' ? currentStage.durationSec : 0;
    setElapsedOrRemainingSec(resetVal);
    anchorValueSecRef.current = resetVal;
  };

  const handleResetSequence = () => {
    setRunning(false);
    anchorTimeMsRef.current = null;
    setCompleted(false);
    setStageIdx(0);
    setRecordedSplits({});
    const first = stages[0];
    const initVal = first.mode === 'countdown' ? first.durationSec : 0;
    setElapsedOrRemainingSec(initVal);
    anchorValueSecRef.current = initVal;
  };

  const stageToneBadge =
    currentStage.category === 'water'
      ? 'border-sky-500/50 bg-sky-950/70 text-sky-200'
      : currentStage.category === 'rest'
        ? 'border-amber-500/50 bg-amber-950/70 text-amber-200'
        : 'border-emerald-500/50 bg-emerald-950/70 text-emerald-200';

  const stageToneLabel =
    currentStage.category === 'water'
      ? 'Water Event'
      : currentStage.category === 'rest'
        ? 'Official Rest'
        : currentStage.mode === 'stopwatch'
          ? 'Stopwatch Event'
          : 'Timed Event';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mock-ift-timer-title"
      data-testid="mock-ift-timer-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 print:hidden"
    >
      <div className="w-full sm:max-w-lg max-h-[94vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-700/90 bg-[#0F1620] shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-800 bg-[#000000] px-4 sm:px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Timer className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="mock-ift-timer-title"
                className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate"
              >
                Mock IFT Sequence Timer
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {track.label} · {stages.length} Official Stages
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute timer beeps' : 'Mute timer beeps'}
              aria-pressed={muted}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#131A24] text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              data-testid="close-timer-modal-btn"
              onClick={onClose}
              aria-label="Close Mock IFT Timer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#131A24] text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-3.5 sm:p-6 space-y-3.5 sm:space-y-5">
          {/* Sequence Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
              <span>
                {completed
                  ? `Completed (${stages.length}/${stages.length})`
                  : `Stage ${stageIdx + 1} of ${stages.length}`}
              </span>
              <span>
                {track.hasWaterEvents ? 'Full Sequence (Land + Water)' : 'Land-Only Sequence'}
              </span>
            </div>
            <div className="flex gap-1">
              {stages.map((st, idx) => (
                <span
                  key={st.id}
                  aria-hidden="true"
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    completed || idx < stageIdx
                      ? 'bg-emerald-500'
                      : idx === stageIdx
                        ? 'bg-sky-400'
                        : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
          </div>

          {!completed ? (
            <>
              {/* Pinned Red SWB Warning during Water Stages */}
              {currentStage.isWaterStage && (
                <div data-testid="modal-swb-banner">
                  <SwbSafetyBanner compact />
                </div>
              )}

              {/* Active Stage Card + Large Clock */}
              <div className="rounded-xl border border-slate-800 bg-[#0B0F15] p-4 sm:p-5 text-center space-y-2 sm:space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span
                    className={`inline-block rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${stageToneBadge}`}
                  >
                    {stageToneLabel}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {currentStage.targetSummary}
                  </span>
                </div>

                <h3
                  data-testid="timer-stage-title"
                  className="font-display text-lg sm:text-2xl font-bold text-white leading-snug"
                >
                  {currentStage.label}
                </h3>

                <p
                  data-testid="timer-clock-display"
                  aria-live="off"
                  className={`font-mono text-5xl sm:text-7xl font-bold tracking-tight tabular-nums py-1 sm:py-2 ${
                    running
                      ? currentStage.category === 'rest'
                        ? 'text-amber-300'
                        : 'text-sky-300'
                      : 'text-white'
                  }`}
                >
                  {formatSecondsToMMSS(elapsedOrRemainingSec)}
                </p>

                <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
                  {currentStage.instructions}
                </p>
              </div>

              {/* Primary Controls */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  data-testid="timer-start-pause-btn"
                  onClick={handleStartPause}
                  className={`col-span-2 sm:col-span-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                    running
                      ? 'bg-amber-600 text-white hover:bg-amber-500'
                      : 'bg-sky-600 text-white hover:bg-sky-500'
                  }`}
                >
                  {running ? (
                    <>
                      <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Start
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="timer-skip-btn"
                  onClick={handleSkipOrFinishStage}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-3 sm:px-4 text-sm font-semibold text-slate-100 hover:border-sky-500/60 hover:text-white transition-colors"
                >
                  <SkipForward className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                  {stageIdx === stages.length - 1
                    ? 'Finish Test'
                    : currentStage.mode === 'stopwatch'
                      ? 'Finish & Next'
                      : 'Skip Stage'}
                </button>

                <button
                  type="button"
                  data-testid="timer-reset-btn"
                  onClick={handleReset}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0D131C] px-3 sm:px-4 text-sm font-semibold text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Reset
                </button>
              </div>

              {/* Up Next Preview */}
              {stageIdx < stages.length - 1 && (
                <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#131A24] px-3.5 py-2.5 text-xs">
                  <span className="text-slate-400">Up Next:</span>
                  <span className="font-semibold text-slate-200 truncate ml-2">
                    {stages[stageIdx + 1].label}
                  </span>
                </div>
              )}
            </>
          ) : (
            /* Sequence Complete Summary */
            <div
              data-testid="timer-complete-panel"
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-5 text-center space-y-4"
            >
              <CheckCircle2
                className="h-10 w-10 text-emerald-400 mx-auto"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="font-display text-xl font-bold text-white">
                  Mock IFT Sequence Complete
                </h3>
                <p className="text-xs text-slate-300">
                  Enter your updated reps and times in 1. Intake, then log your check-in on 2. Gaps to track your Baseline vs. Latest progress.
                </p>
              </div>

              {Object.keys(recordedSplits).length > 0 && (
                <div className="rounded-lg border border-slate-800 bg-[#0B0F15] p-3 text-xs space-y-1.5 text-left">
                  <p className="font-semibold text-slate-300">Recorded Stopwatch Splits</p>
                  {stages
                    .filter((s) => recordedSplits[s.id] !== undefined)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between font-mono tabular-nums"
                      >
                        <span className="text-slate-400">{s.shortLabel}</span>
                        <span className="text-sky-300 font-bold">
                          {formatSecondsToMMSS(recordedSplits[s.id])}
                        </span>
                      </div>
                    ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  type="button"
                  onClick={handleResetSequence}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-4 text-xs font-semibold text-slate-100 hover:border-sky-500/60"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Restart Sequence
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-sky-600 px-5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Compact Full Sequence Checklist */}
          <div className="border-t border-slate-800/80 pt-3 flex items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>Web Audio cues: {muted ? 'Muted' : 'On (start & finish beeps)'}</span>
            {stageIdx > 0 && !completed && (
              <button
                type="button"
                onClick={handleResetSequence}
                className="text-sky-400 hover:text-sky-300 font-medium underline-offset-2 hover:underline"
              >
                Restart from Stage 1
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
