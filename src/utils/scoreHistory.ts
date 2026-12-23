import { formatSecondsToMMSS, parseTimeToSeconds } from '../engine/rulesEngine';
import { normalizeTrackId } from './storage';
import type {
  CandidateInputs,
  ScoreCheckIn,
  TrackStandard,
  UwStatus,
} from '../types/afsw';

const SCORE_HISTORY_KEY = 'afsw_score_history_v1';

export interface ProgressDeltaRow {
  id: 'pullups' | 'situps' | 'pushups' | 'run' | 'swim' | 'uw';
  label: string;
  baselineDisplay: string;
  latestDisplay: string;
  deltaDisplay: string;
  direction: 'improved' | 'declined' | 'unchanged';
}

export function formatLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSignedSecondsDelta(diffSec: number): string {
  if (diffSec === 0) return '0:00';
  const sign = diffSec < 0 ? '-' : '+';
  return `${sign}${formatSecondsToMMSS(Math.abs(diffSec))}`;
}

export function createCheckInFromInputs(
  inputs: CandidateInputs,
  now: Date = new Date(),
): ScoreCheckIn {
  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    date: formatLocalIsoDate(now),
    track: inputs.track,
    mode: inputs.mode,
    pullups: Math.max(0, Math.round(inputs.pullups)),
    situps: Math.max(0, Math.round(inputs.situps)),
    pushups: Math.max(0, Math.round(inputs.pushups)),
    runTime: inputs.runTime.trim(),
    swimTime: inputs.swimTime ? inputs.swimTime.trim() : null,
    uwStatus: inputs.uwStatus,
  };
}

function sanitizeScoreCheckIn(raw: unknown): ScoreCheckIn | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const date =
    typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date)
      ? obj.date
      : null;
  if (!date) return null;

  const num = (v: unknown, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0;
  };

  const uwStatus: UwStatus =
    obj.uwStatus === 'Pass' ||
    obj.uwStatus === 'Needs Work' ||
    obj.uwStatus === 'Not Tested'
      ? obj.uwStatus
      : 'Not Tested';

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : `${date}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    track: normalizeTrackId(obj.track),
    mode: obj.mode === 'DFT' ? 'DFT' : 'IFT',
    pullups: num(obj.pullups, 60),
    situps: num(obj.situps, 160),
    pushups: num(obj.pushups, 160),
    runTime:
      typeof obj.runTime === 'string' && /^\d{1,3}:[0-5]\d$/.test(obj.runTime.trim())
        ? obj.runTime.trim()
        : '',
    swimTime:
      typeof obj.swimTime === 'string' && /^\d{1,3}:[0-5]\d$/.test(obj.swimTime.trim())
        ? obj.swimTime.trim()
        : null,
    uwStatus,
  };
}

export function loadScoreHistory(): ScoreCheckIn[] {
  try {
    const raw = window.localStorage.getItem(SCORE_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeScoreCheckIn)
      .filter((item): item is ScoreCheckIn => item !== null);
  } catch {
    return [];
  }
}

export function saveScoreHistory(entries: ScoreCheckIn[]): void {
  try {
    window.localStorage.setItem(SCORE_HISTORY_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearScoreHistory(): void {
  try {
    window.localStorage.removeItem(SCORE_HISTORY_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

function repDelta(
  id: 'pullups' | 'situps' | 'pushups',
  label: string,
  base: number,
  latest: number,
): ProgressDeltaRow {
  const diff = latest - base;
  return {
    id,
    label,
    baselineDisplay: String(base),
    latestDisplay: String(latest),
    deltaDisplay: diff > 0 ? `+${diff}` : String(diff),
    direction: diff > 0 ? 'improved' : diff < 0 ? 'declined' : 'unchanged',
  };
}

const UW_RANK: Record<UwStatus, number> = {
  'Not Tested': 0,
  'Needs Work': 1,
  Pass: 2,
};

/**
 * Computes exact Baseline (first check-in) vs. Latest (most recent check-in) deltas.
 * Returns an empty array when fewer than 2 entries exist.
 */
export function computeBaselineVsLatestDeltas(
  entries: ScoreCheckIn[],
  track: TrackStandard,
): ProgressDeltaRow[] {
  if (entries.length < 2) return [];
  const baseline = entries[0];
  const latest = entries[entries.length - 1];

  const rows: ProgressDeltaRow[] = [
    repDelta('pullups', 'Pull-Ups', baseline.pullups, latest.pullups),
    repDelta('situps', 'Sit-Ups', baseline.situps, latest.situps),
    repDelta('pushups', 'Push-Ups', baseline.pushups, latest.pushups),
  ];

  const runLabel =
    latest.mode === 'DFT'
      ? '1.5-Mi Run'
      : track.runDistanceMiles === 3.0
        ? '3-Mi Run'
        : '1.5-Mi Run';
  const baseRunSec = parseTimeToSeconds(baseline.runTime);
  const latestRunSec = parseTimeToSeconds(latest.runTime);

  if (baseRunSec !== null && latestRunSec !== null) {
    const diffSec = latestRunSec - baseRunSec;
    rows.push({
      id: 'run',
      label: runLabel,
      baselineDisplay: formatSecondsToMMSS(baseRunSec),
      latestDisplay: formatSecondsToMMSS(latestRunSec),
      deltaDisplay: formatSignedSecondsDelta(diffSec),
      direction: diffSec < 0 ? 'improved' : diffSec > 0 ? 'declined' : 'unchanged',
    });
  } else if (baseline.runTime || latest.runTime) {
    rows.push({
      id: 'run',
      label: runLabel,
      baselineDisplay: baseline.runTime || '—',
      latestDisplay: latest.runTime || '—',
      deltaDisplay: '—',
      direction: 'unchanged',
    });
  }

  if (track.hasWaterEvents) {
    const swimLabel =
      track.swimDistanceMeters === 1500 ? '1,500m Swim' : '500m Swim';
    const baseSwimSec = parseTimeToSeconds(baseline.swimTime ?? '');
    const latestSwimSec = parseTimeToSeconds(latest.swimTime ?? '');
    if (baseSwimSec !== null && latestSwimSec !== null) {
      const diffSec = latestSwimSec - baseSwimSec;
      rows.push({
        id: 'swim',
        label: swimLabel,
        baselineDisplay: formatSecondsToMMSS(baseSwimSec),
        latestDisplay: formatSecondsToMMSS(latestSwimSec),
        deltaDisplay: formatSignedSecondsDelta(diffSec),
        direction: diffSec < 0 ? 'improved' : diffSec > 0 ? 'declined' : 'unchanged',
      });
    } else if (baseline.swimTime || latest.swimTime) {
      rows.push({
        id: 'swim',
        label: swimLabel,
        baselineDisplay: baseline.swimTime || '—',
        latestDisplay: latest.swimTime || '—',
        deltaDisplay: '—',
        direction: 'unchanged',
      });
    }

    if (baseline.uwStatus !== 'Not Tested' || latest.uwStatus !== 'Not Tested') {
      const diffRank = UW_RANK[latest.uwStatus] - UW_RANK[baseline.uwStatus];
      rows.push({
        id: 'uw',
        label: '2×25m UW',
        baselineDisplay: baseline.uwStatus,
        latestDisplay: latest.uwStatus,
        deltaDisplay:
          diffRank > 0 ? 'Improved' : diffRank < 0 ? 'Regressed' : 'Same',
        direction:
          diffRank > 0 ? 'improved' : diffRank < 0 ? 'declined' : 'unchanged',
      });
    }
  }

  return rows;
}
