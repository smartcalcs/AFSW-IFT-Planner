export type TrackId =
  | 'enlisted_operator'
  | 'enlisted_sere'
  | 'enlisted_eod'
  | 'officer_sto_cro'
  | 'officer_tacpo';

export type AssessmentMode = 'IFT' | 'DFT';

export type UwStatus = 'Pass' | 'Needs Work' | 'Not Tested';

export type Sex = 'M' | 'F';

export type WeeklyDays = 3 | 4 | 5 | 6;

export type EquipmentLevel = 'Bodyweight' | 'Bar+DBs' | 'Full Gym';

export type PoolDays = 0 | 1 | 2 | 3 | 4;

export type ImpactLevel = 'High' | 'Moderate' | 'Low';

export type ImpactYears = '<0.5' | '0.5-1' | '1-2' | '2-3' | '3+';

export type ActiveTab = 'intake' | 'gaps' | 'plan' | 'hub';

export interface DftTargets {
  pullups: number;
  situps: number;
  pushups: number;
  runTime: string; // MM:SS for 1.5-mi land screening
}

export interface CandidateInputs {
  track: TrackId;
  mode: AssessmentMode;
  pullups: number;
  situps: number;
  pushups: number;
  runTime: string; // MM:SS
  swimTime: string | null; // MM:SS or null
  uwStatus: UwStatus;
  age: number; // 17-42
  sex: Sex;
  heightFt: number;
  heightIn: number;
  weightLbs: number;
  waistIn: number | null;
  weeklyDays: WeeklyDays;
  equipment: EquipmentLevel;
  poolDays: PoolDays;
  impactLevel: ImpactLevel;
  impactYears: ImpactYears;
  priorInjury12m: boolean;
  dftTargets: DftTargets;
}

export interface TrackStandard {
  id: TrackId;
  label: string;
  shortLabel: string;
  category: 'Enlisted' | 'Officer';
  effectiveDate: string;
  pullupsTimeLimitMin: 1 | 2;
  pullupsMin: number;
  pullupsComp: number;
  situpsTimeLimitMin: 2;
  situpsMin: number;
  situpsComp: number;
  pushupsTimeLimitMin: 2;
  pushupsMin: number;
  pushupsComp: number;
  runDistanceMiles: 1.5 | 3.0;
  runMinSec: number;
  runCompSec: number;
  hasWaterEvents: boolean;
  uwRequired: boolean;
  swimDistanceMeters: 500 | 1500 | null;
  swimMinSec: number | null;
  swimCompSec: number | null;
}

export type BmiCategoryCode =
  | 'UNDERWEIGHT'
  | 'LOW_BMI'
  | 'STANDARD'
  | 'MUSCULAR_HIGH_BMI'
  | 'HIGH_BMI_ADIPOSITY';

export interface BiometricAssessment {
  heightTotalIn: number;
  bmi: number;
  whtr: number | null;
  categoryCode: BmiCategoryCode;
  classificationLabel: string;
  dafmanHighRisk: boolean;
  impactCapActive: boolean;
  verifyBfaFlag: boolean;
  estimatedFfmKg: number;
}

export interface HeartRateZone {
  zone: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  name: string;
  percentLabel: string;
  minBpm: number;
  maxBpm: number;
  purpose: string;
}

export interface HeartRateProfile {
  hrMax: number;
  zones: HeartRateZone[];
}

export interface PolarizedRunSplits {
  runDistanceMiles: number;
  currentRunSec: number;
  mileSec: number;
  lap400Sec: number;
  interval400MinSec: number;
  interval400MaxSec: number;
  interval800MinSec: number;
  interval800MaxSec: number;
  z2EasyMinSecPerMi: number;
  z2EasyMaxSecPerMi: number;
}

