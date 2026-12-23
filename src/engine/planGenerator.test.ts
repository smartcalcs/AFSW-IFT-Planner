import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DFT_TARGETS, EMPTY_INTAKE_INPUTS } from '../data/standards';
import { resolveCandidateInputs } from '../utils/storage';
import type { CandidateInputs } from '../types/afsw';
import { evaluateAssessment } from './rulesEngine';
import {
  formatPlanForClipboard,
  generateMesocyclePlan,
  WEEK4_TAPER_SUMMARY,
} from './planGenerator';

const TEST_PROFILES: { id: string; inputs: CandidateInputs }[] = [
  {
    id: 'low_bmi_operator',
    inputs: {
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
    },
  },
  {
    id: 'high_bmi_sere',
    inputs: {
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
    },
  },
  {
    id: 'female_officer',
    inputs: {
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
    },
  },
  {
    id: 'dft_no_pool',
    inputs: {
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
    },
  },
  {
    id: 'high_bmi_lean_tacpo',
    inputs: {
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
    },
  },
];

test('Top Priority Right Now identifies #1 bottleneck in plain English (0 pool days, low pull-ups, slow run, competitive)', () => {
  // 1. Zero pool days on water track
  const pZeroPool = TEST_PROFILES[3].inputs;
  const planZero = generateMesocyclePlan(pZeroPool, evaluateAssessment(pZeroPool));
  assert.match(planZero.topPriorityMessage, /25m lap pool at least twice a week/i);

  // 2. Low pull-ups with pool access and passing swim/UW
  const pLowPull = {
    ...TEST_PROFILES[0].inputs,
    mode: 'IFT' as const,
    pullups: 3,
    swimTime: '12:15',
    uwStatus: 'Pass' as const,
    poolDays: 2 as const,
  };
  const planPull = generateMesocyclePlan(pLowPull, evaluateAssessment(pLowPull));
  assert.match(planPull.topPriorityMessage, /strict dead-hang pull-up strength 3x\/week/i);

  // 3. Slow run (>45s over cutoff) on SERE track (no water) with passing pull-ups
  const pSlowRun = {
    ...TEST_PROFILES[1].inputs,
    pullups: 10,
    runTime: '12:15',
  };
  const planRun = generateMesocyclePlan(pSlowRun, evaluateAssessment(pSlowRun));
  assert.match(planRun.topPriorityMessage, /aerobic running base without getting shin splints/i);

  // 4. Tier 3 competitive candidate
  const pTier3 = TEST_PROFILES[4].inputs;
  const planTier3 = generateMesocyclePlan(pTier3, evaluateAssessment(pTier3));
  assert.ok(planTier3.topPriorityTitle.length > 10);
  assert.ok(planTier3.topPriorityMessage.length > 30);
});

test('Tier 1 & Tier 2/3 plans use clean Monday–Sunday coach bullets (2–4 per day) without RPE/RIR jargon', () => {
  for (const profile of TEST_PROFILES) {
    const assessment = evaluateAssessment(profile.inputs);
    const plan = generateMesocyclePlan(profile.inputs, assessment);
    assert.equal(plan.weeks.length, 4);

    for (const week of plan.weeks) {
      assert.equal(week.days.length, 7);
      const expectedDays = [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday',
      ];
      week.days.forEach((day, idx) => {
        assert.equal(day.dayLabel, expectedDays[idx]);
        assert.ok(day.title.startsWith(expectedDays[idx]), `Expected ${day.title} to start with ${expectedDays[idx]}`);
        assert.ok(
          day.coachBullets.length >= 2 && day.coachBullets.length <= 4,
          `${profile.id} W${week.weekNumber} ${day.dayLabel} has ${day.coachBullets.length} bullets`,
        );
        const joined = day.coachBullets.join(' ');
        assert.doesNotMatch(joined, /\bRPE\b|\bRIR\b/i, `Found jargon in ${day.title}: ${joined}`);
      });
    }
  }
});

