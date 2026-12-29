import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DFT_TARGETS, EMPTY_INTAKE_INPUTS } from '../data/standards';
import { OFFICIAL_IFT_SEQUENCE_RULES } from '../data/swtwReference';
import { resolveCandidateInputs } from '../utils/storage';
import type { CandidateInputs, ImpactLevel, ImpactYears, WeeklyDays } from '../types/afsw';
import { evaluateAssessment } from './rulesEngine';
import {
  EFFORT_EASY,
  EFFORT_HARD,
  EFFORT_OFF,
  EFFORT_STEADY,
  evaluateDomainProfile,
  formatPlanForClipboard,
  generateMesocyclePlan,
  INJURY_PROTECTIVE_RAMP_NOTICE,
  STOP_ON_PAIN_CUE,
  WEEK4_TAPER_SUMMARY,
} from './planGenerator';

const ALLOWED_EFFORT_LABELS = new Set([
  EFFORT_EASY,
  EFFORT_STEADY,
  EFFORT_HARD,
  EFFORT_OFF,
]);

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

test('Modular event-by-event programming pairs advanced run/swim with foundation pull-ups when only pull-ups lag', () => {
  const mixedInputs: CandidateInputs = {
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 5, // Below 8-rep minimum -> foundation pull-ups
    situps: 72, // Competitive
    pushups: 66, // Competitive
    runTime: '9:30', // Advanced (<= 9:50 comp)
    swimTime: '9:50', // Advanced (<= 10:00 comp)
    uwStatus: 'Pass',
    age: 22,
    sex: 'M',
    heightFt: 5,
    heightIn: 11,
    weightLbs: 175,
    waistIn: 31,
    weeklyDays: 6,
    equipment: 'Full Gym',
    poolDays: 2,
    impactLevel: 'High',
    impactYears: '2-3',
    priorInjury12m: false,
    dftTargets: { ...DEFAULT_DFT_TARGETS },
  };

  const assessment = evaluateAssessment(mixedInputs);
  const domain = evaluateDomainProfile(mixedInputs, assessment);
  assert.equal(domain.pullUpLevel, 'foundation');
  assert.equal(domain.runLevel, 'advanced');
  assert.equal(domain.swimLevel, 'advanced');
  assert.equal(domain.bottleneck, 'pullups');

  const plan = generateMesocyclePlan(mixedInputs, assessment);
  const w1Text = plan.weeks[0].days.map((d) => d.coachBullets.join(' ')).join('\n');

  // Advanced track intervals (800m) + advanced fin swim (1,000m) are NOT downgraded
  assert.match(w1Text, /800m at goal pace/i);
  assert.match(w1Text, /1,000m continuous fin swim/i);
  assert.match(w1Text, /500m smooth CSS/i);

  // Foundation pull-up building (2 full rounds of 1-2-3-2-1 pyramid + 3-round core/leg finisher)
  assert.match(w1Text, /2 full rounds of 1-2-3-2-1/i);
  assert.match(w1Text, /1-min plank, 20 four-count flutter kicks, and 15 lunges per leg/i);

  // Auto-injected Pull-Up Weak-Point Finisher on 2-3 training days
  const finisherDays = plan.weeks[0].days.filter((d) =>
    d.coachBullets.some((b) => /Weak-Point Finisher \(10 min – Pull-Ups\)/i.test(b)),
  );
  assert.ok(
    finisherDays.length >= 2 && finisherDays.length <= 3,
    `Expected 2-3 Pull-Up finisher days, got ${finisherDays.length}`,
  );
});