export interface SwimSplitTargets {
  distanceMeters: 500 | 1500;
  minCutoffSec: number;
  compTargetSec: number;
  minPer100mSec: number;
  minPer50mSec: number;
  minPer25mSec: number;
  compPer100mSec: number;
  compPer50mSec: number;
  compPer25mSec: number;
  currentSwimSec: number | null;
  currentPer100mSec: number | null;
  currentPer50mSec: number | null;
  currentPer25mSec: number | null;
}

export type EventStatus = 'COMPETITIVE' | 'MIN_MET' | 'BELOW_MIN' | 'NOT_TESTED';

export interface EventGap {
  id: 'pullups' | 'situps' | 'pushups' | 'run' | 'uw' | 'swim';
  name: string;
  unitLabel: string;
  currentDisplay: string;
  minDisplay: string;
  compDisplay: string;
  dftTargetDisplay?: string;
  dftPassed?: boolean;
  gapToMinDisplay: string;
  gapToCompDisplay: string;
  status: EventStatus;
  progressToCompPct: number; // 0-100
  isWaterEvent: boolean;
}

export type ReadinessTier = 1 | 2 | 3;

export type PhaseCode = 'Phase 0' | 'Phase 1' | 'Phase 2A' | 'Phase 2B/3';

export type MskiRiskTier = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY HIGH';

export type PullUpTrackCode = 'ECCENTRIC_0_3' | 'DENSITY_4_10' | 'LOADED_EMOM_11_PLUS';

export interface PullUpPrescription {
  code: PullUpTrackCode;
  title: string;
  summary: string;
  weeklyStructure: string[];
}

export interface SafetyModifier {
  id: string;
  category: 'Injury' | 'Age' | 'Sex / Fueling' | 'Biometrics' | 'Pull-Up' | 'Pool / Water' | 'Rucking';
  severity: 'critical' | 'caution' | 'info';
  title: string;
  directives: string[];
}

export interface AssessmentResult {
  track: TrackStandard;
  biometrics: BiometricAssessment;
  heartRate: HeartRateProfile;
  runSplits: PolarizedRunSplits;
  swimSplits: SwimSplitTargets | null;
  eventGaps: EventGap[];
  failedMinCount: number;
  belowCompCount: number;
  tier: ReadinessTier;
  tierLabel: string;
  phase: PhaseCode;
  phaseWeeksLabel: string;
  phaseRationale: string[];
  ruckingGatedOff: boolean;
  ruckingRuleSummary: string;
  mskiRiskTier: MskiRiskTier;
  mskiScore: number;
  mskiFactors: string[];
  pullUpTrack: PullUpPrescription;
  modifiers: SafetyModifier[];
  effectiveWeeklyDays: WeeklyDays;
  maxWeeklyRunDays: number;
  noConsecutiveRunDays: boolean;
  scheduleCapNote: string | null;
  nutritionGuidance: {
    energyTarget: string;
    proteinTarget: string;
    notes: string[];
  };
}

export type DayCategory =
  | 'STRENGTH_RUN'
  | 'STRENGTH'
  | 'RUN_INTERVAL'
  | 'RUN_Z2'
  | 'SWIM_TECH'
  | 'DRY_LAND_SWIM'
  | 'RUCK_DURABILITY'
  | 'Z1_RECOVERY'
  | 'DELOAD_TUNEUP'
  | 'MOCK_IFT'
  | 'REST';

export interface ExerciseItem {
  name: string;
  prescription: string;
  notes?: string;
}

export interface WorkoutBlock {
  title: string;
  durationMin?: number;
  exercises: ExerciseItem[];
  bodyweightFallback?: ExerciseItem[];
}

export type PlanViewMode = 'focused' | 'full_protocol';

export interface ProtocolSetDetail {
  label: string;
  prescription: string;
  effortCue: string;
  notes?: string;
}