test('Week 4 Deload & Mock IFT cuts volume in half Mon–Tue, takes Wed–Thu off, and runs Mock IFT on Friday', () => {
  const inputs = TEST_PROFILES[0].inputs;
  const assessment = evaluateAssessment(inputs);
  const plan = generateMesocyclePlan(inputs, assessment);

  const w4 = plan.weeks[3];
  assert.equal(w4.isDeload, true);
  assert.equal(w4.focusSummary, WEEK4_TAPER_SUMMARY);
  assert.ok((w4.deloadVolumeCutPct ?? 0) >= 40 && (w4.deloadVolumeCutPct ?? 0) <= 60);
  assert.equal(w4.days[0].category, 'DELOAD_TUNEUP');
  assert.equal(w4.days[1].category, 'DELOAD_TUNEUP');
  assert.equal(w4.days[2].category, 'REST');
  assert.equal(w4.days[3].category, 'REST');
  assert.equal(w4.days[4].category, 'MOCK_IFT');
  assert.match(w4.days[4].coachBullets.join(' '), /2 min rest.*10 min rest/i);
});

test('Age >= 35 & High-BMI Injured SERE plan has ZERO consecutive run/impact days and ZERO swim days', () => {
  const inputs = TEST_PROFILES[1].inputs;
  const assessment = evaluateAssessment(inputs);
  const plan = generateMesocyclePlan(inputs, assessment);

  for (const week of plan.weeks) {
    let prevImpact = false;
    for (const day of week.days) {
      assert.equal(day.hasSwimBlock, false);
      assert.equal(day.isDryLandSwimSubstitute, false);
      assert.doesNotMatch(day.title, /swim/i);
      if (prevImpact && day.isRunImpactDay) {
        assert.fail(
          `Consecutive run/impact day detected on Week ${week.weekNumber} ${day.dayLabel}`,
        );
      }
      prevImpact = day.isRunImpactDay;
    }
  }
});

test('Run progression obeys <= +10% 30-day single-run cap and <= +30% 2-week volume cap across all test profiles', () => {
  for (const profile of TEST_PROFILES) {
    const assessment = evaluateAssessment(profile.inputs);
    const plan = generateMesocyclePlan(profile.inputs, assessment);
    const w1 = plan.weeks[0];
    const w3 = plan.weeks[2];

    const singleRunPct =
      ((w3.longestSingleRunMi - w1.longestSingleRunMi) / w1.longestSingleRunMi) * 100;
    const twoWeekVolPct = ((w3.totalRunMiles - w1.totalRunMiles) / w1.totalRunMiles) * 100;

    assert.ok(singleRunPct <= 10.5, `${profile.id} single run cap exceeded: ${singleRunPct}%`);
    assert.ok(twoWeekVolPct <= 30.5, `${profile.id} 2-week volume cap exceeded: ${twoWeekVolPct}%`);
  }
});

test('Strength days include bodyweight fallback for Travel / No Gym mode', () => {
  const inputs = TEST_PROFILES[2].inputs;
  const assessment = evaluateAssessment(inputs);
  const plan = generateMesocyclePlan(inputs, assessment);

  let strengthDaysFound = 0;
  for (const week of plan.weeks) {
    for (const day of week.days) {
      if (day.hasStrengthBlock) {
        strengthDaysFound++;
        assert.ok(day.bodyweightBullets && day.bodyweightBullets.length >= 2);
      }
    }
  }
  assert.ok(strengthDaysFound >= 6);
});