test('Weekly Training Days (3, 4, 5, 6) are genuinely honored with active combo days vs Rest days', () => {
  const baseInputs: CandidateInputs = {
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 10,
    situps: 60,
    pushups: 55,
    runTime: '10:00',
    swimTime: '11:30',
    uwStatus: 'Pass',
    age: 22,
    sex: 'M',
    heightFt: 5,
    heightIn: 10,
    weightLbs: 170,
    waistIn: 31,
    weeklyDays: 3,
    equipment: 'Full Gym',
    poolDays: 2,
    impactLevel: 'Moderate',
    impactYears: '1-2',
    priorInjury12m: false,
    dftTargets: { ...DEFAULT_DFT_TARGETS },
  };

  for (const daysChoice of [3, 4, 5, 6] as WeeklyDays[]) {
    const inputs = { ...baseInputs, weeklyDays: daysChoice };
    const assessment = evaluateAssessment(inputs);
    const plan = generateMesocyclePlan(inputs, assessment);
    assert.equal(plan.effectiveTrainingDays, daysChoice);

    for (const wk of plan.weeks.slice(0, 3)) {
      const active = wk.days.filter((d) => d.category !== 'REST');
      const rest = wk.days.filter((d) => d.category === 'REST');
      assert.equal(
        active.length,
        daysChoice,
        `Expected ${daysChoice} active days in W${wk.weekNumber}, got ${active.length}`,
      );
      assert.equal(rest.length, 7 - daysChoice);

      // Every active day is a legit 45-60 min session
      for (const d of active) {
        assert.ok(
          d.estDurationMin >= 45 && d.estDurationMin <= 60,
          `${daysChoice}-day W${wk.weekNumber} ${d.dayLabel} duration ${d.estDurationMin} outside 45-60m`,
        );
      }

      // Every week still hits strength, run, and swim (2x/wk) even on 3 & 4-day combo schedules
      assert.ok(active.some((d) => d.hasStrengthBlock));
      assert.ok(active.some((d) => d.runMiles > 0));
      assert.equal(active.filter((d) => d.hasSwimBlock).length, 2);

      // Every week has 2-3 Weak-Point Finishers
      const finishers = active.filter((d) =>
        d.coachBullets.some((b) => b.includes('Weak-Point Finisher (10 min')),
      );
      assert.ok(
        finishers.length >= 2 && finishers.length <= 3,
        `${daysChoice}-day W${wk.weekNumber} had ${finishers.length} Weak-Point Finishers`,
      );
    }
  }
});

test('Upgraded workouts meet 45-60 min volume targets (500-700m foundation swims, 2-round pyramids, lower/core blocks, SERE/EOD conditioning)', () => {
  // 1. Foundation swim + 6-rep pull-up pyramid check
  const foundInputs: CandidateInputs = {
    ...TEST_PROFILES[0].inputs,
    pullups: 6,
    weeklyDays: 6,
    poolDays: 2,
  };
  const foundPlan = generateMesocyclePlan(foundInputs, evaluateAssessment(foundInputs));
  const w1 = foundPlan.weeks[0];
  // Tue swim: 100m warm-up + 8x50m + 50m cool-down = 550m
  assert.match(w1.days[1].coachBullets.join(' '), /100m easy/i);
  assert.match(w1.days[1].coachBullets.join(' '), /8 × 50m/i);
  assert.match(w1.days[1].coachBullets.join(' '), /550m total/i);
  // Thu pull-ups: 2 full rounds of 1-2-3-4-3-2-1 + 3-round core/leg finisher
  assert.match(w1.days[3].coachBullets.join(' '), /2 full rounds of 1-2-3-4-3-2-1/i);
  assert.match(w1.days[3].coachBullets.join(' '), /1-min plank, 20 four-count flutter kicks, and 15 lunges per leg/i);
  // Fri swim: 100m warm-up + 12x25m + 100m cool-down = 500m
  assert.match(w1.days[4].coachBullets.join(' '), /12 × 25m/i);
  assert.match(w1.days[4].coachBullets.join(' '), /500m total/i);

  // 2. Non-water healthy SERE Friday gets 25-min steady run / 3-round leg/core circuit
  const healthySere: CandidateInputs = {
    ...TEST_PROFILES[1].inputs,
    age: 22,
    weightLbs: 175,
    waistIn: 32,
    priorInjury12m: false,
    pullups: 12,
    situps: 65,
    pushups: 60,
    runTime: '10:15',
    weeklyDays: 6,
  };
  const serePlan = generateMesocyclePlan(healthySere, evaluateAssessment(healthySere));
  const sereFri = serePlan.weeks[0].days[4];
  assert.match(sereFri.coachBullets.join(' '), /25-min steady run/i);
  assert.match(sereFri.coachBullets.join(' '), /3-round leg\/core circuit/i);
  assert.ok(sereFri.estDurationMin >= 50 && sereFri.estDurationMin <= 60);
});

