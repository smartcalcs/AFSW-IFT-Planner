import {
  DEFAULT_DFT_TARGETS,
  EMPTY_INTAKE_INPUTS,
  TRACK_STANDARDS,
} from '../data/standards';
import type {
  AarLogMap,
  CandidateInputs,
  IntakeFormInputs,
  PersistedAppState,
  TrackId,
} from '../types/afsw';

const STORAGE_KEY = 'afsw_readiness_planner_v1';

export function getDefaultPersistedState(): PersistedAppState {
  return {
    schemaVersion: 1,
    inputs: { ...EMPTY_INTAKE_INPUTS, dftTargets: { ...DEFAULT_DFT_TARGETS } },
    aarLogs: {},
    travelModeByDay: {},
    planViewMode: 'focused',
  };
}

export function hasCompleteBiometrics(inputs: IntakeFormInputs): boolean {
  return inputs.heightFt !== null && inputs.weightLbs !== null;
}

export function resolveCandidateInputs(form: IntakeFormInputs): CandidateInputs {
  const clamp = (val: number, min: number, max: number) =>
    Math.min(max, Math.max(min, val));

  return {
    ...form,
    pullups: clamp(form.pullups ?? 0, 0, 60),
    situps: clamp(form.situps ?? 0, 0, 160),
    pushups: clamp(form.pushups ?? 0, 0, 160),
    runTime: form.runTime.trim(),
    swimTime: form.swimTime && form.swimTime.trim() !== '' ? form.swimTime.trim() : null,
    age: clamp(form.age ?? 22, 17, 42),
    heightFt: clamp(form.heightFt ?? 5, 4, 7),
    heightIn: clamp(form.heightIn ?? 0, 0, 11),
    weightLbs: clamp(form.weightLbs ?? 170, 85, 340),
    waistIn: form.waistIn === null ? null : clamp(form.waistIn, 20, 60),
    dftTargets: { ...form.dftTargets },
  };
}

const LEGACY_TRACK_MAP: Record<string, TrackId> = {
  enlisted_9t5: 'enlisted_operator',
  enlisted_op_9t5: 'enlisted_operator',
  enlisted_op_std: 'enlisted_operator',
};

export function normalizeTrackId(track: unknown): TrackId {
  if (typeof track === 'string') {
    if (track in LEGACY_TRACK_MAP) {
      return LEGACY_TRACK_MAP[track];
    }
    if (track in TRACK_STANDARDS) {
      return track as TrackId;
    }
  }
  return EMPTY_INTAKE_INPUTS.track;
}

