import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DFT_TARGETS,
  EMPTY_INTAKE_INPUTS,
  TRACK_LIST,
  TRACK_STANDARDS,
} from '../data/standards';
import {
  getDefaultPersistedState,
  hasCompleteBiometrics,
  normalizeTrackId,
  resolveCandidateInputs,
  sanitizeImportedState,
} from '../utils/storage';
import type { CandidateInputs } from '../types/afsw';
import {
  calculateHeartRateProfile,
  calculatePolarizedRunSplits,
  calculateSwimSplits,
  evaluateAssessment,
  evaluateBiometrics,
  formatSecondsToMMSS,
} from './rulesEngine';

const SAMPLE_LOW_BMI_OPERATOR: CandidateInputs = {
  track: 'enlisted_operator',
  mode: 'IFT',
  pullups: 2,
  situps: 38,
  pushups: 28,
  runTime: '11:45',
  swimTime: '16:30',
  uwStatus: 'Needs Work',
  age: 19,
  sex: 'M',
  heightFt: 5,
  heightIn: 11,
  weightLbs: 130,
  waistIn: 29,
  weeklyDays: 4,
  equipment: 'Full Gym',
  poolDays: 2,
  impactLevel: 'Low',
  impactYears: '<0.5',
  priorInjury12m: false,
  dftTargets: { ...DEFAULT_DFT_TARGETS },
};

const SAMPLE_HIGH_BMI_SERE: CandidateInputs = {
  track: 'enlisted_sere',
  mode: 'IFT',
  pullups: 6,
  situps: 46,
  pushups: 38,
  runTime: '12:10',
  swimTime: null,
  uwStatus: 'Not Tested',
  age: 38,
  sex: 'M',
  heightFt: 5,
  heightIn: 10,
  weightLbs: 215,
  waistIn: 39,
  weeklyDays: 6,
  equipment: 'Bar+DBs',
  poolDays: 0,
  impactLevel: 'Moderate',
  impactYears: '0.5-1',
  priorInjury12m: true,
  dftTargets: { ...DEFAULT_DFT_TARGETS },
};

const SAMPLE_FEMALE_OFFICER: CandidateInputs = {
  track: 'officer_sto_cro',
  mode: 'IFT',
  pullups: 13,
  situps: 80,
  pushups: 68,
  runTime: '21:15',
  swimTime: '30:40',
  uwStatus: 'Pass',
  age: 26,
  sex: 'F',
  heightFt: 5,
  heightIn: 6,
  weightLbs: 136,
  waistIn: 27,
  weeklyDays: 5,
  equipment: 'Full Gym',
  poolDays: 3,
  impactLevel: 'High',
  impactYears: '2-3',
  priorInjury12m: false,
  dftTargets: { ...DEFAULT_DFT_TARGETS },
};

const SAMPLE_DFT_NO_POOL: CandidateInputs = {
  track: 'enlisted_operator',
  mode: 'DFT',
  pullups: 10,
  situps: 58,
  pushups: 52,
  runTime: '10:05',
  swimTime: null,
  uwStatus: 'Not Tested',
  age: 22,
  sex: 'M',
  heightFt: 5,
  heightIn: 10,
  weightLbs: 168,
  waistIn: 32,
  weeklyDays: 5,
  equipment: 'Bodyweight',
  poolDays: 0,
  impactLevel: 'Moderate',
  impactYears: '1-2',
  priorInjury12m: false,
  dftTargets: { ...DEFAULT_DFT_TARGETS },
};

const SAMPLE_HIGH_BMI_LEAN_TACPO: CandidateInputs = {
  track: 'officer_tacpo',
  mode: 'IFT',
  pullups: 19,
  situps: 92,
  pushups: 84,
  runTime: '19:40',
  swimTime: '9:45',
  uwStatus: 'Pass',
  age: 24,
  sex: 'M',
  heightFt: 6,
  heightIn: 0,
  weightLbs: 212,
  waistIn: 33,
  weeklyDays: 6,
  equipment: 'Full Gym',
  poolDays: 2,
  impactLevel: 'High',
  impactYears: '3+',
  priorInjury12m: false,
  dftTargets: { ...DEFAULT_DFT_TARGETS },
};