test('All plans use ONLY plain-English effort labels with ZERO HR zones, BPM, Tanaka, RPE, RIR, or obsolete 15:00 swim cutoff text', () => {
  const forbiddenPattern =
    /\bRPE\b|\bRIR\b|\bHRmax\b|\bTanaka\b|\bbpm\b|\bZone\s*[1-5]\b|\bZ[1-5]\b|Full Protocol|Energy System/i;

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
        assert.ok(
          day.title.startsWith(expectedDays[idx]),
          `Expected ${day.title} to start with ${expectedDays[idx]}`,
        );
        assert.ok(
          ALLOWED_EFFORT_LABELS.has(day.hrZoneTarget),
          `Unexpected effort label: ${day.hrZoneTarget}`,
        );
        assert.ok(
          ALLOWED_EFFORT_LABELS.has(day.rpeTarget),
          `Unexpected effort label: ${day.rpeTarget}`,
        );

        const joined = [
          day.title,
          ...day.coachBullets,
          ...(day.bodyweightBullets ?? []),
          ...day.safetyReminders,
          day.fullProtocol.hrZoneDetail,
          day.fullProtocol.rpeRirDetail,
        ].join(' ');
        assert.doesNotMatch(joined, forbiddenPattern, `Found jargon in ${day.title}: ${joined}`);
      });
    }

    const clipboard = formatPlanForClipboard(profile.inputs, assessment, plan, 1);
    assert.doesNotMatch(clipboard, forbiddenPattern, `Found jargon in clipboard for ${profile.id}`);
  }

  // Verify OFFICIAL_IFT_SEQUENCE_RULES Surface Swim removed 15:00 New Enlistee (9T5)
  const swimRule = OFFICIAL_IFT_SEQUENCE_RULES.find((r) => r.order === 6);
  assert.ok(swimRule);
  const swimText = swimRule.gradingStandards.join(' ');
  assert.doesNotMatch(swimText, /15:00|9T5/i);
  assert.match(swimText, /12:30/);
  assert.match(swimText, /10:00/);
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
  const sereText = formatPlanForClipboard(sereInputs, sereAssessment, serePlan, 1);
  assert.doesNotMatch(sereText, /WATER SAFETY REMINDER:/);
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