export interface DayFullProtocol {
  sessionIntent: string;
  energySystem: string;
  hrZoneDetail: string;
  rpeRirDetail: string;
  swtwWarmupType: 'running' | 'crawl' | 'inplace' | 'conditioning';
  swtwWarmupLabel: string;
  protocolItems: ProtocolSetDetail[];
  bodyweightProtocolItems?: ProtocolSetDetail[];
  coachingCues: string[];
}

export interface DayPlan {
  id: string; // e.g., "w1-d1"
  weekNumber: 1 | 2 | 3 | 4;
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  dayLabel: string; // "Monday"
  title: string;
  category: DayCategory;
  isHardDay: boolean;
  isRunImpactDay: boolean;
  hasStrengthBlock: boolean;
  hasSwimBlock: boolean;
  isDryLandSwimSubstitute: boolean;
  isGenuineZ1Recovery: boolean;
  rpeTarget: string;
  hrZoneTarget: string;
  estDurationMin: number;
  runMiles: number;
  runZ2Miles: number;
  runZ4Miles: number;
  warmup: string[];
  blocks: WorkoutBlock[];
  coachBullets: string[];
  bodyweightBullets?: string[];
  fullProtocol: DayFullProtocol;
  cooldown: string[];
  safetyReminders: string[];
}

export interface WeekPlan {
  weekNumber: 1 | 2 | 3 | 4;
  theme: string;
  focusSummary: string;
  isDeload: boolean;
  deloadVolumeCutPct?: number;
  totalRunMiles: number;
  z2RunPct: number;
  z4RunPct: number;
  longestSingleRunMi: number;
  singleRunCapCheck: string;
  twoWeekVolumeCapCheck: string;
  days: DayPlan[];
}

export interface MesocyclePlan {
  generatedForTrack: TrackId;
  equipment: EquipmentLevel;
  impactLevel: ImpactLevel;
  impactYears: ImpactYears;
  priorInjury12m: boolean;
  impactRampSummary: string;
  injuryProtectiveRampNotice: string | null;
  tier: ReadinessTier;
  phase: PhaseCode;
  requestedDays: WeeklyDays;
  effectiveTrainingDays: WeeklyDays;
  scheduleCapNote: string | null;
  topPriorityTitle: string;
  topPriorityMessage: string;
  weeks: WeekPlan[];
}

export interface AarEntry {
  dayId: string;
  completed: boolean;
  rpe: number | null; // 1-10
  painFlag: 'None' | 'Mild Soreness' | 'Stop-on-Pain Triggered';
  notes: string;
  updatedAt: string; // ISO date string
}

export type AarLogMap = Record<string, AarEntry>;

export interface IntakeFormInputs {
  track: TrackId;
  mode: AssessmentMode;
  pullups: number | null;
  situps: number | null;
  pushups: number | null;
  runTime: string; // MM:SS or '' when blank
  swimTime: string | null; // MM:SS or null
  uwStatus: UwStatus;
  age: number | null; // 17-42 or null when blank
  sex: Sex;
  heightFt: number | null;
  heightIn: number | null;
  weightLbs: number | null;
  waistIn: number | null;
  weeklyDays: WeeklyDays;
  equipment: EquipmentLevel;
  poolDays: PoolDays;
  impactLevel: ImpactLevel;
  impactYears: ImpactYears;
  priorInjury12m: boolean;
  dftTargets: DftTargets;
  nextIftDate: string; // YYYY-MM-DD or ''
  shipDate: string; // YYYY-MM-DD or ''
}

export interface ScoreCheckIn {
  id: string;
  date: string; // YYYY-MM-DD (local date, zero PII)
  track: TrackId;
  mode: AssessmentMode;
  pullups: number;
  situps: number;
  pushups: number;
  runTime: string;
  swimTime: string | null;
  uwStatus: UwStatus;
}

export interface PersistedAppState {
  schemaVersion: 1;
  inputs: IntakeFormInputs;
  aarLogs: AarLogMap;
  travelModeByDay: Record<string, boolean>;
  planViewMode: PlanViewMode;
}