test('AETC Form 1035 exact standards match 5 grouped Career Track specification', () => {
  assert.equal(TRACK_LIST.length, 5);
  assert.deepEqual(
    TRACK_LIST.map((t) => t.label),
    [
      'Enlisted SW (PJ, CCT, TACP, SR)',
      'SERE Specialist (SERE)',
      'Explosive Ordnance Disposal (EOD)',
      'Officer — STO / CRO',
      'Officer — TACPO',
    ],
  );
  assert.equal(TRACK_STANDARDS.enlisted_operator.pullupsMin, 8);
  assert.equal(TRACK_STANDARDS.enlisted_operator.pullupsComp, 13);
  assert.equal(TRACK_STANDARDS.enlisted_operator.situpsMin, 50);
  assert.equal(TRACK_STANDARDS.enlisted_operator.situpsComp, 70);
  assert.equal(TRACK_STANDARDS.enlisted_operator.pushupsMin, 40);
  assert.equal(TRACK_STANDARDS.enlisted_operator.pushupsComp, 70);
  assert.equal(TRACK_STANDARDS.enlisted_operator.runMinSec, 620);
  assert.equal(TRACK_STANDARDS.enlisted_operator.runCompSec, 590);
  assert.equal(TRACK_STANDARDS.enlisted_operator.swimMinSec, 750);
  assert.equal(TRACK_STANDARDS.enlisted_operator.swimCompSec, 600);
  assert.equal(TRACK_STANDARDS.enlisted_sere.hasWaterEvents, false);
  assert.equal(TRACK_STANDARDS.enlisted_sere.situpsMin, 48);
  assert.equal(TRACK_STANDARDS.enlisted_eod.pullupsMin, 6);
  assert.equal(TRACK_STANDARDS.enlisted_eod.hasWaterEvents, false);
  assert.equal(TRACK_STANDARDS.officer_sto_cro.pullupsTimeLimitMin, 1);
  assert.equal(TRACK_STANDARDS.officer_sto_cro.swimDistanceMeters, 1500);
  assert.equal(TRACK_STANDARDS.officer_sto_cro.swimMinSec, 1920);
  assert.equal(TRACK_STANDARDS.officer_tacpo.swimDistanceMeters, 500);
  assert.equal(TRACK_STANDARDS.officer_tacpo.swimCompSec, 600);
});

test('Biometrics BMI & WHtR classification covers all 5 bands with no gaps', () => {
  const base = SAMPLE_LOW_BMI_OPERATOR;
  // < 19.0
  const underweight = evaluateBiometrics({ ...base, heightFt: 5, heightIn: 11, weightLbs: 130 });
  assert.equal(underweight.categoryCode, 'UNDERWEIGHT');
  assert.ok(underweight.bmi < 19.0);

  // 19.0 to < 20.5
  const lowBmi = evaluateBiometrics({ ...base, heightFt: 5, heightIn: 10, weightLbs: 138 });
  assert.equal(lowBmi.categoryCode, 'LOW_BMI');
  assert.ok(lowBmi.bmi >= 19.0 && lowBmi.bmi < 20.5);

  // 20.5 to 27.5
  const std = evaluateBiometrics({ ...base, heightFt: 5, heightIn: 10, weightLbs: 170 });
  assert.equal(std.categoryCode, 'STANDARD');

  // > 27.5 & WHtR < 0.50 -> Muscular High BMI
  const muscular = evaluateBiometrics({ ...base, heightFt: 6, heightIn: 0, weightLbs: 212, waistIn: 33 });
  assert.equal(muscular.categoryCode, 'MUSCULAR_HIGH_BMI');
  assert.equal(muscular.impactCapActive, false);
  assert.equal(muscular.verifyBfaFlag, true);

  // > 27.5 & WHtR >= 0.55 -> High BMI Adiposity + DAFMAN High Risk
  const highRisk = evaluateBiometrics({ ...base, heightFt: 5, heightIn: 10, weightLbs: 215, waistIn: 39 });
  assert.equal(highRisk.categoryCode, 'HIGH_BMI_ADIPOSITY');
  assert.equal(highRisk.impactCapActive, true);
  assert.equal(highRisk.dafmanHighRisk, true);

  // > 27.5 & no waist -> High BMI Adiposity
  const noWaist = evaluateBiometrics({ ...base, heightFt: 5, heightIn: 10, weightLbs: 205, waistIn: null });
  assert.equal(noWaist.categoryCode, 'HIGH_BMI_ADIPOSITY');
  assert.equal(noWaist.impactCapActive, true);
  assert.equal(noWaist.dafmanHighRisk, false);
});