test('Equipment Access (Bodyweight, Bar+DBs, Full Gym) differentiates accessory/strength blocks while keeping standards, pool=0 swaps, and taper intact', () => {
  const baseInputs: CandidateInputs = {
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 10,
    situps: 62,
    pushups: 56,
    runTime: '10:05',
    swimTime: '11:40',
    uwStatus: 'Pass',
    age: 23,
    sex: 'M',
    heightFt: 5,
    heightIn: 10,
    weightLbs: 175,
    waistIn: 31,
    weeklyDays: 6,
    equipment: 'Bodyweight',
    poolDays: 2,
    impactLevel: 'Moderate',
    impactYears: '1-2',
    priorInjury12m: false,
    dftTargets: { ...DEFAULT_DFT_TARGETS },
  };

  const bwInputs: CandidateInputs = { ...baseInputs, equipment: 'Bodyweight' };
  const barInputs: CandidateInputs = { ...baseInputs, equipment: 'Bar+DBs' };
  const gymInputs: CandidateInputs = { ...baseInputs, equipment: 'Full Gym' };

  const bwAssessment = evaluateAssessment(bwInputs);
  const barAssessment = evaluateAssessment(barInputs);
  const gymAssessment = evaluateAssessment(gymInputs);

  // IFT standards, tier, and phase remain completely unchanged across equipment modes
  assert.equal(bwAssessment.tier, barAssessment.tier);
  assert.equal(barAssessment.tier, gymAssessment.tier);
  assert.equal(bwAssessment.phase, gymAssessment.phase);

  const bwPlan = generateMesocyclePlan(bwInputs, bwAssessment);
  const barPlan = generateMesocyclePlan(barInputs, barAssessment);
  const gymPlan = generateMesocyclePlan(gymInputs, gymAssessment);

  assert.equal(bwPlan.equipment, 'Bodyweight');
  assert.equal(barPlan.equipment, 'Bar+DBs');
  assert.equal(gymPlan.equipment, 'Full Gym');

  const weekText = (plan: ReturnType<typeof generateMesocyclePlan>) =>
    plan.weeks[0].days.map((d) => d.coachBullets.join(' ')).join('\n');

  const bwText = weekText(bwPlan);
  const barText = weekText(barPlan);
  const gymText = weekText(gymPlan);

  // Distinct programming across all 3 equipment tiers
  assert.notEqual(bwText, barText);
  assert.notEqual(barText, gymText);
  assert.notEqual(bwText, gymText);

  // Bodyweight: strict bar/ring reps, inverted/towel rows, air squats/lunges/planks/burpees; no gym machines/barbells/DBs
  assert.match(bwText, /bar\/ring/i);
  assert.match(bwText, /inverted or towel rows/i);
  assert.match(bwText, /20 air squats/i);
  assert.doesNotMatch(bwText, /lat pulldown|leg press|sled push|goblet|dumbbell|barbell/i);

  // Bar+DBs: barbell/DB rows, goblet squats/RDLs, loaded DB carries; core push-ups/sit-ups intact; no cable/lat pulldown/leg press/sled
  assert.match(barText, /bent-over barbell or dumbbell rows/i);
  assert.match(barText, /goblet squats or barbell\/DB RDLs/i);
  assert.match(barText, /DB farmer carries/i);
  assert.match(barText, /Push-Ups:/i);
  assert.match(barText, /Sit-Ups:/i);
  assert.doesNotMatch(barText, /lat pulldown|leg press|sled push|cable row/i);

  // Full Gym: lat pulldowns/chest-supported rows, leg press/RDLs, sled push, ergs; core push-ups/sit-ups intact
  assert.match(gymText, /chest-supported rows or wide-grip lat pulldowns/i);
  assert.match(gymText, /leg press or rack barbell RDLs/i);
  assert.match(gymText, /sled push/i);
  assert.match(gymText, /SkiErg|rower|row\/ski erg/i);
  assert.match(gymText, /Push-Ups:/i);
  assert.match(gymText, /Sit-Ups:/i);

  // Clipboard includes Equipment Access line for each tier
  assert.match(formatPlanForClipboard(bwInputs, bwAssessment, bwPlan, 1), /Equipment Access: Bodyweight/);
  assert.match(formatPlanForClipboard(barInputs, barAssessment, barPlan, 1), /Equipment Access: Bar\+DBs/);
  assert.match(formatPlanForClipboard(gymInputs, gymAssessment, gymPlan, 1), /Equipment Access: Full Gym/);

  // Pool Access = 0 strictly keeps dry-land/bike/mobility substitutions across all 3 equipment tiers
  for (const equipment of ['Bodyweight', 'Bar+DBs', 'Full Gym'] as const) {
    const noPoolInputs: CandidateInputs = { ...baseInputs, equipment, poolDays: 0 };
    const noPoolPlan = generateMesocyclePlan(noPoolInputs, evaluateAssessment(noPoolInputs));
    const dryDays = noPoolPlan.weeks[0].days.filter((d) => d.isDryLandSwimSubstitute);
    assert.equal(dryDays.length, 2, `Expected 2 dry-land swim substitute days for ${equipment} with 0 pool days`);
    assert.equal(
      noPoolPlan.weeks[0].days.filter((d) => d.hasSwimBlock).length,
      0,
      `Expected 0 pool swim blocks for ${equipment} with 0 pool days`,
    );
    assert.match(
      dryDays.map((d) => d.coachBullets.join(' ')).join(' '),
      /0 Pool Days/i,
    );
  }
});