export function sanitizeImportedState(raw: unknown): PersistedAppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawInputs = obj.inputs as Record<string, unknown> | undefined;
  if (!rawInputs || typeof rawInputs !== 'object') return null;

  const track: TrackId = normalizeTrackId(rawInputs.track);
  const mode = rawInputs.mode === 'DFT' ? 'DFT' : 'IFT';

  const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };

  const clampOptionalNum = (v: unknown, min: number, max: number): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
  };

  const rawDft = (rawInputs.dftTargets as Record<string, unknown> | undefined) ?? {};
  const dftTargets = {
    pullups: clampNum(rawDft.pullups, 0, 50, DEFAULT_DFT_TARGETS.pullups),
    situps: clampNum(rawDft.situps, 0, 150, DEFAULT_DFT_TARGETS.situps),
    pushups: clampNum(rawDft.pushups, 0, 150, DEFAULT_DFT_TARGETS.pushups),
    runTime:
      typeof rawDft.runTime === 'string' && /^\d{1,3}:[0-5]\d$/.test(rawDft.runTime)
        ? rawDft.runTime
        : DEFAULT_DFT_TARGETS.runTime,
  };

  const weeklyDaysRaw = Number(rawInputs.weeklyDays);
  const weeklyDays =
    weeklyDaysRaw === 3 || weeklyDaysRaw === 4 || weeklyDaysRaw === 5 || weeklyDaysRaw === 6
      ? weeklyDaysRaw
      : EMPTY_INTAKE_INPUTS.weeklyDays;

  const poolDaysRaw = Number(rawInputs.poolDays);
  const poolDays =
    poolDaysRaw === 0 ||
    poolDaysRaw === 1 ||
    poolDaysRaw === 2 ||
    poolDaysRaw === 3 ||
    poolDaysRaw === 4
      ? poolDaysRaw
      : EMPTY_INTAKE_INPUTS.poolDays;

  const equipment =
    rawInputs.equipment === 'Bodyweight' ||
    rawInputs.equipment === 'Bar+DBs' ||
    rawInputs.equipment === 'Full Gym'
      ? rawInputs.equipment
      : EMPTY_INTAKE_INPUTS.equipment;

  const impactLevel =
    rawInputs.impactLevel === 'High' ||
    rawInputs.impactLevel === 'Moderate' ||
    rawInputs.impactLevel === 'Low'
      ? rawInputs.impactLevel
      : EMPTY_INTAKE_INPUTS.impactLevel;

  const impactYears =
    rawInputs.impactYears === '<0.5' ||
    rawInputs.impactYears === '0.5-1' ||
    rawInputs.impactYears === '1-2' ||
    rawInputs.impactYears === '2-3' ||
    rawInputs.impactYears === '3+'
      ? rawInputs.impactYears
      : EMPTY_INTAKE_INPUTS.impactYears;

  const uwStatus =
    rawInputs.uwStatus === 'Pass' ||
    rawInputs.uwStatus === 'Needs Work' ||
    rawInputs.uwStatus === 'Not Tested'
      ? rawInputs.uwStatus
      : EMPTY_INTAKE_INPUTS.uwStatus;

  const sanitizeIsoDate = (v: unknown): string => {
    if (typeof v !== 'string') return '';
    const trimmed = v.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return '';
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (
      dt.getFullYear() !== y ||
      dt.getMonth() !== m - 1 ||
      dt.getDate() !== d
    ) {
      return '';
    }
    return trimmed;
  };

  const inputs: IntakeFormInputs = {
    track,
    mode,
    pullups: clampOptionalNum(rawInputs.pullups, 0, 60),
    situps: clampOptionalNum(rawInputs.situps, 0, 160),
    pushups: clampOptionalNum(rawInputs.pushups, 0, 160),
    runTime:
      typeof rawInputs.runTime === 'string' && /^\d{1,3}:[0-5]\d$/.test(rawInputs.runTime.trim())
        ? rawInputs.runTime.trim()
        : '',
    swimTime:
      rawInputs.swimTime === null || rawInputs.swimTime === ''
        ? null
        : typeof rawInputs.swimTime === 'string' &&
            /^\d{1,3}:[0-5]\d$/.test(rawInputs.swimTime.trim())
          ? rawInputs.swimTime.trim()
          : null,
    uwStatus,
    age: clampOptionalNum(rawInputs.age, 17, 42),
    sex: rawInputs.sex === 'F' ? 'F' : 'M',
    heightFt: clampOptionalNum(rawInputs.heightFt, 4, 7),
    heightIn: clampOptionalNum(rawInputs.heightIn, 0, 11),
    weightLbs: clampOptionalNum(rawInputs.weightLbs, 85, 340),
    waistIn: clampOptionalNum(rawInputs.waistIn, 20, 60),
    weeklyDays,
    equipment,
    poolDays,
    impactLevel,
    impactYears,
    priorInjury12m: Boolean(rawInputs.priorInjury12m),
    dftTargets,
    nextIftDate: sanitizeIsoDate(rawInputs.nextIftDate),
    shipDate: sanitizeIsoDate(rawInputs.shipDate),
  };

  const aarLogs: AarLogMap = {};
  if (obj.aarLogs && typeof obj.aarLogs === 'object') {
    for (const [key, val] of Object.entries(obj.aarLogs as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const entry = val as Record<string, unknown>;
      const painFlag =
        entry.painFlag === 'Mild Soreness' || entry.painFlag === 'Stop-on-Pain Triggered'
          ? entry.painFlag
          : 'None';
      aarLogs[key] = {
        dayId: key,
        completed: Boolean(entry.completed),
        rpe:
          entry.rpe === null || entry.rpe === undefined
            ? null
            : clampNum(entry.rpe, 1, 10, 6),
        painFlag,
        notes: typeof entry.notes === 'string' ? entry.notes.slice(0, 600) : '',
        updatedAt:
          typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
      };
    }
  }

  const travelModeByDay: Record<string, boolean> = {};
  if (obj.travelModeByDay && typeof obj.travelModeByDay === 'object') {
    for (const [key, val] of Object.entries(obj.travelModeByDay as Record<string, unknown>)) {
      travelModeByDay[key] = Boolean(val);
    }
  }

  const planViewMode =
    obj.planViewMode === 'full_protocol' ? 'full_protocol' : 'focused';

  return {
    schemaVersion: 1,
    inputs,
    aarLogs,
    travelModeByDay,
    planViewMode,
  };
}

export function loadPersistedState(): PersistedAppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultPersistedState();
    const parsed = JSON.parse(raw);
    return sanitizeImportedState(parsed) ?? getDefaultPersistedState();
  } catch {
    return getDefaultPersistedState();
  }
}

export function savePersistedState(state: PersistedAppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function exportStateAsJsonFile(state: PersistedAppState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `afsw-readiness-plan-${state.inputs.track}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