test('Tanaka HRmax and polarized run splits match exact formulas', () => {
  const hr = calculateHeartRateProfile(30);
  assert.equal(hr.hrMax, Math.round(208 - 0.7 * 30)); // 187
  assert.equal(hr.zones[0].minBpm, Math.round(187 * 0.5));
  assert.equal(hr.zones[1].maxBpm, Math.round(187 * 0.72));

  // 1.5-mi in 10:00 (600s)
  const splits15 = calculatePolarizedRunSplits(600, 1.5);
  const expectedLap = 600 / (1.5 * 4.02336);
  assert.ok(Math.abs(splits15.lap400Sec - expectedLap) < 0.01);
  assert.ok(Math.abs(splits15.interval400MinSec - (expectedLap - 6)) < 0.01);
  assert.ok(Math.abs(splits15.interval800MinSec - (2 * expectedLap - 8)) < 0.01);
  assert.ok(Math.abs(splits15.z2EasyMinSecPerMi - (400 + 105)) < 0.01);

  // 3.0-mi in 21:00 (1260s)
  const splits30 = calculatePolarizedRunSplits(1260, 3.0);
  const expectedLap3 = 1260 / (3.0 * 4.02336);
  assert.ok(Math.abs(splits30.interval800MinSec - (2 * expectedLap3 - 10)) < 0.01);
  assert.ok(Math.abs(splits30.z2EasyMinSecPerMi - (420 + 90)) < 0.01);

  // Swim splits 500m min 12:30 (750s), comp 10:00 (600s)
  const swim = calculateSwimSplits(500, 750, 600, 700);
  assert.equal(formatSecondsToMMSS(swim.minPer100mSec), '2:30');
  assert.equal(formatSecondsToMMSS(swim.minPer50mSec), '1:15');
  assert.equal(Math.round(swim.minPer25mSec), 38);
  assert.equal(formatSecondsToMMSS(swim.compPer100mSec), '2:00');
  assert.equal(formatSecondsToMMSS(swim.compPer50mSec), '1:00');
  assert.equal(Math.round(swim.compPer25mSec), 30);
});

test('Representative candidate profiles route to exact expected tiers, phases, and safety modifiers', () => {
  // 1. Low-BMI novice -> Tier 1 / Phase 0, Rucking OFF, Pull-Up 0-3
  const p1 = evaluateAssessment(SAMPLE_LOW_BMI_OPERATOR);
  assert.equal(p1.tier, 1);
  assert.equal(p1.phase, 'Phase 0');
  assert.equal(p1.ruckingGatedOff, true);
  assert.equal(p1.biometrics.categoryCode, 'UNDERWEIGHT');
  assert.equal(p1.pullUpTrack.code, 'ECCENTRIC_0_3');

  // 2. High-BMI 38yo injured SERE -> Tier 1 / Phase 0, NO water events, DAFMAN High Risk, Age >=35, Prior Injury
  const p2 = evaluateAssessment(SAMPLE_HIGH_BMI_SERE);
  assert.equal(p2.tier, 1);
  assert.equal(p2.phase, 'Phase 0');
  assert.equal(p2.swimSplits, null);
  assert.equal(p2.eventGaps.some((g) => g.isWaterEvent), false);
  assert.equal(p2.biometrics.dafmanHighRisk, true);
  assert.equal(p2.noConsecutiveRunDays, true);
  assert.equal(p2.ruckingGatedOff, true);
  assert.ok(p2.effectiveWeeklyDays <= 4);

  // 3. Female officer (STO/CRO) -> Tier 2 / Phase 2A, Female REDs/pulling/grip modifier, 1500m swim
  const p3 = evaluateAssessment(SAMPLE_FEMALE_OFFICER);
  assert.equal(p3.tier, 2);
  assert.equal(p3.phase, 'Phase 2A');
  assert.equal(p3.swimSplits?.distanceMeters, 1500);
  assert.ok(p3.modifiers.some((m) => m.id === 'mod-female'));
  assert.equal(p3.pullUpTrack.code, 'LOADED_EMOM_11_PLUS');

  // 4. Operator in DFT mode with 0 pool days -> Tier 1, Pool 0 dry-land modifier
  const p4 = evaluateAssessment(SAMPLE_DFT_NO_POOL);
  assert.equal(p4.tier, 1);
  assert.equal(p4.phase, 'Phase 1');
  assert.equal(p4.ruckingGatedOff, true);
  assert.ok(p4.modifiers.some((m) => m.id === 'mod-pool-zero'));

  // 5. High-BMI low-WHtR TACPO -> Tier 3 / Phase 2B/3, Muscular High BMI (no adiposity cap), Rucking ENABLED
  const p5 = evaluateAssessment(SAMPLE_HIGH_BMI_LEAN_TACPO);
  assert.equal(p5.tier, 3);
  assert.equal(p5.phase, 'Phase 2B/3');
  assert.equal(p5.biometrics.categoryCode, 'MUSCULAR_HIGH_BMI');
  assert.equal(p5.ruckingGatedOff, false);
});