test('Current Weekly Impact Level (Low / Moderate / High) scales running mileage and interval/tempo volume monotonically while respecting safety caps', () => {
  const baseInputs: CandidateInputs = {
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 10,
    situps: 62,
    pushups: 56,
    runTime: '10:05',
    swimTime: '11:40',
    uwStatus: 'Pass',
    age: 23,
    sex: 'M',
    heightFt: 5,
    heightIn: 10,
    weightLbs: 170,
    waistIn: 31,
    weeklyDays: 6,
    equipment: 'Bar+DBs',
    poolDays: 2,
    impactLevel: 'Moderate',
    impactYears: '1-2',
    priorInjury12m: false,
    dftTargets: { ...DEFAULT_DFT_TARGETS },
  };

  const plans = (['Low', 'Moderate', 'High'] as ImpactLevel[]).map((impactLevel) => {
    const inp = { ...baseInputs, impactLevel };
    return generateMesocyclePlan(inp, evaluateAssessment(inp));
  });

  const [lowPlan, modPlan, highPlan] = plans;
  assert.equal(lowPlan.impactLevel, 'Low');
  assert.equal(modPlan.impactLevel, 'Moderate');
  assert.equal(highPlan.impactLevel, 'High');

  // Monotonic weekly running mileage: Low < Moderate < High across W1-W3
  for (let w = 0; w < 3; w++) {
    assert.ok(
      lowPlan.weeks[w].totalRunMiles < modPlan.weeks[w].totalRunMiles,
      `Expected Low W${w + 1} (${lowPlan.weeks[w].totalRunMiles}) < Moderate (${modPlan.weeks[w].totalRunMiles})`,
    );
    assert.ok(
      modPlan.weeks[w].totalRunMiles < highPlan.weeks[w].totalRunMiles,
      `Expected Moderate W${w + 1} (${modPlan.weeks[w].totalRunMiles}) < High (${highPlan.weeks[w].totalRunMiles})`,
    );
  }

  // Interval repeat counts scale distinctly across Low / Moderate / High
  assert.match(lowPlan.weeks[0].days[0].coachBullets.join(' '), /2 × 800m/);
  assert.match(modPlan.weeks[0].days[0].coachBullets.join(' '), /3 × 800m/);
  assert.match(highPlan.weeks[0].days[0].coachBullets.join(' '), /4 × 800m/);

  // Foundation runner 400m repeats also scale Low (4) < Moderate (6) < High (7)
  const slowBase = { ...baseInputs, runTime: '11:30' };
  const slowLow = generateMesocyclePlan({ ...slowBase, impactLevel: 'Low' }, evaluateAssessment({ ...slowBase, impactLevel: 'Low' }));
  const slowMod = generateMesocyclePlan({ ...slowBase, impactLevel: 'Moderate' }, evaluateAssessment({ ...slowBase, impactLevel: 'Moderate' }));
  const slowHigh = generateMesocyclePlan({ ...slowBase, impactLevel: 'High' }, evaluateAssessment({ ...slowBase, impactLevel: 'High' }));
  assert.match(slowLow.weeks[0].days[0].coachBullets.join(' '), /4 × 400m/);
  assert.match(slowMod.weeks[0].days[0].coachBullets.join(' '), /6 × 400m/);
  assert.match(slowHigh.weeks[0].days[0].coachBullets.join(' '), /7 × 400m/);

  // All 3 levels obey <= +10% single-run cap and <= +30% 2-week volume cap
  for (const plan of [lowPlan, modPlan, highPlan, slowLow, slowMod, slowHigh]) {
    const w1 = plan.weeks[0];
    const w3 = plan.weeks[2];
    const singlePct = ((w3.longestSingleRunMi - w1.longestSingleRunMi) / w1.longestSingleRunMi) * 100;
    const volPct = ((w3.totalRunMiles - w1.totalRunMiles) / w1.totalRunMiles) * 100;
    assert.ok(singlePct <= 10.5, `Single-run cap exceeded for ${plan.impactLevel}: ${singlePct}%`);
    assert.ok(volPct <= 30.5, `2-week volume cap exceeded for ${plan.impactLevel}: ${volPct}%`);
  }
});