test('formatPlanForClipboard outputs recruiter-ready plain text with scores, top priority, and weekly plan', () => {
  const inputs = TEST_PROFILES[0].inputs;
  const assessment = evaluateAssessment(inputs);
  const plan = generateMesocyclePlan(inputs, assessment);

  const text = formatPlanForClipboard(inputs, assessment, plan, 1);
  assert.match(text, /CURRENT SCORES VS\. MINIMUMS:/);
  assert.match(text, /TOP PRIORITY RIGHT NOW:/);
  assert.match(text, /Monday – /);
  assert.match(text, /Sunday – Full Rest/);
  assert.match(text, /WEEK 4 TAPER & MOCK IFT:/);
  assert.match(text, /WATER SAFETY REMINDER:/);

  // SERE clipboard omits water safety reminder
  const sereInputs = TEST_PROFILES[1].inputs;
  const sereAssessment = evaluateAssessment(sereInputs);
  const serePlan = generateMesocyclePlan(sereInputs, sereAssessment);
  const sereText = formatPlanForClipboard(sereInputs, sereAssessment, serePlan, 1, 'focused');
  assert.doesNotMatch(sereText, /WATER SAFETY REMINDER:/);
  assert.doesNotMatch(sereText, /\bRPE\b|\bRIR\b/);

  // Full Protocol clipboard includes HR zones, RPE/RIR, Session Intent, Energy System, SWTW Warm-Up, and Guardrails
  const fullText = formatPlanForClipboard(inputs, assessment, plan, 1, 'full_protocol');
  assert.match(fullText, /FULL PROTOCOL BRIEF/);
  assert.match(fullText, /Tanaka HRmax:/);
  assert.match(fullText, /Intent:/);
  assert.match(fullText, /Energy System:/);
  assert.match(fullText, /HR Target:/);
  assert.match(fullText, /RPE \/ RIR:/);
  assert.match(fullText, /Prescribed Warm-Up:/);
  assert.match(fullText, /Cool-Down \/ Regen:/);
  assert.match(fullText, /Guardrail:/);
});

test('Full Protocol populates session intent, energy systems, Tanaka BPM, RPE/RIR, SWTW warm-up, and active demographic/biometric cues', () => {
  for (const profile of TEST_PROFILES) {
    const assessment = evaluateAssessment(profile.inputs);
    const plan = generateMesocyclePlan(profile.inputs, assessment);

    for (const week of plan.weeks) {
      for (const day of week.days) {
        const fp = day.fullProtocol;
        assert.ok(fp.sessionIntent.length > 15);
        assert.ok(fp.energySystem.length > 10);
        assert.match(fp.hrZoneDetail, /bpm/i);
        assert.match(fp.rpeRirDetail, /RPE/i);
        assert.ok(fp.swtwWarmupLabel.includes('SWTW Manual'));
        assert.equal(fp.protocolItems.length, day.coachBullets.length);
        for (const item of fp.protocolItems) {
          assert.ok(item.effortCue.length > 5);
        }
      }
    }
  }

  // Verify 38yo injured High-BMI SERE triggers Age 35+, High-BMI, Prior Injury, and +10% Cap cues
  const injuredSere = TEST_PROFILES[1].inputs;
  const injuredPlan = generateMesocyclePlan(injuredSere, evaluateAssessment(injuredSere));
  const monCues = injuredPlan.weeks[0].days[0].fullProtocol.coachingCues.join(' ');
  assert.match(monCues, /\+10% per 30 days/i);
  assert.match(monCues, /Age 35\+ Tendon/i);
  assert.match(monCues, /High-BMI Joint Protection/i);
  assert.match(monCues, /Prior 12-Month Injury/i);

  // Verify Female officer triggers Female Athlete & REDs (~45 kcal/kg FFM) cue
  const femaleSto = TEST_PROFILES[2].inputs;
  const femalePlan = generateMesocyclePlan(femaleSto, evaluateAssessment(femaleSto));
  const femCues = femalePlan.weeks[0].days[0].fullProtocol.coachingCues.join(' ');
  assert.match(femCues, /45 kcal\/kg FFM/i);
  assert.match(femCues, /3×\/wk/i);
});

test('Blank fresh-visit inputs generate a valid 4-week plan without NaN values', () => {
  const resolved = resolveCandidateInputs(EMPTY_INTAKE_INPUTS);
  const assessment = evaluateAssessment(resolved);
  const plan = generateMesocyclePlan(resolved, assessment);
  assert.equal(plan.weeks.length, 4);
  for (const week of plan.weeks) {
    assert.equal(Number.isFinite(week.totalRunMiles), true);
    for (const day of week.days) {
      assert.doesNotMatch(day.coachBullets.join(' '), /\bNaN\b/);
      assert.doesNotMatch(day.fullProtocol.hrZoneDetail, /\bNaN\b/);
    }
  }
});