test('Prior injury within 12 months forces Phase 1 minimum 16-week ramp even if all IFT mins passed', () => {
  const stoInjured = {
    ...SAMPLE_FEMALE_OFFICER,
    priorInjury12m: true,
  };
  const res = evaluateAssessment(stoInjured);
  assert.equal(res.tier, 2);
  assert.equal(res.phase, 'Phase 1');
  assert.match(res.phaseWeeksLabel, /16-Wk/i);
});

test('Fresh blank intake defaults preserve null/empty inputs through sanitization and evaluate with zero NaNs', () => {
  const fresh = getDefaultPersistedState();
  assert.equal(fresh.inputs.pullups, null);
  assert.equal(fresh.inputs.situps, null);
  assert.equal(fresh.inputs.pushups, null);
  assert.equal(fresh.inputs.runTime, '');
  assert.equal(fresh.inputs.swimTime, null);
  assert.equal(fresh.inputs.age, null);
  assert.equal(fresh.inputs.heightFt, null);
  assert.equal(fresh.inputs.heightIn, null);
  assert.equal(fresh.inputs.weightLbs, null);
  assert.equal(fresh.inputs.waistIn, null);
  assert.equal(hasCompleteBiometrics(fresh.inputs), false);

  // Round-trip through sanitizeImportedState keeps blank fields blank
  const sanitized = sanitizeImportedState(JSON.parse(JSON.stringify(fresh)));
  assert.ok(sanitized);
  assert.equal(sanitized.inputs.pullups, null);
  assert.equal(sanitized.inputs.runTime, '');
  assert.equal(sanitized.inputs.age, null);
  assert.equal(sanitized.inputs.weightLbs, null);

  // Resolving blank inputs for the rules engine yields finite numbers & valid Tier 1 output
  const resolved = resolveCandidateInputs(EMPTY_INTAKE_INPUTS);
  const assessment = evaluateAssessment(resolved);
  assert.equal(Number.isFinite(assessment.biometrics.bmi), true);
  assert.equal(Number.isFinite(assessment.heartRate.hrMax), true);
  assert.equal(Number.isFinite(assessment.runSplits.lap400Sec), true);
  assert.equal(assessment.tier, 1);
});

test('Legacy localStorage track IDs map safely to Enlisted Special Warfare without breaking', () => {
  for (const legacyId of ['enlisted_op_9t5', 'enlisted_op_std', 'enlisted_9t5', 'unknown_legacy']) {
    assert.equal(normalizeTrackId(legacyId), 'enlisted_operator');
    const migrated = sanitizeImportedState({
      schemaVersion: 1,
      inputs: { ...EMPTY_INTAKE_INPUTS, track: legacyId },
      aarLogs: {},
      travelModeByDay: {},
      planViewMode: 'focused',
    });
    assert.ok(migrated);
    assert.equal(migrated.inputs.track, 'enlisted_operator');
    assert.equal(
      TRACK_STANDARDS[migrated.inputs.track].label,
      'Enlisted SW (PJ, CCT, TACP, SR)',
    );
  }
});