test('Running / Impact History (<0.5 to 3+ yrs) adjusts ramp conservatism, run-walk adaptation, and progression safely', () => {
  const baseInputs: CandidateInputs = {
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 12,
    situps: 68,
    pushups: 62,
    runTime: '9:55',
    swimTime: '10:40',
    uwStatus: 'Pass',
    age: 23,
    sex: 'M',
    heightFt: 5,
    heightIn: 10,
    weightLbs: 170,
    waistIn: 31,
    weeklyDays: 5,
    equipment: 'Full Gym',
    poolDays: 2,
    impactLevel: 'Moderate',
    impactYears: '1-2',
    priorInjury12m: false,
    dftTargets: { ...DEFAULT_DFT_TARGETS },
  };

  const histories: ImpactYears[] = ['<0.5', '0.5-1', '1-2', '2-3', '3+'];
  const plansByHistory = histories.map((impactYears) => {
    const inp = { ...baseInputs, impactYears };
    return generateMesocyclePlan(inp, evaluateAssessment(inp));
  });

  const novicePlan = plansByHistory[0]; // <0.5
  const expPlan = plansByHistory[4]; // 3+

  // Distinct ramp summary labels across all 5 history tiers
  const summarySet = new Set(plansByHistory.map((p) => p.impactRampSummary));
  assert.equal(summarySet.size, 5);

  // <0.5 yr enforces Bone-Adaptation run-walk & flatter W1->W3 ramp than 3+ yr
  assert.match(novicePlan.impactRampSummary, /Bone-Adaptation/i);
  assert.match(novicePlan.weeks[0].days[3].coachBullets.join(' '), /Tempo Run-Walk/i);
  assert.match(novicePlan.weeks[0].days[5].coachBullets.join(' '), /Easy Run-Walk/i);
  assert.ok(novicePlan.weeks[0].totalRunMiles < expPlan.weeks[0].totalRunMiles);

  const noviceVolJump =
    ((novicePlan.weeks[2].totalRunMiles - novicePlan.weeks[0].totalRunMiles) /
      novicePlan.weeks[0].totalRunMiles) *
    100;
  const expVolJump =
    ((expPlan.weeks[2].totalRunMiles - expPlan.weeks[0].totalRunMiles) /
      expPlan.weeks[0].totalRunMiles) *
    100;
  assert.ok(noviceVolJump < expVolJump, `Expected novice ramp (${noviceVolJump}%) < experienced (${expVolJump}%)`);
  assert.ok(noviceVolJump <= 6.5, `Expected novice 3-week volume ramp <= 6.5%, got ${noviceVolJump}%`);

  // Every history tier respects <= +10% single-run cap and <= +30% 2-week volume cap
  for (const p of plansByHistory) {
    const w1 = p.weeks[0];
    const w3 = p.weeks[2];
    const singlePct = ((w3.longestSingleRunMi - w1.longestSingleRunMi) / w1.longestSingleRunMi) * 100;
    const volPct = ((w3.totalRunMiles - w1.totalRunMiles) / w1.totalRunMiles) * 100;
    assert.ok(singlePct <= 10.5, `${p.impactYears} single-run cap exceeded: ${singlePct}%`);
    assert.ok(volPct <= 30.5, `${p.impactYears} volume cap exceeded: ${volPct}%`);
  }
});

