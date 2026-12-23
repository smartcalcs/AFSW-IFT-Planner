import { TRACK_STANDARDS } from '../data/standards';
import type {
  AssessmentResult,
  BiometricAssessment,
  BmiCategoryCode,
  CandidateInputs,
  EventGap,
  EventStatus,
  HeartRateProfile,
  MskiRiskTier,
  PhaseCode,
  PolarizedRunSplits,
  PullUpPrescription,
  ReadinessTier,
  SafetyModifier,
  SwimSplitTargets,
  WeeklyDays,
} from '../types/afsw';

export function parseTimeToSeconds(mmss: string | null | undefined): number | null {
  if (!mmss) return null;
  const trimmed = mmss.trim();
  const match = /^(\d{1,3}):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  const mins = Number(match[1]);
  const secs = Number(match[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  const total = mins * 60 + secs;
  return total > 0 ? total : null;
}

export function formatSecondsToMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDeltaSeconds(deltaSec: number): string {
  const abs = Math.abs(Math.round(deltaSec));
  const sign = deltaSec > 0 ? '+' : '-';
  return `${sign}${formatSecondsToMMSS(abs)}`;
}

export function evaluateBiometrics(inputs: CandidateInputs): BiometricAssessment {
  const heightTotalIn = Math.max(48, inputs.heightFt * 12 + inputs.heightIn);
  const weightLbs = Math.max(70, inputs.weightLbs);
  const bmi = Number(((weightLbs / (heightTotalIn * heightTotalIn)) * 703).toFixed(2));
  const whtr =
    inputs.waistIn !== null && Number.isFinite(inputs.waistIn) && inputs.waistIn > 0
      ? Number((inputs.waistIn / heightTotalIn).toFixed(3))
      : null;

  let categoryCode: BmiCategoryCode;
  let classificationLabel: string;
  let dafmanHighRisk = false;
  let impactCapActive = false;
  let verifyBfaFlag = false;

  if (bmi < 19.0) {
    categoryCode = 'UNDERWEIGHT';
    classificationLabel = 'UNDERWEIGHT (<19.0 Accession Floor)';
  } else if (bmi < 20.5) {
    categoryCode = 'LOW_BMI';
    classificationLabel = 'LOW BMI (Lean Mass Priority)';
  } else if (bmi > 27.5 && whtr !== null && whtr < 0.5) {
    categoryCode = 'MUSCULAR_HIGH_BMI';
    classificationLabel = 'MUSCULAR HIGH BMI (Verify BFA <=26% M / <=36% F)';
    verifyBfaFlag = true;
  } else if (bmi > 27.5 && (whtr === null || whtr >= 0.5)) {
    categoryCode = 'HIGH_BMI_ADIPOSITY';
    impactCapActive = true;
    dafmanHighRisk = whtr !== null && whtr >= 0.55;
    classificationLabel = dafmanHighRisk
      ? 'HIGH BMI + ELEVATED ADIPOSITY (>27.5; Impact Cap Active — DAFMAN 36-2905 High Risk, WHtR >= 0.55)'
      : 'HIGH BMI + ELEVATED ADIPOSITY (>27.5; Impact Cap Active)';
  } else {
    categoryCode = 'STANDARD';
    classificationLabel = 'STANDARD ATHLETIC BMI (20.5-27.5)';
  }

  // Boer FFM estimate strictly for nutrition kcal/kg FFM and protein guidance
  const weightKg = weightLbs * 0.45359237;
  const heightCm = heightTotalIn * 2.54;
  const rawFfm =
    inputs.sex === 'M'
      ? 0.407 * weightKg + 0.267 * heightCm - 19.2
      : 0.252 * weightKg + 0.473 * heightCm - 48.3;
  const estimatedFfmKg = Number(
    Math.min(weightKg * 0.9, Math.max(weightKg * 0.55, rawFfm)).toFixed(1),
  );

  return {
    heightTotalIn,
    bmi,
    whtr,
    categoryCode,
    classificationLabel,
    dafmanHighRisk,
    impactCapActive,
    verifyBfaFlag,
    estimatedFfmKg,
  };
}

export function calculateHeartRateProfile(age: number): HeartRateProfile {
  const clampedAge = Math.min(42, Math.max(17, Math.round(age)));
  const hrMax = Math.round(208 - 0.7 * clampedAge);
  return {
    hrMax,
    zones: [
      {
        zone: 'Z1',
        name: 'Active Recovery',
        percentLabel: '50-60%',
        minBpm: Math.round(hrMax * 0.5),
        maxBpm: Math.round(hrMax * 0.6),
        purpose: 'True parasympathetic recovery, easy walking, tissue flush',
      },
      {
        zone: 'Z2',
        name: 'Aerobic Base',
        percentLabel: '60-72%',
        minBpm: Math.round(hrMax * 0.6),
        maxBpm: Math.round(hrMax * 0.72),
        purpose: '80% of weekly run/cardio volume; mitochondrial & tendon durability',
      },
      {
        zone: 'Z3',
        name: 'Tempo / Aerobic Power',
        percentLabel: '73-82%',
        minBpm: Math.round(hrMax * 0.73),
        maxBpm: Math.round(hrMax * 0.82),
        purpose: 'Avoid junk-mile drift; reserved for controlled steady-state blocks',
      },
      {
        zone: 'Z4',
        name: 'Lactate Threshold / Interval',
        percentLabel: '83-91%',
        minBpm: Math.round(hrMax * 0.83),
        maxBpm: Math.round(hrMax * 0.91),
        purpose: '20% high-intensity 400m/800m repeats & IFT race-pace conditioning',
      },
      {
        zone: 'Z5',
        name: 'VO2 Max / Peak',
        percentLabel: '92-100%',
        minBpm: Math.round(hrMax * 0.92),
        maxBpm: hrMax,
        purpose: 'Final lap kick & Mock IFT maximal effort ceiling',
      },
    ],
  };
}

export function calculatePolarizedRunSplits(
  runSec: number,
  runDistanceMiles: number,
): PolarizedRunSplits {
  const safeRunSec = Math.max(240, runSec);
  const mileSec = safeRunSec / runDistanceMiles;
  const lap400Sec = safeRunSec / (runDistanceMiles * 4.02336);
  const isThreeMile = runDistanceMiles >= 3.0;

  return {
    runDistanceMiles,
    currentRunSec: safeRunSec,
    mileSec,
    lap400Sec,
    interval400MinSec: Math.max(45, lap400Sec - 6),
    interval400MaxSec: Math.max(49, lap400Sec - 2),
    interval800MinSec: Math.max(95, isThreeMile ? 2 * lap400Sec - 10 : 2 * lap400Sec - 8),
    interval800MaxSec: Math.max(101, isThreeMile ? 2 * lap400Sec - 4 : 2 * lap400Sec - 2),
    z2EasyMinSecPerMi: isThreeMile ? mileSec + 90 : mileSec + 105,
    z2EasyMaxSecPerMi: isThreeMile ? mileSec + 130 : mileSec + 145,
  };
}

export function calculateSwimSplits(
  distanceMeters: 500 | 1500,
  minCutoffSec: number,
  compTargetSec: number,
  currentSwimSec: number | null,
): SwimSplitTargets {
  const per100Div = distanceMeters / 100;
  const per50Div = distanceMeters / 50;
  const per25Div = distanceMeters / 25;

  return {
    distanceMeters,
    minCutoffSec,
    compTargetSec,
    minPer100mSec: minCutoffSec / per100Div,
    minPer50mSec: minCutoffSec / per50Div,
    minPer25mSec: minCutoffSec / per25Div,
    compPer100mSec: compTargetSec / per100Div,
    compPer50mSec: compTargetSec / per50Div,
    compPer25mSec: compTargetSec / per25Div,
    currentSwimSec,
    currentPer100mSec: currentSwimSec !== null ? currentSwimSec / per100Div : null,
    currentPer50mSec: currentSwimSec !== null ? currentSwimSec / per50Div : null,
    currentPer25mSec: currentSwimSec !== null ? currentSwimSec / per25Div : null,
  };
}

export function evaluatePullUpTrack(pullups: number): PullUpPrescription {
  if (pullups <= 3) {
    return {
      code: 'ECCENTRIC_0_3',
      title: '0–3 Reps: Eccentric & Assisted Foundation',
      summary: 'Build strict dead-hang pulling strength and scapular control before volume ladders.',
      weeklyStructure: [
        '4–6s slow eccentric negatives (4–5 sets x 3–4 reps, 2 min rest)',
        'Band-assisted strict pull-ups (3 sets x 5–6 reps, full dead-hang lockout)',
        'Inverted bodyweight rows (3 sets x 8–12 reps, chest-to-bar)',
        '2x/wk dedicated forearm & grip durability (dead hangs, towel holds, wrist curls)',
      ],
    };
  }
  if (pullups <= 10) {
    return {
      code: 'DENSITY_4_10',
      title: '4–10 Reps: Submaximal Density Ladders',
      summary: 'Accumulate high-quality strict reps, leaving 1–2 reps in the tank to eliminate form breakdown.',
      weeklyStructure: [
        'Submaximal density ladders: 3–4 rounds of 1-2-3 building to 1-2-3-4 (leave 1–2 reps in the tank)',
        'Strict dead-hang pause at bottom + chin clearly over bar (no kipping)',
        '2x/wk strict pulling exposure plus horizontal rowing balance',
      ],
    };
  }
  return {
    code: 'LOADED_EMOM_11_PLUS',
    title: '11+ Reps: Weighted Strength + Cadence EMOM',
    summary: 'Raise absolute pulling ceiling with external load and lock in race-day test cadence.',
    weeklyStructure: [
      '1x/wk Loaded Pull-Ups: 4–5 sets x 3–5 reps (+10–35 lb belt/vest, 2–3 min rest)',
      '1x/wk Cadence EMOM: 10–12 min EMOM at 35–45% max reps per minute (crisp test tempo)',
      'Maintain scapular depression and controlled eccentric return to prevent medial elbow strain',
    ],
  };
}

function repEventStatus(current: number, min: number, comp: number): EventStatus {
  if (current >= comp) return 'COMPETITIVE';
  if (current >= min) return 'MIN_MET';
  return 'BELOW_MIN';
}

function timeEventStatus(currentSec: number | null, minSec: number, compSec: number): EventStatus {
  if (currentSec === null) return 'NOT_TESTED';
  if (currentSec <= compSec) return 'COMPETITIVE';
  if (currentSec <= minSec) return 'MIN_MET';
  return 'BELOW_MIN';
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function evaluateAssessment(inputs: CandidateInputs): AssessmentResult {
  const track = TRACK_STANDARDS[inputs.track];
  const biometrics = evaluateBiometrics(inputs);
  const heartRate = calculateHeartRateProfile(inputs.age);

  const effectiveRunDistMi = inputs.mode === 'DFT' ? 1.5 : track.runDistanceMiles;
  const parsedRunSec = parseTimeToSeconds(inputs.runTime);
  const currentRunSec = parsedRunSec ?? (inputs.mode === 'DFT' ? 720 : track.runMinSec);
  const runSplits = calculatePolarizedRunSplits(currentRunSec, effectiveRunDistMi);

  const dftRunTargetSec = parseTimeToSeconds(inputs.dftTargets.runTime) ?? 720;

  // Swim splits only for water tracks
  const parsedSwimSec =
    track.hasWaterEvents && inputs.mode === 'IFT' ? parseTimeToSeconds(inputs.swimTime) : null;
  const swimSplits =
    track.hasWaterEvents && track.swimDistanceMeters && track.swimMinSec && track.swimCompSec
      ? calculateSwimSplits(
          track.swimDistanceMeters,
          track.swimMinSec,
          track.swimCompSec,
          parsedSwimSec,
        )
      : null;

  // Build Event Gaps against official AETC Form 1035 IFT standards
  const eventGaps: EventGap[] = [];

  // 1. Pull-ups
  const puStatus = repEventStatus(inputs.pullups, track.pullupsMin, track.pullupsComp);
  eventGaps.push({
    id: 'pullups',
    name: `Pull-Ups (${track.pullupsTimeLimitMin} min)`,
    unitLabel: 'reps',
    currentDisplay: `${inputs.pullups} reps`,
    minDisplay: `${track.pullupsMin} reps`,
    compDisplay: `${track.pullupsComp} reps`,
    dftTargetDisplay: inputs.mode === 'DFT' ? `${inputs.dftTargets.pullups} reps` : undefined,
    dftPassed: inputs.mode === 'DFT' ? inputs.pullups >= inputs.dftTargets.pullups : undefined,
    gapToMinDisplay:
      inputs.pullups >= track.pullupsMin
        ? `+${inputs.pullups - track.pullupsMin} over min`
        : `${inputs.pullups - track.pullupsMin} reps needed`,
    gapToCompDisplay:
      inputs.pullups >= track.pullupsComp
        ? `+${inputs.pullups - track.pullupsComp} over comp`
        : `${inputs.pullups - track.pullupsComp} to comp`,
    status: puStatus,
    progressToCompPct: clampPct((inputs.pullups / track.pullupsComp) * 100),
    isWaterEvent: false,
  });

  // 2. Sit-ups
  const suStatus = repEventStatus(inputs.situps, track.situpsMin, track.situpsComp);
  eventGaps.push({
    id: 'situps',
    name: 'Sit-Ups (2 min)',
    unitLabel: 'reps',
    currentDisplay: `${inputs.situps} reps`,
    minDisplay: `${track.situpsMin} reps`,
    compDisplay: `${track.situpsComp} reps`,
    dftTargetDisplay: inputs.mode === 'DFT' ? `${inputs.dftTargets.situps} reps` : undefined,
    dftPassed: inputs.mode === 'DFT' ? inputs.situps >= inputs.dftTargets.situps : undefined,
    gapToMinDisplay:
      inputs.situps >= track.situpsMin
        ? `+${inputs.situps - track.situpsMin} over min`
        : `${inputs.situps - track.situpsMin} reps needed`,
    gapToCompDisplay:
      inputs.situps >= track.situpsComp
        ? `+${inputs.situps - track.situpsComp} over comp`
        : `${inputs.situps - track.situpsComp} to comp`,
    status: suStatus,
    progressToCompPct: clampPct((inputs.situps / track.situpsComp) * 100),
    isWaterEvent: false,
  });

  // 3. Push-ups
  const pushStatus = repEventStatus(inputs.pushups, track.pushupsMin, track.pushupsComp);
  eventGaps.push({
    id: 'pushups',
    name: 'Push-Ups (2 min)',
    unitLabel: 'reps',
    currentDisplay: `${inputs.pushups} reps`,
    minDisplay: `${track.pushupsMin} reps`,
    compDisplay: `${track.pushupsComp} reps`,
    dftTargetDisplay: inputs.mode === 'DFT' ? `${inputs.dftTargets.pushups} reps` : undefined,
    dftPassed: inputs.mode === 'DFT' ? inputs.pushups >= inputs.dftTargets.pushups : undefined,
    gapToMinDisplay:
      inputs.pushups >= track.pushupsMin
        ? `+${inputs.pushups - track.pushupsMin} over min`
        : `${inputs.pushups - track.pushupsMin} reps needed`,
    gapToCompDisplay:
      inputs.pushups >= track.pushupsComp
        ? `+${inputs.pushups - track.pushupsComp} over comp`
        : `${inputs.pushups - track.pushupsComp} to comp`,
    status: pushStatus,
    progressToCompPct: clampPct((inputs.pushups / track.pushupsComp) * 100),
    isWaterEvent: false,
  });

  // 4. Run
  const isOfficerInDft = inputs.mode === 'DFT' && track.runDistanceMiles === 3.0;
  // If Officer track in DFT (1.5-mi screening), project 3-mi equivalent conservatively (2.10x 1.5-mi) to display gap while flagging full 3-mi untested
  const comparableRunSec = isOfficerInDft ? Math.round(currentRunSec * 2.1) : currentRunSec;
  const runStatus: EventStatus = isOfficerInDft
    ? 'NOT_TESTED'
    : timeEventStatus(currentRunSec, track.runMinSec, track.runCompSec);
  const runDeltaMin = track.runMinSec - comparableRunSec; // positive = faster than min
  const runDeltaComp = track.runCompSec - comparableRunSec;
  const runPct =
    comparableRunSec <= track.runCompSec
      ? 100
      : clampPct(100 - ((comparableRunSec - track.runCompSec) / (track.runMinSec * 0.45)) * 100);

  eventGaps.push({
    id: 'run',
    name: `${track.runDistanceMiles}-mi Run`,
    unitLabel: 'MM:SS',
    currentDisplay: isOfficerInDft
      ? `${formatSecondsToMMSS(currentRunSec)} (1.5-mi DFT)`
      : formatSecondsToMMSS(currentRunSec),
    minDisplay: formatSecondsToMMSS(track.runMinSec),
    compDisplay: formatSecondsToMMSS(track.runCompSec),
    dftTargetDisplay:
      inputs.mode === 'DFT' ? `${formatSecondsToMMSS(dftRunTargetSec)} (1.5-mi)` : undefined,
    dftPassed: inputs.mode === 'DFT' ? currentRunSec <= dftRunTargetSec : undefined,
    gapToMinDisplay: isOfficerInDft
      ? `3-mi untested (est. ${formatSecondsToMMSS(comparableRunSec)})`
      : runDeltaMin >= 0
        ? `${formatSecondsToMMSS(runDeltaMin)} faster than min`
        : `${formatSecondsToMMSS(Math.abs(runDeltaMin))} slower than min`,
    gapToCompDisplay: isOfficerInDft
      ? `Full 3-mi IFT required (${formatSecondsToMMSS(track.runCompSec)} comp)`
      : runDeltaComp >= 0
        ? `${formatSecondsToMMSS(runDeltaComp)} faster than comp`
        : `${formatSecondsToMMSS(Math.abs(runDeltaComp))} off comp`,
    status: runStatus,
    progressToCompPct: runPct,
    isWaterEvent: false,
  });

  // 5 & 6. Water Events (ONLY for water tracks; completely omitted for SERE / EOD)
  if (track.hasWaterEvents && track.swimDistanceMeters && track.swimMinSec && track.swimCompSec) {
    const effectiveUw = inputs.mode === 'DFT' ? 'Not Tested' : inputs.uwStatus;
    const uwEventStatus: EventStatus =
      effectiveUw === 'Pass'
        ? 'COMPETITIVE'
        : effectiveUw === 'Not Tested'
          ? 'NOT_TESTED'
          : 'BELOW_MIN';

    eventGaps.push({
      id: 'uw',
      name: '2×25m Underwater (3-min cycles)',
      unitLabel: 'Pass/Fail',
      currentDisplay: effectiveUw,
      minDisplay: 'Pass (2×25m)',
      compDisplay: 'Pass (Clean Form)',
      gapToMinDisplay:
        effectiveUw === 'Pass'
          ? 'Standard met'
          : effectiveUw === 'Not Tested'
            ? 'Required for full IFT'
            : 'Remediation required',
      gapToCompDisplay: effectiveUw === 'Pass' ? 'Ready' : 'Pass required under supervision',
      status: uwEventStatus,
      progressToCompPct: effectiveUw === 'Pass' ? 100 : effectiveUw === 'Needs Work' ? 40 : 0,
      isWaterEvent: true,
    });

    const swimStatus = timeEventStatus(parsedSwimSec, track.swimMinSec, track.swimCompSec);
    const swimDeltaMin = parsedSwimSec !== null ? track.swimMinSec - parsedSwimSec : null;
    const swimDeltaComp = parsedSwimSec !== null ? track.swimCompSec - parsedSwimSec : null;
    const swimPct =
      parsedSwimSec === null
        ? 0
        : parsedSwimSec <= track.swimCompSec
          ? 100
          : clampPct(100 - ((parsedSwimSec - track.swimCompSec) / (track.swimMinSec * 0.45)) * 100);

    eventGaps.push({
      id: 'swim',
      name: `${track.swimDistanceMeters.toLocaleString()}m Surface Swim`,
      unitLabel: 'MM:SS',
      currentDisplay: parsedSwimSec !== null ? formatSecondsToMMSS(parsedSwimSec) : 'Not Tested',
      minDisplay: formatSecondsToMMSS(track.swimMinSec),
      compDisplay: formatSecondsToMMSS(track.swimCompSec),
      gapToMinDisplay:
        swimDeltaMin === null
          ? 'Full IFT swim required'
          : swimDeltaMin >= 0
            ? `${formatSecondsToMMSS(swimDeltaMin)} faster than min`
            : `${formatSecondsToMMSS(Math.abs(swimDeltaMin))} slower than min`,
      gapToCompDisplay:
        swimDeltaComp === null
          ? `Target ${formatSecondsToMMSS(track.swimCompSec)}`
          : swimDeltaComp >= 0
            ? `${formatSecondsToMMSS(swimDeltaComp)} faster than comp`
            : `${formatSecondsToMMSS(Math.abs(swimDeltaComp))} off comp`,
      status: swimStatus,
      progressToCompPct: swimPct,
      isWaterEvent: true,
    });
  }

  // Count failed minimums and below competitive across track events
  const failedMinCount = eventGaps.filter(
    (g) => g.status === 'BELOW_MIN' || g.status === 'NOT_TESTED',
  ).length;
  const belowCompCount = eventGaps.filter((g) => g.status !== 'COMPETITIVE').length;

  // Tier & Phase Routing
  const highAdiposityTier1Trigger =
    biometrics.bmi > 29.0 && (biometrics.whtr === null || biometrics.whtr >= 0.55);
  const dftOnWaterTrack = inputs.mode === 'DFT' && track.hasWaterEvents;
  const lowImpactHistory = inputs.impactYears === '<0.5' || inputs.impactYears === '0.5-1';

  let tier: ReadinessTier;
  let tierLabel: string;
  let phase: PhaseCode;
  let phaseWeeksLabel: string;
  const phaseRationale: string[] = [];

  if (failedMinCount > 0 || dftOnWaterTrack || highAdiposityTier1Trigger) {
    tier = 1;
    tierLabel = 'Tier 1 — Pass the IFT / Remediation';
    if (failedMinCount > 0) {
      phaseRationale.push(`${failedMinCount} official AETC 1035 event(s) below minimum or untested.`);
    }
    if (dftOnWaterTrack) {
      phaseRationale.push('DFT (Land Only) mode active on a water-event track; full IFT water qualification pending.');
    }
    if (highAdiposityTier1Trigger) {
      phaseRationale.push('BMI > 29.0 with WHtR >= 0.55 (or no waist entry) triggers protective Tier 1 entry.');
    }

    if (failedMinCount >= 3 || inputs.pullups <= 3 || inputs.impactYears === '<0.5') {
      phase = 'Phase 0';
      phaseWeeksLabel = '20–24 Weeks';
      if (failedMinCount >= 3) phaseRationale.push('>=3 events below minimum/untested -> Phase 0 foundation.');
      if (inputs.pullups <= 3) phaseRationale.push('Pull-ups <= 3 reps -> Phase 0 eccentric pulling foundation.');
      if (inputs.impactYears === '<0.5') phaseRationale.push('Impact history < 0.5 yr -> Phase 0 bone/tendon ramp.');
    } else {
      phase = 'Phase 1';
      phaseWeeksLabel = '16 Weeks';
      phaseRationale.push('Targeted 16-week remediation to clear all AETC Form 1035 minimums safely.');
    }
  } else if (belowCompCount > 0 || inputs.priorInjury12m || lowImpactHistory) {
    tier = 2;
    tierLabel = 'Tier 2 — Competitive Margin';
    if (belowCompCount > 0) {
      phaseRationale.push(`All minimums cleared; ${belowCompCount} event(s) still below competitive targets.`);
    }
    if (lowImpactHistory) {
      phaseRationale.push(`Impact history (${inputs.impactYears} yr) < 1.0 yr requires gradual durability ramp.`);
    }
    if (inputs.priorInjury12m) {
      phase = 'Phase 1';
      phaseWeeksLabel = 'Min 16-Wk Protective Ramp';
      phaseRationale.push('Prior lower-extremity/training injury within 12 months enforces minimum 16-week protective ramp.');
    } else {
      phase = 'Phase 2A';
      phaseWeeksLabel = '12 Weeks';
      phaseRationale.push('12-week polarized progression to build margin to competitive targets.');
    }
  } else {
    tier = 3;
    tierLabel = 'Tier 3 — SWCC Pipeline Durability';
    phase = 'Phase 2B/3';
    phaseWeeksLabel = '8–12 Weeks';
    phaseRationale.push('All AETC Form 1035 competitive targets met with >= 1.0 yr impact history and zero prior 12-month injuries.');
  }

  // Rucking Gate Rules
  let ruckingGatedOff = false;
  let ruckingRuleSummary = '';
  if (tier === 1) {
    ruckingGatedOff = true;
    ruckingRuleSummary = 'GATED OFF — Rucking prohibited in Tier 1 until all IFT minimums and base tissue tolerance are achieved.';
  } else if (biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    ruckingGatedOff = true;
    ruckingRuleSummary = 'GATED OFF — High BMI + Elevated Adiposity impact cap disables loaded rucking until composition & impact capacity improve.';
  } else if (biometrics.categoryCode === 'UNDERWEIGHT' || biometrics.categoryCode === 'LOW_BMI') {
    ruckingGatedOff = false;
    ruckingRuleSummary = 'CAPPED (<=20 lb) — Delay >20 lb rucking until lean mass floor (>=20.5 BMI) and compound strength targets are established.';
  } else if (inputs.age >= 35) {
    ruckingGatedOff = false;
    ruckingRuleSummary = 'BIWEEKLY MAX (1x/14 days) — Age >=35 tendon recovery guard limits loaded rucking to Weeks 1 & 3 only.';
  } else if (inputs.priorInjury12m) {
    ruckingGatedOff = false;
    ruckingRuleSummary = 'PROTECTIVE RAMP — Light load (20–30 lb max), flat terrain only, strict stop-on-pain screen.';
  } else {
    ruckingGatedOff = false;
    ruckingRuleSummary =
      tier === 3
        ? 'ENABLED — Weekly progressive SWCC pipeline durability rucking (35–45 lb dry, 15:00/mi strict fast-walk).'
        : 'ENABLED — Controlled progression (25–35 lb, 1x/wk, non-consecutive from hard track days).';
  }

  // MSKI Risk Tier
  let mskiScore = 0;
  const mskiFactors: string[] = [];
  if (inputs.priorInjury12m) {
    mskiScore += 3;
    mskiFactors.push('Prior injury in past 12 months (+3 risk)');
  }
  if (inputs.impactYears === '<0.5') {
    mskiScore += 2;
    mskiFactors.push('Impact history < 0.5 years (+2 bone stress risk)');
  } else if (inputs.impactYears === '0.5-1') {
    mskiScore += 1;
    mskiFactors.push('Impact history 0.5–1.0 years (+1 adaptation risk)');
  }
  if (biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    mskiScore += biometrics.dafmanHighRisk ? 3 : 2;
    mskiFactors.push(
      biometrics.dafmanHighRisk
        ? 'High BMI + WHtR >= 0.55 DAFMAN High Risk (+3 joint load)'
        : 'High BMI + elevated adiposity >27.5 (+2 joint load)',
    );
  } else if (biometrics.categoryCode === 'UNDERWEIGHT') {
    mskiScore += 2;
    mskiFactors.push('Underweight BMI < 19.0 (+2 low bone mineral / stress fracture risk)');
  } else if (biometrics.categoryCode === 'LOW_BMI') {
    mskiScore += 1;
    mskiFactors.push('Low BMI 19.0–20.4 (+1 lean mass deficit risk)');
  }
  if (inputs.age >= 35) {
    mskiScore += 2;
    mskiFactors.push('Age >= 35 (+2 tendon remodeling recovery demand)');
  } else if (inputs.age >= 25) {
    mskiScore += 1;
    mskiFactors.push('Age 25–34 (+1 recovery spacing requirement)');
  }
  if (inputs.impactLevel === 'Low') {
    mskiScore += 1;
    mskiFactors.push('Current weekly impact exposure is Low (+1 acute spike sensitivity)');
  }

  let mskiRiskTier: MskiRiskTier;
  if (mskiScore >= 6) mskiRiskTier = 'VERY HIGH';
  else if (mskiScore >= 4) mskiRiskTier = 'HIGH';
  else if (mskiScore >= 2) mskiRiskTier = 'MODERATE';
  else mskiRiskTier = 'LOW';

  if (mskiFactors.length === 0) {
    mskiFactors.push('Established impact history (>=1 yr), athletic BMI, no prior 12-month injuries.');
  }

  // Pull-Up Track
  const pullUpTrack = evaluatePullUpTrack(inputs.pullups);

  // Mandatory Safety, Demographic, Biometric, Pull-Up & Swim Modifiers
  const modifiers: SafetyModifier[] = [];

  if (inputs.priorInjury12m) {
    modifiers.push({
      id: 'mod-prior-injury',
      category: 'Injury',
      severity: 'critical',
      title: 'Prior 12-Month Injury Protective Protocol',
      directives: [
        'Enforce minimum 16-week protective ramp before peak selection intensity.',
        'Mandatory unilateral leg symmetry block (Bulgarian split squats, single-leg RDLs, slow step-downs) on every strength day.',
        'Stop-on-Pain Screen: terminate running/impact immediately if localized sharp pain >= 3/10, gait asymmetry/limping occurs, or soreness persists >24 hours.',
      ],
    });
  }

  if (inputs.age >= 35) {
    modifiers.push({
      id: 'mod-age-35',
      category: 'Age',
      severity: 'caution',
      title: 'Age >= 35 Tendon & Impact Recovery Guard',
      directives: [
        'Zero consecutive run or high-impact days across the weekly schedule.',
        '12–15 minute progressive dynamic warm-up before every training session.',
        'Replace depth jumps / high-shock plyometrics with heavy slow eccentric tendon work (eccentric heel drops, tempo split squats).',
        'Biweekly ruck maximum (1x per 14 days) once cleared for rucking.',
      ],
    });
  } else if (inputs.age >= 25) {
    modifiers.push({
      id: 'mod-age-25',
      category: 'Age',
      severity: 'info',
      title: 'Age 25–34 Hard-Session Spacing',
      directives: [
        'Maintain >= 48 hours between hard track intervals / plyometric sessions.',
        'Keep easy aerobic base runs strictly at an easy conversational pace.',
      ],
    });
  }

  if (inputs.sex === 'F') {
    modifiers.push({
      id: 'mod-female',
      category: 'Sex / Fueling',
      severity: 'caution',
      title: 'Female Candidate Pulling, Grip & REDs Fueling Guard',
      directives: [
        '3x/week upper-body pulling frequency (vertical + horizontal pull distribution).',
        '2x/week 10–15 min dedicated forearm & grip durability sessions.',
        'REDs / Energy Availability Guard: target ~45 kcal/kg FFM/day (~' +
          Math.round(biometrics.estimatedFfmKg * 45) +
          ' kcal/day above exercise expenditure) — avoid low-carbohydrate blocks and rapid deficits.',
      ],
    });
  }

  if (biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    modifiers.push({
      id: 'mod-high-bmi',
      category: 'Biometrics',
      severity: 'critical',
      title: biometrics.dafmanHighRisk
        ? 'High BMI + Elevated Adiposity (DAFMAN 36-2905 High Risk Active)'
        : 'High BMI + Elevated Adiposity Impact Cap',
      directives: [
        'Cap running at 2–3 non-consecutive days/week using structured run-walk progression.',
        'Substitute remaining aerobic volume with bike, elliptical, or swim at an easy conversational pace.',
        'Gate rucking OFF until BMI/WHtR and impact tolerance clear remediation thresholds.',
        `Moderate deficit only: maintain Energy Availability >= 30–32 kcal/kg FFM/d and ~2.2 g/kg FFM protein (~${Math.round(biometrics.estimatedFfmKg * 2.2)} g/day).`,
      ],
    });
  } else if (
    biometrics.categoryCode === 'UNDERWEIGHT' ||
    biometrics.categoryCode === 'LOW_BMI'
  ) {
    modifiers.push({
      id: 'mod-low-bmi',
      category: 'Biometrics',
      severity: biometrics.categoryCode === 'UNDERWEIGHT' ? 'critical' : 'caution',
      title:
        biometrics.categoryCode === 'UNDERWEIGHT'
          ? 'Underweight (<19.0 Accession Floor) — Lean Mass Surplus Required'
          : 'Low BMI (19.0–20.4) — Lean Mass Priority',
      directives: [
        'Daily +300–400 kcal structured caloric surplus with carbohydrate fueling around every session.',
        '3x/week progressive compound lifting (squat, hinge, press, pull).',
        inputs.age >= 35 || inputs.priorInjury12m
          ? 'Use controlled eccentric tendon loading instead of high-impact hops due to age/injury guard.'
          : 'Include low-volume multidirectional hops (2x/wk) to stimulate bone mineral density.',
        'Delay any ruck load > 20 lb until lean mass crosses >= 20.5 BMI.',
      ],
    });
  } else if (biometrics.categoryCode === 'MUSCULAR_HIGH_BMI') {
    modifiers.push({
      id: 'mod-muscular-bmi',
      category: 'Biometrics',
      severity: 'info',
      title: 'Muscular High BMI — Body Fat Assessment Verification',
      directives: [
        'WHtR < 0.50 confirms lean muscular build; adiposity impact cap is NOT triggered.',
        'Verify official Body Fat Assessment (BFA <= 26% Male / <= 36% Female) prior to MEPS/accession processing.',
      ],
    });
  }

  modifiers.push({
    id: 'mod-pullup',
    category: 'Pull-Up',
    severity: inputs.pullups <= 3 ? 'caution' : 'info',
    title: pullUpTrack.title,
    directives: pullUpTrack.weeklyStructure,
  });

  if (track.hasWaterEvents) {
    if (inputs.poolDays === 0) {
      modifiers.push({
        id: 'mod-pool-zero',
        category: 'Pool / Water',
        severity: 'critical',
        title: 'Zero Pool Access — Dry-Land Swim Prep & Pool Acquisition Required',
        directives: [
          'Substitute pool slots with dry-land shoulder/thoracic + ankle plantarflexion mobility and easy conversational cardio.',
          'Complete the Pool-Access Checklist (YMCA, municipal lap pool, university rec pass, or base aquatic center) immediately to clear water events.',
          'Shallow Water Blackout Safety Rule: NEVER train breath-holds or underwater swims alone and NEVER hyperventilate.',
        ],
      });
    } else {
      modifiers.push({
        id: 'mod-pool-active',
        category: 'Pool / Water',
        severity: 'info',
        title: `Water Track Pool Protocol (${inputs.poolDays} day${inputs.poolDays > 1 ? 's' : ''}/wk)`,
        directives: [
          'Open every pool workout with Catch-Up, 6-3-6, Fingertip Drag, and head-down streamline drills before paced 25m/50m/100m repeats.',
          'Pin Shallow Water Blackout safety banner on every pool session (never train alone, never hyperventilate).',
        ],
      });
    }
  }

  if (ruckingGatedOff) {
    modifiers.push({
      id: 'mod-ruck-off',
      category: 'Rucking',
      severity: 'caution',
      title: 'Rucking Gated OFF',
      directives: [ruckingRuleSummary],
    });
  }

  // Schedule Safety Caps (effectiveWeeklyDays & maxWeeklyRunDays)
  const noConsecutiveRunDays =
    inputs.age >= 35 ||
    inputs.priorInjury12m ||
    biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY';

  let effectiveWeeklyDays: WeeklyDays = inputs.weeklyDays;
  const capReasons: string[] = [];

  if (inputs.weeklyDays === 6 && (inputs.age >= 35 || inputs.priorInjury12m)) {
    effectiveWeeklyDays = 5;
    capReasons.push(
      inputs.age >= 35 && inputs.priorInjury12m
        ? 'Age >=35 + prior 12m injury'
        : inputs.age >= 35
          ? 'Age >=35 tendon recovery guard'
          : 'Prior 12m injury protective ramp',
    );
  }
  if (
    biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY' &&
    effectiveWeeklyDays > 5
  ) {
    effectiveWeeklyDays = 5;
    capReasons.push('High BMI + elevated adiposity impact cap');
  }
  if (
    biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY' &&
    inputs.priorInjury12m &&
    effectiveWeeklyDays > 4
  ) {
    effectiveWeeklyDays = 4;
    capReasons.push('Combined High BMI + prior injury caps intensive days to 4/wk');
  }

  let maxWeeklyRunDays = 4;
  if (biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    maxWeeklyRunDays = tier === 1 || inputs.priorInjury12m ? 2 : 3;
  } else if (noConsecutiveRunDays) {
    maxWeeklyRunDays = 3;
  } else if (effectiveWeeklyDays <= 3) {
    maxWeeklyRunDays = 2;
  } else if (effectiveWeeklyDays === 4) {
    maxWeeklyRunDays = 3;
  }

  const scheduleCapNote =
    capReasons.length > 0
      ? `Requested ${inputs.weeklyDays} days/wk automatically capped to ${effectiveWeeklyDays} intensive training days/wk (${capReasons.join('; ')}); remaining days converted to genuine Active Recovery / Rest.`
      : noConsecutiveRunDays
        ? `Non-consecutive run/impact spacing enforced (max ${maxWeeklyRunDays} run days/wk).`
        : null;

  // Nutrition & Energy Availability Summary
  const ffm = biometrics.estimatedFfmKg;
  let nutritionGuidance: AssessmentResult['nutritionGuidance'];

  if (biometrics.categoryCode === 'UNDERWEIGHT' || biometrics.categoryCode === 'LOW_BMI') {
    nutritionGuidance = {
      energyTarget: '+300 to +400 kcal/day structured surplus',
      proteinTarget: `${Math.round(ffm * 2.0)}–${Math.round(ffm * 2.2)} g/day (~2.0–2.2 g/kg FFM)`,
      notes: [
        'Prioritize peri-workout carbohydrates (40–60g pre/post) to fuel 3x/wk compound lifting and protect bone density.',
        ...(inputs.sex === 'F'
          ? [`Maintain Energy Availability >= 45 kcal/kg FFM/d (~${Math.round(ffm * 45)} kcal baseline EA) to prevent REDs.`]
          : []),
      ],
    };
  } else if (biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    nutritionGuidance = {
      energyTarget: `Moderate deficit keeping EA >= 30–32 kcal/kg FFM/d (~${Math.round(ffm * 31)} kcal floor above exercise)`,
      proteinTarget: `~${Math.round(ffm * 2.2)} g/day (~2.2 g/kg FFM)`,
      notes: [
        'Avoid crash dieting: dropping EA below 30 kcal/kg FFM/d spikes stress fracture risk and erodes pull-up strength.',
        ...(inputs.sex === 'F'
          ? ['Female REDs guard active: avoid low-carb training blocks; keep carbohydrate intake timed around workouts.']
          : ['Time carbohydrates around hard running and pulling sessions to preserve work output.']),
      ],
    };
  } else if (inputs.sex === 'F') {
    nutritionGuidance = {
      energyTarget: `REDs Guard: ~45 kcal/kg FFM/day (~${Math.round(ffm * 45)} kcal EA above exercise expenditure)`,
      proteinTarget: `${Math.round(ffm * 2.0)}–${Math.round(ffm * 2.2)} g/day (~2.0–2.2 g/kg FFM)`,
      notes: [
        'Do NOT run low-carbohydrate blocks; prioritize iron, calcium, and vitamin D alongside fueling before morning sessions.',
      ],
    };
  } else {
    nutritionGuidance = {
      energyTarget: `Performance Maintenance (~40–45 kcal/kg FFM/d; ~${Math.round(ffm * 42)} kcal EA)`,
      proteinTarget: `${Math.round(ffm * 1.9)}–${Math.round(ffm * 2.2)} g/day (~2.0 g/kg FFM)`,
      notes: [
        'Match carbohydrate intake to session intensity (higher on track/swim/ruck days, moderate on light recovery days).',
      ],
    };
  }

  return {
    track,
    biometrics,
    heartRate,
    runSplits,
    swimSplits,
    eventGaps,
    failedMinCount,
    belowCompCount,
    tier,
    tierLabel,
    phase,
    phaseWeeksLabel,
    phaseRationale,
    ruckingGatedOff,
    ruckingRuleSummary,
    mskiRiskTier,
    mskiScore,
    mskiFactors,
    pullUpTrack,
    modifiers,
    effectiveWeeklyDays,
    maxWeeklyRunDays,
    noConsecutiveRunDays,
    scheduleCapNote,
    nutritionGuidance,
  };
}
