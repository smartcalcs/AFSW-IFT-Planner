import type {
  DftTargets,
  IntakeFormInputs,
  TrackId,
  TrackStandard,
} from '../types/afsw';

export const AETC_FORM_EFFECTIVE_DATE = 'AETC Form 1035 (eff. 1 Oct 2025)';

export const DEFAULT_DFT_TARGETS: DftTargets = {
  pullups: 5,
  situps: 30,
  pushups: 30,
  runTime: '12:00',
};

export const SHALLOW_WATER_BLACKOUT_BANNER = {
  title: 'SHALLOW WATER BLACKOUT — NON-NEGOTIABLE SAFETY RULE',
  body: 'NEVER train breath-holds, underwaters, or lap swimming alone. NEVER hyperventilate before submerging (no repeated deep/rapid breaths). A certified lifeguard or alert, dedicated safety buddy at deck/water level is mandatory for every session.',
};

export const TRACK_STANDARDS: Record<TrackId, TrackStandard> = {
  enlisted_9t5: {
    id: 'enlisted_9t5',
    label: 'Enlisted Operator — New Enlistee (9T5)',
    shortLabel: '9T5 New Enlistee',
    category: 'Enlisted Operator',
    effectiveDate: AETC_FORM_EFFECTIVE_DATE,
    pullupsTimeLimitMin: 2,
    pullupsMin: 8,
    pullupsComp: 13,
    situpsTimeLimitMin: 2,
    situpsMin: 50,
    situpsComp: 70,
    pushupsTimeLimitMin: 2,
    pushupsMin: 40,
    pushupsComp: 70,
    runDistanceMiles: 1.5,
    runMinSec: 10 * 60 + 20, // 10:20
    runCompSec: 9 * 60 + 50, // 9:50
    hasWaterEvents: true,
    uwRequired: true,
    swimDistanceMeters: 500,
    swimMinSec: 15 * 60, // 15:00
    swimCompSec: 11 * 60, // 11:00
  },
  enlisted_operator: {
    id: 'enlisted_operator',
    label: 'Enlisted Operator — Standard/Prior/Retrain (PJ, CCT, SR, TACP)',
    shortLabel: 'PJ / CCT / SR / TACP',
    category: 'Enlisted Operator',
    effectiveDate: AETC_FORM_EFFECTIVE_DATE,
    pullupsTimeLimitMin: 2,
    pullupsMin: 8,
    pullupsComp: 13,
    situpsTimeLimitMin: 2,
    situpsMin: 50,
    situpsComp: 70,
    pushupsTimeLimitMin: 2,
    pushupsMin: 40,
    pushupsComp: 70,
    runDistanceMiles: 1.5,
    runMinSec: 10 * 60 + 20, // 10:20
    runCompSec: 9 * 60 + 50, // 9:50
    hasWaterEvents: true,
    uwRequired: true,
    swimDistanceMeters: 500,
    swimMinSec: 12 * 60 + 30, // 12:30
    swimCompSec: 11 * 60, // 11:00
  },
  enlisted_sere: {
    id: 'enlisted_sere',
    label: 'Enlisted Combat Support — SERE',
    shortLabel: 'SERE',
    category: 'Enlisted Combat Support',
    effectiveDate: AETC_FORM_EFFECTIVE_DATE,
    pullupsTimeLimitMin: 2,
    pullupsMin: 8,
    pullupsComp: 13,
    situpsTimeLimitMin: 2,
    situpsMin: 48,
    situpsComp: 70,
    pushupsTimeLimitMin: 2,
    pushupsMin: 40,
    pushupsComp: 65,
    runDistanceMiles: 1.5,
    runMinSec: 11 * 60, // 11:00
    runCompSec: 10 * 60, // 10:00
    hasWaterEvents: false,
    uwRequired: false,
    swimDistanceMeters: null,
    swimMinSec: null,
    swimCompSec: null,
  },
  enlisted_eod: {
    id: 'enlisted_eod',
    label: 'Enlisted Combat Support — EOD',
    shortLabel: 'EOD',
    category: 'Enlisted Combat Support',
    effectiveDate: AETC_FORM_EFFECTIVE_DATE,
    pullupsTimeLimitMin: 2,
    pullupsMin: 6,
    pullupsComp: 12,
    situpsTimeLimitMin: 2,
    situpsMin: 40,
    situpsComp: 65,
    pushupsTimeLimitMin: 2,
    pushupsMin: 40,
    pushupsComp: 65,
    runDistanceMiles: 1.5,
    runMinSec: 11 * 60, // 11:00
    runCompSec: 10 * 60, // 10:00
    hasWaterEvents: false,
    uwRequired: false,
    swimDistanceMeters: null,
    swimMinSec: null,
    swimCompSec: null,
  },
  officer_sto_cro: {
    id: 'officer_sto_cro',
    label: 'Officer — STO / CRO',
    shortLabel: 'STO / CRO',
    category: 'Officer',
    effectiveDate: AETC_FORM_EFFECTIVE_DATE,
    pullupsTimeLimitMin: 1,
    pullupsMin: 12,
    pullupsComp: 18,
    situpsTimeLimitMin: 2,
    situpsMin: 75,
    situpsComp: 90,
    pushupsTimeLimitMin: 2,
    pushupsMin: 64,
    pushupsComp: 80,
    runDistanceMiles: 3.0,
    runMinSec: 22 * 60, // 22:00
    runCompSec: 20 * 60, // 20:00
    hasWaterEvents: true,
    uwRequired: true,
    swimDistanceMeters: 1500,
    swimMinSec: 32 * 60, // 32:00
    swimCompSec: 28 * 60, // 28:00
  },
  officer_tacpo: {
    id: 'officer_tacpo',
    label: 'Officer — TACPO',
    shortLabel: 'TACPO',
    category: 'Officer',
    effectiveDate: AETC_FORM_EFFECTIVE_DATE,
    pullupsTimeLimitMin: 1,
    pullupsMin: 12,
    pullupsComp: 18,
    situpsTimeLimitMin: 2,
    situpsMin: 75,
    situpsComp: 90,
    pushupsTimeLimitMin: 2,
    pushupsMin: 64,
    pushupsComp: 80,
    runDistanceMiles: 3.0,
    runMinSec: 22 * 60, // 22:00
    runCompSec: 20 * 60, // 20:00
    hasWaterEvents: true,
    uwRequired: true,
    swimDistanceMeters: 500,
    swimMinSec: 12 * 60 + 30, // 12:30
    swimCompSec: 10 * 60, // 10:00
  },
};

export const TRACK_LIST: TrackStandard[] = [
  TRACK_STANDARDS.enlisted_9t5,
  TRACK_STANDARDS.enlisted_operator,
  TRACK_STANDARDS.enlisted_sere,
  TRACK_STANDARDS.enlisted_eod,
  TRACK_STANDARDS.officer_sto_cro,
  TRACK_STANDARDS.officer_tacpo,
];

export const EMPTY_INTAKE_INPUTS: IntakeFormInputs = {
  track: 'enlisted_9t5',
  mode: 'IFT',
  pullups: null,
  situps: null,
  pushups: null,
  runTime: '',
  swimTime: null,
  uwStatus: 'Not Tested',
  age: null,
  sex: 'M',
  heightFt: null,
  heightIn: null,
  weightLbs: null,
  waistIn: null,
  weeklyDays: 5,
  equipment: 'Full Gym',
  poolDays: 2,
  impactLevel: 'Moderate',
  impactYears: '1-2',
  priorInjury12m: false,
  dftTargets: { ...DEFAULT_DFT_TARGETS },
};