test('Prior injury checkbox displays 16-week protective ramp notice, swaps bilateral leg blocks/finishers for unilateral symmetry work, and adds Stop-on-Pain cue to every run/leg day', () => {
  const healthyBase: CandidateInputs = {
    track: 'enlisted_sere',
    mode: 'IFT',
    pullups: 6, // triggers Thu leg/core finisher
    situps: 56,
    pushups: 48,
    runTime: '10:20',
    swimTime: null,
    uwStatus: 'Not Tested',
    age: 24,
    sex: 'M',
    heightFt: 5,
    heightIn: 10,
    weightLbs: 170,
    waistIn: 31,
    weeklyDays: 5,
    equipment: 'Bar+DBs',
    poolDays: 0,
    impactLevel: 'Moderate',
    impactYears: '1-2',
    priorInjury12m: false,
    dftTargets: { ...DEFAULT_DFT_TARGETS },
  };

  const healthyPlan = generateMesocyclePlan(healthyBase, evaluateAssessment(healthyBase));
  assert.equal(healthyPlan.injuryProtectiveRampNotice, null);
  assert.equal(
    healthyPlan.weeks[0].days.some((d) => d.safetyReminders.includes(STOP_ON_PAIN_CUE)),
    false,
  );

  for (const equipment of ['Bodyweight', 'Bar+DBs', 'Full Gym'] as const) {
    const injuredInputs: CandidateInputs = {
      ...healthyBase,
      equipment,
      priorInjury12m: true,
    };
    const injuredAssessment = evaluateAssessment(injuredInputs);
    const injuredPlan = generateMesocyclePlan(injuredInputs, injuredAssessment);

    // 1. 16-week protective ramp notice populated
    assert.equal(injuredPlan.injuryProtectiveRampNotice, INJURY_PROTECTIVE_RAMP_NOTICE);
    assert.match(injuredPlan.injuryProtectiveRampNotice ?? '', /16-Week Protective Ramp/i);

    const w1 = injuredPlan.weeks[0];
    const w1AllText = w1.days.map((d) => d.coachBullets.join(' ')).join('\n');

    // 2. Bilateral leg finishers swapped for unilateral symmetry work (split squats + single-leg RDLs)
    assert.match(w1AllText, /split squats/i, `Missing split squats for ${equipment}`);
    assert.match(w1AllText, /single-leg.*RDLs/i, `Missing single-leg RDLs for ${equipment}`);
    assert.doesNotMatch(w1AllText, /20 air squats|12 goblet squats|15 lunges per leg/i);

    // 3. Stop-on-Pain screening cue present on EVERY run/leg day in W1 (Mon, Tue legs, Thu run+legs, Fri legs, Sat run) and NOT on Rest days
    for (const day of w1.days) {
      if (day.category === 'REST') {
        assert.equal(day.safetyReminders.includes(STOP_ON_PAIN_CUE), false);
      } else {
        assert.equal(
          day.safetyReminders.includes(STOP_ON_PAIN_CUE),
          true,
          `Expected Stop-on-Pain cue on ${day.dayLabel} (${day.title}) for ${equipment}`,
        );
      }
    }

    // Also present on Week 4 Monday shakeout & Friday Mock IFT
    assert.equal(injuredPlan.weeks[3].days[0].safetyReminders.includes(STOP_ON_PAIN_CUE), true);
    assert.equal(injuredPlan.weeks[3].days[4].safetyReminders.includes(STOP_ON_PAIN_CUE), true);

    // Clipboard contains protective ramp notice and Stop-on-Pain cue
    const clip = formatPlanForClipboard(injuredInputs, injuredAssessment, injuredPlan, 1);
    assert.match(clip, /16-Week Protective Ramp/i);
    assert.match(clip, /Stop-on-Pain Screen/i);
  }
});
