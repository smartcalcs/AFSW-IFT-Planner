import { formatSecondsToMMSS, parseTimeToSeconds } from './rulesEngine';
import type {
  AssessmentResult,
  CandidateInputs,
  DayFullProtocol,
  DayPlan,
  ImpactLevel,
  ImpactYears,
  MesocyclePlan,
  ProtocolSetDetail,
  WeekPlan,
  WorkoutBlock,
} from '../types/afsw';

type RawDayPlan = Omit<DayPlan, 'fullProtocol'>;

export const EFFORT_EASY = 'Easy Pace (can hold a conversation)';
export const EFFORT_STEADY = 'Steady Pace (tough but controlled)';
export const EFFORT_HARD = 'Hard / Test Pace';
export const EFFORT_OFF = 'Off Day';

export const STOP_ON_PAIN_CUE =
  'Stop-on-Pain Screen: Terminate running or leg loading immediately if sharp localized pain reaches >=3/10, you limp or alter stride symmetry, or soreness persists >24 hours.';

export const INJURY_PROTECTIVE_RAMP_NOTICE =
  '16-Week Protective Ramp Active (Prior 12-Month Injury): Minimum 16-week gradual progression enforced, non-consecutive run/impact days active, bilateral leg finishers swapped to unilateral symmetry work (split squats & single-leg RDLs), and Stop-on-Pain screening applies to every run and leg day.';

export type PullUpLevel = 'foundation_low' | 'foundation' | 'competitive' | 'advanced';
export type CalisthenicsLevel = 'foundation' | 'advanced';
export type RunningLevel = 'foundation' | 'competitive' | 'advanced';
export type SwimmingLevel = 'none' | 'no_pool' | 'foundation' | 'advanced';
export type BottleneckEventId = 'pullups' | 'pushups' | 'situps' | 'run' | 'swim' | 'uw';

export interface DomainProfile {
  pullUpLevel: PullUpLevel;
  calisthenicsLevel: CalisthenicsLevel;
  runLevel: RunningLevel;
  swimLevel: SwimmingLevel;
  bottleneck: BottleneckEventId;
}

interface ImpactHistoryProfile {
  shortLabel: string;
  baseScale: number;
  weekRamp: [number, number, number];
  enforceRunWalk: boolean;
  progressionCue: string | null;
}

function getImpactHistoryProfile(impactYears: ImpactYears): ImpactHistoryProfile {
  switch (impactYears) {
    case '<0.5':
      return {
        shortLabel: 'Conservative Bone-Adaptation Ramp (<0.5 yr)',
        baseScale: 0.85,
        weekRamp: [1.0, 1.0, 1.03],
        enforceRunWalk: true,
        progressionCue:
          'Impact History (<0.5 yr): Favor soft surfaces (track/grass) and take scheduled walk breaks so shins and tendons adapt smoothly.',
      };
    case '0.5-1':
      return {
        shortLabel: 'Gradual Durability Ramp (0.5–1 yr)',
        baseScale: 0.94,
        weekRamp: [1.0, 1.02, 1.05],
        enforceRunWalk: false,
        progressionCue:
          'Impact History (0.5–1 yr): Hold a conservative mileage ramp (<=5% over 3 weeks) and insert a 45s walk reset mid-run if calves or shins tighten.',
      };
    case '1-2':
      return {
        shortLabel: 'Standard Progressive Ramp (1–2 yr)',
        baseScale: 1.0,
        weekRamp: [1.0, 1.04, 1.08],
        enforceRunWalk: false,
        progressionCue: null,
      };
    case '2-3':
      return {
        shortLabel: 'Experienced Impact Progression (2–3 yr)',
        baseScale: 1.04,
        weekRamp: [1.0, 1.05, 1.09],
        enforceRunWalk: false,
        progressionCue: null,
      };
    case '3+':
      return {
        shortLabel: 'High-Durability Progression (3+ yr)',
        baseScale: 1.08,
        weekRamp: [1.0, 1.05, 1.1],
        enforceRunWalk: false,
        progressionCue:
          'Experienced Base (3+ yr): Finish the final 0.5 mi of your long run at smooth steady pace if legs feel fresh.',
      };
  }
}

function getImpactLevelMultiplier(impactLevel: ImpactLevel): {
  volumeMult: number;
  label: string;
  tempoBaseMin: number;
  sereFriRunMin: number;
  sereFriRunMiles: number;
  base400Reps: number;
  base800Reps: number;
} {
  switch (impactLevel) {
    case 'Low':
      return {
        volumeMult: 0.78,
        label: 'Low Impact Volume',
        tempoBaseMin: 16,
        sereFriRunMin: 20,
        sereFriRunMiles: 2.0,
        base400Reps: 4,
        base800Reps: 2,
      };
    case 'Moderate':
      return {
        volumeMult: 1.0,
        label: 'Moderate Impact Volume',
        tempoBaseMin: 20,
        sereFriRunMin: 25,
        sereFriRunMiles: 2.5,
        base400Reps: 6,
        base800Reps: 3,
      };
    case 'High':
      return {
        volumeMult: 1.2,
        label: 'High Impact Volume',
        tempoBaseMin: 24,
        sereFriRunMin: 30,
        sereFriRunMiles: 3.0,
        base400Reps: 7,
        base800Reps: 4,
      };
  }
}

export function buildImpactRampSummary(
  impactLevel: ImpactLevel,
  impactYears: ImpactYears,
): string {
  const lvl = getImpactLevelMultiplier(impactLevel);
  const hist = getImpactHistoryProfile(impactYears);
  return `${lvl.label} · ${hist.shortLabel}`;
}

function isRunOrLegDay(day: RawDayPlan): boolean {
  if (day.category === 'REST') return false;
  if (day.isRunImpactDay || day.runMiles > 0) return true;
  if (day.category === 'RUCK_DURABILITY' || day.category === 'MOCK_IFT') return true;
  const text = day.coachBullets.join(' ');
  return /split squat|single-leg|rdl|squat|lunge|leg press|sled|step-down|leg\/core|lower-body/i.test(
    text,
  );
}

function round1(n: number): number {
  return Number(n.toFixed(1));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function scaleWeeklyMiles(
  baseW1: number,
  impactMult: number,
  historyBaseScale: number,
  weekRampFactor: number,
  weekNumber: 1 | 2 | 3,
): number {
  const w1 = Math.max(1.0, round1(baseW1 * impactMult * historyBaseScale));
  if (weekNumber === 1) return w1;
  const maxCapped = Math.floor((w1 * 1.1 + 1e-9) * 10) / 10;
  return Math.min(maxCapped, Math.max(w1, round1(w1 * weekRampFactor)));
}

export const WEEK4_TAPER_SUMMARY =
  'Taper & Mock IFT Week — Cut volume in half on Mon–Tue, take Wed–Thu completely off (48-hour IFT taper), and run a full-sequence timed Mock IFT on Friday.';

export function evaluateDomainProfile(
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): DomainProfile {
  const { track, eventGaps } = assessment;

  // 1. Pull-Ups domain (independent of run/swim)
  let pullUpLevel: PullUpLevel;
  if (inputs.pullups < 4) {
    pullUpLevel = 'foundation_low';
  } else if (inputs.pullups < track.pullupsMin) {
    pullUpLevel = 'foundation';
  } else if (inputs.pullups < 11) {
    pullUpLevel = 'competitive';
  } else {
    pullUpLevel = 'advanced';
  }

  // 2. Push-Ups & Sit-Ups domain
  const calisthenicsLevel: CalisthenicsLevel =
    inputs.pushups < track.pushupsMin || inputs.situps < track.situpsMin
      ? 'foundation'
      : 'advanced';

  // 3. Running domain (independent of calisthenics/swim)
  const parsedRun = parseTimeToSeconds(inputs.runTime) ?? track.runMinSec;
  const isOfficerDft = inputs.mode === 'DFT' && track.runDistanceMiles === 3.0;
  const comparableRunSec = isOfficerDft ? Math.round(parsedRun * 2.1) : parsedRun;

  let runLevel: RunningLevel;
  if (comparableRunSec > track.runMinSec) {
    runLevel = 'foundation';
  } else if (comparableRunSec > track.runCompSec) {
    runLevel = 'competitive';
  } else {
    runLevel = 'advanced';
  }

  // 4. Swimming domain (independent of calisthenics/run)
  let swimLevel: SwimmingLevel;
  if (!track.hasWaterEvents) {
    swimLevel = 'none';
  } else if (inputs.poolDays === 0) {
    swimLevel = 'no_pool';
  } else if (inputs.mode === 'DFT') {
    swimLevel = 'foundation';
  } else {
    const parsedSwim = parseTimeToSeconds(inputs.swimTime);
    const swimPassing =
      parsedSwim !== null && track.swimMinSec !== null && parsedSwim <= track.swimMinSec;
    const uwPassing = inputs.uwStatus === 'Pass';
    swimLevel = swimPassing && uwPassing ? 'advanced' : 'foundation';
  }

  // 5. Single biggest failing or lowest-margin bottleneck event
  const relevantGaps = eventGaps.filter((g) => {
    if (!track.hasWaterEvents && g.isWaterEvent) return false;
    if (inputs.mode === 'DFT' && g.isWaterEvent) return false;
    return true;
  });

  const tieOrder: Record<BottleneckEventId, number> = {
    pullups: 0,
    run: 1,
    swim: 2,
    uw: 3,
    pushups: 4,
    situps: 5,
  };

  const failingOrUntested = relevantGaps
    .filter((g) => g.status === 'BELOW_MIN' || g.status === 'NOT_TESTED')
    .sort((a, b) => {
      if (a.progressToCompPct !== b.progressToCompPct) {
        return a.progressToCompPct - b.progressToCompPct;
      }
      return tieOrder[a.id] - tieOrder[b.id];
    });

  let bottleneck: BottleneckEventId;
  if (failingOrUntested.length > 0) {
    bottleneck = failingOrUntested[0].id;
  } else {
    const lowestMargin = [...relevantGaps].sort((a, b) => {
      if (a.progressToCompPct !== b.progressToCompPct) {
        return a.progressToCompPct - b.progressToCompPct;
      }
      return tieOrder[a.id] - tieOrder[b.id];
    });
    bottleneck = lowestMargin[0]?.id ?? 'pullups';
  }

  return {
    pullUpLevel,
    calisthenicsLevel,
    runLevel,
    swimLevel,
    bottleneck,
  };
}

function buildWeakPointFinisherBullet(
  bottleneck: BottleneckEventId,
  inputs: CandidateInputs,
  domain: DomainProfile,
  lowImpactProtected: boolean,
  isPoolDay: boolean,
): string {
  const eq = inputs.equipment;
  switch (bottleneck) {
    case 'pullups':
      if (inputs.pullups < 4) {
        if (eq === 'Bodyweight') {
          return 'Weak-Point Finisher (10 min – Pull-Ups): Every 90s for 6 rounds — 2 slow 5-second bar/ring negatives + 8 slow inverted or towel rows';
        }
        if (eq === 'Bar+DBs') {
          return 'Weak-Point Finisher (10 min – Pull-Ups): Every 90s for 6 rounds — 2 slow 5-second dead-hang negatives + 8 heavy one-arm dumbbell rows/side';
        }
        return 'Weak-Point Finisher (10 min – Pull-Ups): Every 90s for 6 rounds — 2 assisted pull-up machine or 5-second negatives + 10 wide-grip lat pulldowns';
      }
      {
        const emomReps = clamp(Math.round(inputs.pullups * 0.35), 2, 4);
        if (eq === 'Bodyweight') {
          return `Weak-Point Finisher (10 min – Pull-Ups): 10-min EMOM — ${emomReps} crisp dead-hang bar/ring pull-ups at the top of every minute (switch to slow negatives or towel rows if form slips)`;
        }
        if (eq === 'Bar+DBs') {
          return `Weak-Point Finisher (10 min – Pull-Ups): 10-min EMOM — ${emomReps} crisp dead-hang pull-ups at the top of every minute + 30s heavy DB farmer hold on the final round`;
        }
        return `Weak-Point Finisher (10 min – Pull-Ups): 10-min EMOM — ${emomReps} crisp dead-hang pull-ups at the top of every minute (switch to straight-arm cable pulldowns if form slips)`;
      }

    case 'pushups': {
      const reps = clamp(Math.round(inputs.pushups * 0.3), 10, 18);
      return `Weak-Point Finisher (10 min – Push-Ups): 5 rounds (2-min clock) — ${reps} strict chest-to-90° push-ups + 20s rigid high-plank hold, rest remainder of each 2 minutes`;
    }

    case 'situps':
      return 'Weak-Point Finisher (10 min – Sit-Ups): 5 rounds — 45s crisp IFT-standard sit-ups at steady test cadence + 30s hollow-body hold + 45s rest';

    case 'run':
      if (lowImpactProtected) {
        if (eq === 'Bodyweight') {
          return 'Weak-Point Finisher (10 min – Run Engine): 5 × (1 min brisk high-cadence step-ups or marching + 1 min easy walk) + 2 min calf and ankle mobility';
        }
        if (eq === 'Bar+DBs') {
          return 'Weak-Point Finisher (10 min – Run Engine): 5 × (1 min brisk bike/step-ups or light DB marches + 1 min easy recovery) + 2 min calf and ankle mobility';
        }
        return 'Weak-Point Finisher (10 min – Run Engine): 5 × (1 min brisk Assault bike, SkiErg, or rower surge + 1 min easy spin) + 2 min calf and ankle mobility';
      }
      return 'Weak-Point Finisher (10 min – Run Speed): 6 × 100m crisp form strides (tall posture, fast cadence, walk-back recovery) + 2 min ankle/calf mobility';

    case 'swim':
    case 'uw':
      if (domain.swimLevel === 'no_pool') {
        if (eq === 'Bodyweight') {
          return 'Weak-Point Finisher (10 min – Swim Prep): 4 rounds — 30s overhead streamline wall hold, 15 towel pull-downs, and 25 flutter kicks';
        }
        if (eq === 'Bar+DBs') {
          return 'Weak-Point Finisher (10 min – Swim Prep): 4 rounds — 30s overhead streamline wall hold, 12 light DB pullovers, and 25 flutter kicks';
        }
        return 'Weak-Point Finisher (10 min – Swim Prep): 4 rounds — 30s overhead streamline wall hold, 15 straight-arm cable pulldowns, and 25 flutter kicks';
      }
      if (isPoolDay) {
        return 'Weak-Point Finisher (10 min – Swim & Water): 4 × 50m streamlined kick & glide drills (smooth 2-beat CSS kick) + 4 × 25m relaxed rhythmic exhales (lifeguard/buddy required)';
      }
      return 'Weak-Point Finisher (10 min – Swim Core & Mobility): 3 rounds — 30s tight streamline wall hold, 20 prone swimmer raises, and 25 four-count flutter kicks';
  }
}

function buildTopPriority(
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): { title: string; message: string } {
  const { track, eventGaps } = assessment;

  // 1. Water track with 0 pool days
  if (track.hasWaterEvents && inputs.poolDays === 0) {
    return {
      title: 'Get Consistent Access to a 25m Lap Pool (2x/Week)',
      message:
        'Get consistent access to a 25m lap pool at least twice a week (YMCA, city lap pool, university rec center, or base aquatic center). Because your track requires water events, logging smooth 50m laps and relaxed breathing drills right now is your fastest path to passing the IFT.',
    };
  }

  // 2. Water track with failing or untested swim / underwater
  const swimGap = eventGaps.find((g) => g.id === 'swim');
  const uwGap = eventGaps.find((g) => g.id === 'uw');
  if (
    track.hasWaterEvents &&
    ((swimGap && (swimGap.status === 'BELOW_MIN' || swimGap.status === 'NOT_TESTED')) ||
      (uwGap && (uwGap.status === 'BELOW_MIN' || uwGap.status === 'NOT_TESTED')))
  ) {
    const swimDist = track.swimDistanceMeters ?? 500;
    const minSwim = track.swimMinSec ? formatSecondsToMMSS(track.swimMinSec) : '12:30';
    return {
      title: 'Dial In Your Swim & Water Confidence Twice a Week',
      message: `Get in the pool at least twice a week with a lifeguard or swim buddy until your ${swimDist}m swim is comfortably under ${minSwim} and your 2×25m underwaters feel calm and smooth. Focus on long glides, relaxed exhales, and never practice breath-holds alone.`,
    };
  }

  // 3. Pull-ups below minimum
  if (inputs.pullups < track.pullupsMin) {
    const lowRepsNote =
      inputs.pullups < 4
        ? 'Since you are under 4 strict reps right now, use slow 5-second negatives and band-assisted reps to build dead-hang strength safely.'
        : `Stick to crisp dead-hang reps (chin clearly over bar, full arm lockout at the bottom) so you climb from ${inputs.pullups} past the ${track.pullupsMin}-rep cutoff.`;
    return {
      title: 'Build Strict Dead-Hang Pull-Up Strength 3x/Week',
      message: `Build strict dead-hang pull-up strength 3x/week—you are currently at ${inputs.pullups} reps and need ${track.pullupsMin} to pass (target ${track.pullupsComp} to be competitive). ${lowRepsNote}`,
    };
  }

  // 4. Run > 45s over track minimum cutoff (or Officer 3-mi untested in DFT)
  const parsedRun = parseTimeToSeconds(inputs.runTime) ?? track.runMinSec;
  const isOfficerDft = inputs.mode === 'DFT' && track.runDistanceMiles === 3.0;
  const comparableRunSec = isOfficerDft ? Math.round(parsedRun * 2.1) : parsedRun;
  const runOverSec = comparableRunSec - track.runMinSec;

  if (runOverSec > 45 || (isOfficerDft && runOverSec > 0)) {
    return {
      title: 'Build Your Aerobic Running Base Without Getting Shin Splints',
      message: `Build your aerobic running base without getting shin splints—your current run is ${formatSecondsToMMSS(Math.max(1, runOverSec))} over the ${formatSecondsToMMSS(track.runMinSec)} cutoff for ${track.runDistanceMiles} miles. Keep your easy runs truly conversational, hit your target lap pace once a week, and respect recovery days so your shins and tendons adapt smoothly.`,
    };
  }

  if (runOverSec > 0) {
    return {
      title: `Shave ${formatSecondsToMMSS(runOverSec)} Off Your ${track.runDistanceMiles}-Mile Run`,
      message: `You are close to the ${formatSecondsToMMSS(track.runMinSec)} run cutoff—just ${formatSecondsToMMSS(runOverSec)} away. Hit your weekly track intervals right at goal lap pace, stay relaxed on your easy days, and your run time will drop steadily over the next 4 weeks.`,
    };
  }

  // 5. Push-ups or sit-ups below minimum
  const failingCalEvents: string[] = [];
  if (inputs.pushups < track.pushupsMin) {
    failingCalEvents.push(`push-ups (${inputs.pushups}/${track.pushupsMin})`);
  }
  if (inputs.situps < track.situpsMin) {
    failingCalEvents.push(`sit-ups (${inputs.situps}/${track.situpsMin})`);
  }
  if (failingCalEvents.length > 0) {
    return {
      title: 'Build Strict Calisthenics Stamina & Pacing',
      message: `Your biggest gap right now is clearing the entry cutoff on ${failingCalEvents.join(' and ')}. Use short 10-minute EMOM sets and timed 1-minute pace rounds to stack clean, full-range reps without burning out early.`,
    };
  }

  // 6. High BMI adiposity protective focus when passing events
  if (assessment.biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    return {
      title: 'Protect Your Joints While Building Work Capacity',
      message:
        'Keep your impact mileage capped to non-consecutive days and use easy biking, elliptical, or swimming to build your engine without overloading your shins and knees. Steady consistency beats forcing extra running miles right now.',
    };
  }

  // 7. Tier 2 — Passing minimums, chasing competitive margin
  if (assessment.tier === 2) {
    const nonComp = eventGaps
      .filter((g) => g.status !== 'COMPETITIVE')
      .sort((a, b) => a.progressToCompPct - b.progressToCompPct);
    const focusEvent = nonComp[0];
    if (focusEvent) {
      return {
        title: `Push ${focusEvent.name} Toward the Competitive Target`,
        message: `You are already clearing the IFT minimums—now build a real safety margin before shipping. Put your sharpest focus on bringing ${focusEvent.name} from ${focusEvent.currentDisplay} to the competitive target of ${focusEvent.compDisplay} while keeping easy mileage steady.`,
      };
    }
    return {
      title: 'Build Consistent Durability Across All Events',
      message:
        'You are passing every minimum standard. Focus this 4-week block on smooth weekly consistency, crisp pull-up and push-up cadence, and gradual time on your feet so your body handles pipeline volume without setbacks.',
    };
  }

  // 8. Tier 3 — Competitive across the board, Pre-Ship Pipeline Durability
  return {
    title: 'Build Durable Pipeline Stamina (Run, Fin Swim & Ruck)',
    message: track.hasWaterEvents
      ? 'You are already hitting competitive IFT targets across the board. Use this 4-week block to maintain sharp calisthenics, build continuous fin-swim endurance, and log brisk-walk rucking miles (never running with a ruck) so you arrive at SWCC durable and ready.'
      : 'You are already hitting competitive IFT targets across the board. Use this 4-week block to maintain sharp calisthenics, build aerobic running depth, and log brisk-walk rucking miles (never running with a ruck) so you arrive durable and ready.',
  };
}

function bulletsToBlocks(
  title: string,
  bullets: string[],
  bodyweightBullets?: string[],
): WorkoutBlock[] {
  const parse = (b: string) => {
    const colonIdx = b.indexOf(':');
    if (colonIdx > 0 && colonIdx < 36) {
      return {
        name: b.slice(0, colonIdx).trim(),
        prescription: b.slice(colonIdx + 1).trim(),
      };
    }
    return { name: b, prescription: '' };
  };

  return [
    {
      title,
      exercises: bullets.map(parse),
      bodyweightFallback: bodyweightBullets ? bodyweightBullets.map(parse) : undefined,
    },
  ];
}

function makeRestDay(
  weekNumber: 1 | 2 | 3 | 4,
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  dayLabel: string,
  customTitle?: string,
  customBullets?: string[],
): RawDayPlan {
  const bullets = customBullets ?? [
    'Off day — no hard workouts today.',
    'Spend 10 minutes stretching tight areas (calves, hips, shoulders), hydrate steadily, and eat full whole-food meals.',
    'Aim for 7–9 hours of sleep so your body absorbs your training and comes back stronger.',
  ];
  return {
    id: `w${weekNumber}-d${dayNumber}`,
    weekNumber,
    dayNumber,
    dayLabel,
    title: customTitle ?? `${dayLabel} – Full Rest`,
    category: 'REST',
    isHardDay: false,
    isRunImpactDay: false,
    hasStrengthBlock: false,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: true,
    rpeTarget: EFFORT_OFF,
    hrZoneTarget: EFFORT_OFF,
    estDurationMin: 15,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: [],
    blocks: bulletsToBlocks('Recovery', bullets),
    coachBullets: bullets,
    cooldown: [],
    safetyReminders: [],
  };
}

function buildModularWeek(
  weekNumber: 1 | 2 | 3,
  inputs: CandidateInputs,
  assessment: AssessmentResult,
  domain: DomainProfile,
): WeekPlan {
  const { track, biometrics, runSplits, tier } = assessment;
  const hasWater = track.hasWaterEvents;
  const noPool = domain.swimLevel === 'no_pool';
  const lowImpactProtected =
    inputs.age >= 35 ||
    biometrics.impactCapActive ||
    inputs.priorInjury12m ||
    assessment.noConsecutiveRunDays;
  const isWeightedReady =
    domain.pullUpLevel === 'advanced' && inputs.equipment !== 'Bodyweight';
  const activeDays = assessment.effectiveWeeklyDays;

  // --- Personalized Pace Strings ---
  const targetIftLapSec = track.runMinSec / (track.runDistanceMiles * 4.02336);
  const targetLapStr = formatSecondsToMMSS(targetIftLapSec);
  const pace800Min = formatSecondsToMMSS(runSplits.interval800MinSec);
  const pace800Max = formatSecondsToMMSS(runSplits.interval800MaxSec);
  const tempoPaceMin = formatSecondsToMMSS(
    runSplits.mileSec + (domain.runLevel === 'foundation' ? 25 : 20),
  );
  const tempoPaceMax = formatSecondsToMMSS(
    runSplits.mileSec + (domain.runLevel === 'foundation' ? 40 : 35),
  );
  const easyPaceMin = formatSecondsToMMSS(runSplits.z2EasyMinSecPerMi);
  const easyPaceMax = formatSecondsToMMSS(runSplits.z2EasyMaxSecPerMi);

  // --- Modular Pull-Up Prescriptions (differentiated by Equipment Access) ---
  const eq = inputs.equipment;
  const negReps = weekNumber === 3 ? 4 : 3;
  const strictSetReps = clamp(
    Math.round(inputs.pullups * (domain.pullUpLevel === 'foundation' ? 0.45 : 0.5)) +
      (weekNumber === 3 ? 1 : 0),
    3,
    9,
  );
  const weightedReps = weekNumber === 1 ? 4 : 5;

  const pullSessionA =
    eq === 'Bodyweight'
      ? domain.pullUpLevel === 'foundation_low'
        ? `Pull-Ups: 5 × ${negReps} slow 5s bar/ring dead-hang negatives + 3 × 8–10 inverted or towel rows (90s rest)`
        : domain.pullUpLevel === 'foundation'
          ? `Pull-Ups: 5 × ${clamp(strictSetReps, 3, 5)} strict dead-hang bar/ring reps + 3 × 10 inverted or towel rows (90s rest)`
          : `Pull-Ups: 5 × ${strictSetReps} strict dead-hang bar/ring reps + 2 slow 5s negatives on final set + 3 × 12 inverted or towel rows (2 min rest)`
      : eq === 'Bar+DBs'
        ? domain.pullUpLevel === 'foundation_low'
          ? `Pull-Ups & DB Pull: 5 × ${negReps} slow 5s negatives or band-assisted pull-ups + 3 × 10 one-arm dumbbell rows/side (90s rest)`
          : isWeightedReady
            ? `Pull-Ups & BB/DB Rows: 5 × ${weightedReps} weighted pull-ups (+10–25 lb dumbbell or belt, 2 min rest) + 3 × 8–10 bent-over barbell or DB rows`
            : domain.pullUpLevel === 'foundation'
              ? `Pull-Ups & DB Pull: 5 × ${clamp(strictSetReps, 3, 5)} strict dead-hang reps + 3 × 10 bent-over barbell or dumbbell rows (90s rest)`
              : `Pull-Ups & BB/DB Rows: 5 × ${strictSetReps} strict dead-hang reps + 3 × 10 bent-over barbell or dumbbell rows (2 min rest)`
        : domain.pullUpLevel === 'foundation_low'
          ? `Pull-Ups & Cable Pull: 5 × ${negReps} assisted pull-up machine or slow 5s negatives + 3 × 10–12 wide-grip lat pulldowns & chest-supported rows (90s rest)`
          : isWeightedReady
            ? `Pull-Ups & Cable/Rack Pull: 5 × ${weightedReps} weighted pull-ups (+10–25 lb dip belt, 2 min rest) + 3 × 8–10 chest-supported rows or heavy lat pulldowns`
            : domain.pullUpLevel === 'foundation'
              ? `Pull-Ups & Cable Pull: 5 × ${clamp(strictSetReps, 3, 5)} strict dead-hang reps + 3 × 10 lat pulldowns or seated cable rows (90s rest)`
              : `Pull-Ups & Cable Pull: 5 × ${strictSetReps} strict dead-hang reps + 3 × 10 chest-supported rows or wide-grip lat pulldowns (2 min rest)`;

  const pullSessionABodyweight =
    domain.pullUpLevel === 'foundation_low'
      ? 'Pull-Ups (No Gym): 5 × 4 slow 5s bar/ring negatives + 3 × 10 inverted or towel rows'
      : `Pull-Ups (No Gym): 5 × ${strictSetReps} strict dead-hang bar/ring reps with a slow 3-second lower + 3 × 10 inverted or towel rows (90s rest)`;

  const pyramidRungs = inputs.pullups >= 6 ? '1-2-3-4-3-2-1' : '1-2-3-2-1';
  const pullSessionB =
    domain.pullUpLevel === 'foundation_low'
      ? eq === 'Bodyweight'
        ? 'Pull-Ups: 5 × 4 slow 5s bar/ring negatives + 3 × 10 inverted or towel rows (90s rest)'
        : eq === 'Bar+DBs'
          ? 'Pull-Ups & DB Pull: 5 × 4 band-assisted strict pull-ups + 3 × 10 one-arm dumbbell rows/side (90s rest)'
          : 'Pull-Ups & Cable Pull: 5 × 4 assisted pull-up machine reps + 3 × 12 lat pulldowns & cable rows (90s rest)'
      : domain.pullUpLevel === 'foundation'
        ? eq === 'Bodyweight'
          ? `Pull-Up Pyramid: 2 full rounds of ${pyramidRungs} strict dead-hang bar/ring reps (45–60s rest between rungs, 2 min rest between rounds) + 3 × 10 inverted or towel rows`
          : eq === 'Bar+DBs'
            ? `Pull-Up Pyramid & DB Pull: 2 full rounds of ${pyramidRungs} strict dead-hang reps (45–60s rest between rungs, 2 min rest between rounds) + 3 × 10 dumbbell rows/side`
            : `Pull-Up Pyramid & Cable Pull: 2 full rounds of ${pyramidRungs} strict dead-hang reps (45–60s rest between rungs, 2 min rest between rounds) + 3 × 10 cable or chest-supported rows`
        : pullSessionA;

  const pullSessionBBodyweight =
    domain.pullUpLevel === 'foundation_low'
      ? 'Pull-Ups (No Gym): 5 × 6 slow doorway/table inverted or towel rows + 3 slow 5-second negatives'
      : domain.pullUpLevel === 'foundation'
        ? `Pull-Up Pyramid (No Gym): 2 full rounds of ${pyramidRungs} strict bar/ring reps or 5 × 10 slow inverted/towel rows`
        : pullSessionABodyweight;

  // --- Modular Push-Up & Sit-Up Prescriptions (core IFT test events intact across all equipment) ---
  const pushEmomReps =
    domain.calisthenicsLevel === 'foundation'
      ? clamp(Math.round(inputs.pushups * 0.18), 4, 10) + (weekNumber === 3 ? 1 : 0)
      : clamp(Math.round(inputs.pushups * 0.17) + (weekNumber === 3 ? 1 : 0), 8, 15);
  const pushStraightReps = clamp(
    Math.round(inputs.pushups * 0.32) + (weekNumber - 1),
    10,
    22,
  );
  const situpSetReps = clamp(Math.round(inputs.situps * 0.5), 20, 32);
  const situpPaceTarget = clamp(Math.round(track.situpsComp / 2), 30, 45);

  const pushSessionA = `Push-Ups: 10-min EMOM — ${pushEmomReps} strict reps at the top of every minute`;
  const pushSessionB =
    domain.calisthenicsLevel === 'foundation'
      ? `Push-Ups: 4 × ${pushStraightReps} strict reps (60s rest between sets)`
      : `Push-Ups: 10-min EMOM — ${pushEmomReps} strict reps at the top of every minute`;

  const situpSessionA =
    domain.calisthenicsLevel === 'foundation'
      ? `Sit-Ups: 3 × ${situpSetReps} strict reps (60s rest)`
      : `Sit-Ups: 3 × 1-minute pace sets (target ~${situpPaceTarget} clean reps/min, 60s rest)`;
  const situpSessionB =
    domain.calisthenicsLevel === 'foundation'
      ? 'Sit-Ups: 2 × 1-minute max strict reps (2 min rest between sets)'
      : 'Sit-Ups: 2 × 2-minute max strict reps (3 min rest between sets)';

  // --- Modular Lower-Body & Core Conditioning Blocks (Equipment Access + Prior-Injury Unilateral Symmetry Swap) ---
  const lowerCoreBlock =
    eq === 'Bodyweight'
      ? inputs.priorInjury12m
        ? 'Unilateral Symmetry & Core Block (3 rounds, 60s rest): 10/leg slow rear-foot-elevated split squats, 10/leg bodyweight single-leg RDLs, 8/leg slow eccentric step-downs, 1-min plank, and 25 four-count flutter kicks'
        : 'Lower-Body & Core Block (3 rounds, 60s rest): 20 air squats, 15 lunges/leg, 1-min plank, 25 four-count flutter kicks, and 15 burpees'
      : eq === 'Bar+DBs'
        ? inputs.priorInjury12m
          ? 'Bar/DB Unilateral Symmetry & Core Block (3 rounds, 60s rest): 10/leg DB Bulgarian split squats, 10/leg single-leg DB RDLs, 1-min plank, and 2 × 40m heavy DB farmer carries'
          : 'Bar/DB Lower-Body & Core Block (3 rounds, 60s rest): 12 goblet squats or barbell/DB RDLs, 10/leg DB lunges, 1-min plank, 25 four-count flutter kicks, and 40m heavy DB farmer carries'
        : inputs.priorInjury12m
          ? 'Full Gym Unilateral Symmetry & Core Block (3 rounds, 60s rest): 10/leg single-leg leg press or DB split squats, 10/leg single-leg cable/DB RDLs, 1-min plank, and 25m light sled push (or 15 min easy Assault bike/rower)'
          : 'Full Gym Lower-Body & Core Block (3 rounds, 60s rest): 12 leg press or rack barbell RDLs, 25m heavy sled push/loaded carry, 1-min plank, 25 four-count flutter kicks, and 15 burpees (or 15 min easy row/ski erg)';

  const lowerCoreBodyweight = inputs.priorInjury12m
    ? 'Unilateral Symmetry & Core Block (3 rounds, 60s rest): 10/leg slow rear-foot-elevated split squats, 10/leg bodyweight single-leg RDLs, 8/leg slow eccentric step-downs, 1-min plank, and 25 four-count flutter kicks'
    : 'Lower-Body & Core Block (3 rounds, 60s rest): 20 air squats, 15 lunges/leg, 1-min plank, 25 four-count flutter kicks, and 15 burpees';

  const thuCoreLegFinisher = inputs.priorInjury12m
    ? eq === 'Bodyweight'
      ? 'Unilateral Leg Symmetry & Core Finisher (3 rounds, 60s rest): 10/leg slow split squats, 10/leg single-leg RDLs, 1-min plank, and 20 four-count flutter kicks'
      : eq === 'Bar+DBs'
        ? 'Unilateral Leg Symmetry & Core Finisher (3 rounds, 60s rest): 10/leg DB split squats, 10/leg single-leg DB RDLs, 1-min plank, and 20 four-count flutter kicks'
        : 'Unilateral Leg Symmetry & Core Finisher (3 rounds, 60s rest): 10/leg single-leg leg press or split squats, 10/leg single-leg cable/DB RDLs, 1-min plank, and 20 four-count flutter kicks'
    : 'Core & Leg Finisher (3 rounds, 60s rest): 1-min plank, 20 four-count flutter kicks, and 15 lunges per leg';

  const thuCoreLegFinisherBodyweight = inputs.priorInjury12m
    ? 'Unilateral Leg Symmetry & Core Finisher (3 rounds, 60s rest): 10/leg slow split squats, 10/leg single-leg RDLs, 1-min plank, and 20 four-count flutter kicks'
    : 'Core & Leg Finisher (3 rounds, 60s rest): 1-min plank, 20 four-count flutter kicks, and 15 lunges per leg';

  // --- Modular Running Prescriptions (Scaled by Current Weekly Impact Level + Running/Impact History) ---
  const impactLevelCfg = getImpactLevelMultiplier(inputs.impactLevel);
  const impactHist = getImpactHistoryProfile(inputs.impactYears);
  const weekIdx = weekNumber - 1;
  const weekRampFactor = impactHist.weekRamp[weekIdx];
  const runWalkRequired = lowImpactProtected || impactHist.enforceRunWalk;

  // Saturday Long Easy Run vs Tier 3 / Advanced Ruck
  const lowBmiRuckCap =
    biometrics.categoryCode === 'UNDERWEIGHT' || biometrics.categoryCode === 'LOW_BMI';
  const ruckLoadStr = lowBmiRuckCap ? '15–20 lb' : tier === 3 ? '25–35 lb' : '20–30 lb';
  const doRuckThisWeek =
    !assessment.ruckingGatedOff &&
    tier === 3 &&
    (weekNumber === 1 || weekNumber === 3);

  const speedIsFoundation = domain.runLevel === 'foundation';

  // Compute Tempo & Long Run mileage scaled by Impact Level + Impact History ramp
  const tempoBaseW1 = speedIsFoundation
    ? lowImpactProtected
      ? 1.7
      : 2.0
    : biometrics.impactCapActive
      ? 2.0
      : 2.8;

  const tempoRunMiles = scaleWeeklyMiles(
    tempoBaseW1,
    impactLevelCfg.volumeMult,
    impactHist.baseScale,
    weekRampFactor,
    weekNumber,
  );

  const longBaseW1 = speedIsFoundation
    ? lowImpactProtected
      ? 1.7
      : 3.0
    : biometrics.impactCapActive
      ? 2.0
      : 4.0;

  const longRunMiles = doRuckThisWeek
    ? 0
    : scaleWeeklyMiles(
        longBaseW1,
        impactLevelCfg.volumeMult,
        impactHist.baseScale,
        weekRampFactor,
        weekNumber,
      );

  // Compute Interval counts scaled by Impact Level and ramp conservatism from Impact History
  const interval400Add =
    inputs.impactYears === '<0.5'
      ? 0
      : inputs.impactYears === '0.5-1'
        ? weekNumber === 3 && !runWalkRequired
          ? 1
          : 0
        : inputs.impactYears === '1-2'
          ? weekNumber === 3
            ? 1
            : 0
          : weekNumber >= 2
            ? 1
            : 0;

  const raw400Count = impactLevelCfg.base400Reps + interval400Add;
  const w1LongAnchor = Math.max(
    scaleWeeklyMiles(tempoBaseW1, impactLevelCfg.volumeMult, impactHist.baseScale, 1.0, 1),
    doRuckThisWeek
      ? 0
      : scaleWeeklyMiles(longBaseW1, impactLevelCfg.volumeMult, impactHist.baseScale, 1.0, 1),
  );
  const maxSafe400Count = Math.max(
    impactLevelCfg.base400Reps,
    Math.floor((w1LongAnchor * 1.1) / 0.25),
  );
  const speed400Count = Math.min(raw400Count, maxSafe400Count);

  const interval800Add =
    inputs.impactYears === '<0.5'
      ? 0
      : inputs.impactYears === '0.5-1'
        ? weekNumber === 3 && !runWalkRequired
          ? 1
          : 0
        : weekNumber >= 2
          ? 1
          : 0;

  const raw800Count = impactLevelCfg.base800Reps + interval800Add;
  const maxSafe800Count = Math.max(
    impactLevelCfg.base800Reps,
    Math.floor((w1LongAnchor * 1.1 - 0.5) / 0.5),
  );
  const speed800Count = Math.min(raw800Count, maxSafe800Count);

  const speedRunMiles = speedIsFoundation
    ? round1(speed400Count * 0.25)
    : round1(speed800Count * 0.5 + 0.5);

  const speedRunBullet = speedIsFoundation
    ? biometrics.impactCapActive || impactHist.enforceRunWalk
      ? `Track Run-Walk Intervals: ${speed400Count} × 400m brisk run-walk near ${targetLapStr}/lap effort, 90s walk rest (smooth, low-impact stride)`
      : `Track Intervals: ${speed400Count} × 400m at target IFT lap pace (~${targetLapStr}/lap), 90s easy walk/jog rest`
    : impactHist.enforceRunWalk
      ? `Track Intervals (Bone-Adaptation Scale): ${speed800Count} × 800m at goal pace (${pace800Min}–${pace800Max} per 800m), 2:30 walk rest + 8-min easy jog/walk cooldown`
      : `Track Intervals: ${speed800Count} × 800m at goal pace (${pace800Min}–${pace800Max} per 800m), 2 min easy walk/jog rest + 10-min easy cooldown jog`;

  const tempoRampMinAdd =
    inputs.impactYears === '<0.5'
      ? weekNumber === 3
        ? 1
        : 0
      : inputs.impactYears === '0.5-1'
        ? weekNumber === 1
          ? 0
          : weekNumber === 2
            ? 1
            : 2
        : weekNumber === 1
          ? 0
          : weekNumber === 2
            ? 2
            : 4;
  const tempoMin = Math.max(
    14,
    Math.round(impactLevelCfg.tempoBaseMin * impactHist.baseScale) + tempoRampMinAdd,
  );

  const tempoRunBullet = speedIsFoundation
    ? runWalkRequired
      ? `Tempo Run-Walk: ${tempoRunMiles} miles steady effort (${tempoPaceMin}–${tempoPaceMax}/mi during run segments; walk 60s every 4–5 min)`
      : `Tempo Run: ${tempoRunMiles}-mile steady tempo run at ${tempoPaceMin}–${tempoPaceMax}/mi (tough but controlled)`
    : runWalkRequired
      ? `Tempo Run-Walk: ${tempoRunMiles} miles steady effort (${tempoPaceMin}–${tempoPaceMax}/mi; brief 60s walk reset at halfway to protect joints)`
      : `Tempo Run: 5-min easy warm-up → ${tempoMin}-min continuous tempo run (~${tempoRunMiles} mi at ${tempoPaceMin}–${tempoPaceMax}/mi, tough but controlled) → 5-min easy cool-down`;

  const ruckMins = weekNumber === 1 ? 45 : 60;
  const runWalkMins =
    inputs.impactLevel === 'Low'
      ? weekNumber === 1
        ? '18'
        : '20'
      : inputs.impactLevel === 'High'
        ? weekNumber === 1
          ? '25'
          : '30'
        : weekNumber === 1
          ? '20'
          : '25';
  const lowImpactCrossMin = inputs.impactLevel === 'Low' ? '20' : '15–20';

  const longRunOrRuckBullets = doRuckThisWeek
    ? [
        `Brisk-Walk Ruck: ${ruckMins} min brisk walk with ${ruckLoadStr} pack (~15:00/mi pace) — keep weight high and tight to your back`,
        'Strict Ruck Rule: NEVER run or jog with a ruck; use short, quick walking steps to protect knees and shins',
        'Footwear & Recovery: Wear broken-in boots/socks, sip water every 15–20 min, and stretch calves afterward',
      ]
    : runWalkRequired
      ? [
          `Easy Run-Walk (Joint-Safe Scale): ${longRunMiles} mi (${runWalkMins} min run-walk: 2–3 min easy jog / 1 min brisk walk) + ${lowImpactCrossMin} min easy bike or elliptical`,
          impactHist.progressionCue ??
            'Pacing Rule: Keep effort easy enough to hold a conversation—never race your long endurance session',
          'Recovery: 10 min calf, quad, hip flexor, and hamstring stretching right after',
        ]
      : [
          inputs.impactLevel === 'Low'
            ? `Long Easy Run + Low-Impact Finish: ${longRunMiles}-mile easy conversational run (~${easyPaceMin}–${easyPaceMax}/mi) + 15 min easy bike or brisk walk`
            : `Long Easy Run: ${longRunMiles}-mile easy conversational run (~${easyPaceMin}–${easyPaceMax}/mi)`,
          impactHist.progressionCue ??
            'Pacing Rule: Hold a smooth pace where you can speak in full sentences—save your speed for track and tempo days',
          'Recovery: 10 min easy walking cool-down and lower-body stretching',
        ];

  // --- Modular Swimming Prescriptions (independent of calisthenics/run) ---
  const swim1FoundationReps = weekNumber === 1 ? 8 : weekNumber === 2 ? 9 : 10;
  const swim1FoundationTotal = 100 + swim1FoundationReps * 50 + 50; // 550m / 600m / 650m
  const swim2FoundationReps = weekNumber === 1 ? 12 : weekNumber === 2 ? 14 : 16;
  const swim2FoundationTotal = 100 + swim2FoundationReps * 25 + 100; // 500m / 550m / 600m
  const finMeters = weekNumber === 1 ? '1,000m' : weekNumber === 2 ? '1,250m' : '1,500m';
  const advMaintMeters = track.swimDistanceMeters === 1500 ? '800m' : '500m';

  const swimDay1Bullets: string[] =
    domain.swimLevel === 'foundation'
      ? [
          'Warm-Up: 100m easy freestyle or Combat Side Stroke (CSS) with relaxed breathing',
          `Main Swim (${swim1FoundationReps * 50}m): ${swim1FoundationReps} × 50m steady freestyle or CSS — take 45–60s rest between reps so form stays smooth`,
          `Water Confidence & Cool-Down (${swim1FoundationTotal}m total): 10 min rhythmic breathing bobs, streamlined push-offs, and easy treading + 50m easy cool-down`,
        ]
      : domain.swimLevel === 'advanced'
        ? [
            'Warm-Up: 150m easy freestyle or CSS swim',
            `Maintenance & Underwater Sharpness: ${advMaintMeters} smooth CSS/freestyle at steady pace + supervised 2 × 25m underwaters on 3-min cycles (lifeguard/buddy required)`,
            'Cool-Down: 100m easy swim + 5 min shoulder/lat mobility',
          ]
        : domain.swimLevel === 'no_pool'
          ? eq === 'Bodyweight'
            ? [
                `Easy Cardio (0 Pool Days): ${30 + (weekNumber - 1) * 5} min brisk incline walk or easy bike (can hold a conversation)`,
                'Swim-Prep Mobility: 10 min shoulder wall slides, overhead streamline holds, towel pull-downs, and ankle stretches',
                'Action Step: Call a local YMCA, city lap pool, or rec center this week to lock in 2 pool sessions/week',
              ]
            : eq === 'Bar+DBs'
              ? [
                  `Easy Cardio (0 Pool Days): ${30 + (weekNumber - 1) * 5} min easy stationary bike, brisk incline walk, or light DB step-ups (can hold a conversation)`,
                  'Swim-Prep Mobility & Pulls: 3 × 12 light DB pullovers + 10 min shoulder wall slides, overhead streamline holds, and ankle stretches',
                  'Action Step: Call a local YMCA, city lap pool, or rec center this week to lock in 2 pool sessions/week',
                ]
              : [
                  `Easy Cardio (0 Pool Days): ${30 + (weekNumber - 1) * 5} min easy rower, SkiErg, Assault bike, or stationary bike (can hold a conversation)`,
                  'Swim-Prep Cable & Mobility: 3 × 12 straight-arm cable pulldowns + 10 min shoulder wall slides, overhead streamline holds, and ankle stretches',
                  'Action Step: Call a local YMCA, city lap pool, or rec center this week to lock in 2 pool sessions/week',
                ]
          : [
              eq === 'Full Gym'
                ? `Easy Cardio: ${30 + (weekNumber - 1) * 5} min easy rower, SkiErg, Assault bike, or elliptical (can hold a conversation)`
                : eq === 'Bar+DBs'
                  ? `Easy Cardio: ${30 + (weekNumber - 1) * 5} min easy stationary bike, brisk incline walk, or light carry intervals (can hold a conversation)`
                  : `Easy Cardio: ${30 + (weekNumber - 1) * 5} min brisk incline walk or easy bike (can hold a conversation)`,
              lowerCoreBlock,
              'Mobility: 10 min hip flexor stretches, ankle circles, and thoracic spine rotations',
            ];

  const swimDay2Bullets: string[] =
    domain.swimLevel === 'foundation'
      ? [
          'Warm-Up: 100m easy freestyle or CSS (stop at each wall if needed)',
          `Main Set (${swim2FoundationReps * 25}m): ${swim2FoundationReps} × 25m crisp technique/speed lengths (30–45s rest — count strokes and hold long streamlines)`,
          `Cool-Down (${swim2FoundationTotal}m total): 100m super-easy swim + 5 min shoulder stretching`,
        ]
      : domain.swimLevel === 'advanced'
        ? [
            'Warm-Up: 100m easy freestyle or CSS without fins',
            `Pipeline Fin Swim: ${finMeters} continuous fin swim (CSS or freestyle) at steady, relaxed breathing pace`,
            'Cool-Down: 100m easy no-fin swim + 5 min ankle and calf stretching',
          ]
        : domain.swimLevel === 'no_pool'
          ? eq === 'Full Gym'
            ? [
                'Dry-Land Swim Prep: 3 × 12 straight-arm cable pulldowns + 10 min shoulder circles, streamline wall holds, and ankle mobility',
                'Steady Cardio (0 Pool Days): 30 min steady rower, SkiErg, Assault bike, or incline walk',
              ]
            : eq === 'Bar+DBs'
              ? [
                  'Dry-Land Swim Prep: 3 × 12 light DB pullovers + 10 min shoulder circles, streamline wall holds, and ankle mobility',
                  'Steady Cardio (0 Pool Days): 30 min steady bike, brisk incline walk, or loaded carry intervals',
                ]
              : [
                  'Dry-Land Swim Prep: 15 min shoulder circles, streamline wall holds, towel pull-downs, and ankle mobility',
                  'Steady Cardio (0 Pool Days): 30 min steady brisk incline walk or easy bike',
                ]
          : [];

  // Weak-Point Finisher bullets (pool-day vs dry-land variants)
  const dryWeakFinisher = buildWeakPointFinisherBullet(
    domain.bottleneck,
    inputs,
    domain,
    lowImpactProtected,
    false,
  );
  const poolWeakFinisher = buildWeakPointFinisherBullet(
    domain.bottleneck,
    inputs,
    domain,
    lowImpactProtected,
    true,
  );
  const bottleneckIsWater = domain.bottleneck === 'swim' || domain.bottleneck === 'uw';

  const days: RawDayPlan[] = [];

  // ===========================================================================
  // SCHEDULE BRANCH A: 3 TRAINING DAYS/WEEK (Mon, Wed, Fri Combo Sessions)
  // ===========================================================================
  if (activeDays === 3) {
    // MONDAY — Combo 1: Calisthenics A + Speed Intervals (+ Weak-Point Finisher)
    const monBullets = [
      pullSessionA,
      pushSessionA,
      situpSessionA,
      speedRunBullet,
      dryWeakFinisher,
    ];
    const monBodyweight = [
      pullSessionABodyweight,
      pushSessionA,
      situpSessionA,
      speedRunBullet,
      dryWeakFinisher,
    ];

    days.push({
      id: `w${weekNumber}-d1`,
      weekNumber,
      dayNumber: 1,
      dayLabel: 'Monday',
      title: 'Monday – Calisthenics & Track Speed Combo',
      category: 'STRENGTH_RUN',
      isHardDay: true,
      isRunImpactDay: true,
      hasStrengthBlock: true,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_HARD,
      hrZoneTarget: EFFORT_HARD,
      estDurationMin: 60,
      runMiles: speedRunMiles,
      runZ2Miles: speedIsFoundation ? 0 : 0.5,
      runZ4Miles: speedIsFoundation ? speedRunMiles : round1(speedRunMiles - 0.5),
      warmup: ['5–10 min dynamic warm-up (arm circles, leg swings, easy jog)'],
      blocks: bulletsToBlocks('Workout', monBullets, monBodyweight),
      coachBullets: monBullets,
      bodyweightBullets: monBodyweight,
      cooldown: ['5 min easy walk + calf, hamstring, and shoulder stretches'],
      safetyReminders: inputs.priorInjury12m
        ? ['Stop running immediately if sharp pain hits 3/10 or you start to limp.']
        : [],
    });

    // TUESDAY — Rest & Recovery
    days.push(makeRestDay(weekNumber, 2, 'Tuesday', 'Tuesday – Rest & Recovery'));

    // WEDNESDAY — Combo 2: Calisthenics B + Swim Day 1 (or Leg/Core + Cardio for SERE/EOD)
    const wedBullets = hasWater
      ? [
          pullSessionB,
          pushSessionB,
          ...swimDay1Bullets,
          bottleneckIsWater ? poolWeakFinisher : thuCoreLegFinisher,
        ]
      : [
          pullSessionB,
          pushSessionB,
          lowerCoreBlock,
          `Steady Cardio: ${25 + (weekNumber - 1) * 3} min steady stationary bike, elliptical, or brisk incline walk`,
          dryWeakFinisher,
        ];
    const wedBodyweight = hasWater
      ? [
          pullSessionBBodyweight,
          pushSessionB,
          ...swimDay1Bullets,
          bottleneckIsWater ? poolWeakFinisher : thuCoreLegFinisherBodyweight,
        ]
      : [
          pullSessionBBodyweight,
          pushSessionB,
          lowerCoreBodyweight,
          'Steady Cardio: 25 min brisk incline walk or easy bike',
          dryWeakFinisher,
        ];

    days.push({
      id: `w${weekNumber}-d3`,
      weekNumber,
      dayNumber: 3,
      dayLabel: 'Wednesday',
      title: hasWater
        ? noPool
          ? 'Wednesday – Calisthenics, Core & Swim Mobility (No Pool)'
          : 'Wednesday – Calisthenics & Swim Combo'
        : 'Wednesday – Calisthenics, Legs & Conditioning',
      category: hasWater ? (noPool ? 'DRY_LAND_SWIM' : 'SWIM_TECH') : 'STRENGTH',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: true,
      hasSwimBlock: hasWater && !noPool,
      isDryLandSwimSubstitute: noPool,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_STEADY,
      hrZoneTarget: EFFORT_STEADY,
      estDurationMin: 60,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5–10 min shoulder prep and dynamic mobility'],
      blocks: bulletsToBlocks('Workout', wedBullets, wedBodyweight),
      coachBullets: wedBullets,
      bodyweightBullets: wedBodyweight,
      cooldown: ['5 min stretching and hydration'],
      safetyReminders: hasWater
        ? ['Always swim with a lifeguard or buddy watching. Never hyperventilate.']
        : [],
    });

    // THURSDAY — Rest & Recovery
    days.push(makeRestDay(weekNumber, 4, 'Thursday', 'Thursday – Rest & Recovery'));

    // FRIDAY — Combo 3: Pull-Ups + Endurance Run/Ruck + Swim Day 2 (or Core/Grip for SERE/EOD)
    const friBullets = hasWater
      ? [
          pullSessionA,
          situpSessionB,
          longRunOrRuckBullets[0],
          ...swimDay2Bullets,
          bottleneckIsWater ? poolWeakFinisher : dryWeakFinisher,
        ]
      : [
          pullSessionA,
          situpSessionB,
          longRunOrRuckBullets[0],
          thuCoreLegFinisher,
          dryWeakFinisher,
        ];
    const friBodyweight = hasWater
      ? [
          pullSessionABodyweight,
          situpSessionB,
          longRunOrRuckBullets[0],
          ...swimDay2Bullets,
          bottleneckIsWater ? poolWeakFinisher : dryWeakFinisher,
        ]
      : [
          pullSessionABodyweight,
          situpSessionB,
          longRunOrRuckBullets[0],
          thuCoreLegFinisherBodyweight,
          dryWeakFinisher,
        ];

    days.push({
      id: `w${weekNumber}-d5`,
      weekNumber,
      dayNumber: 5,
      dayLabel: 'Friday',
      title: hasWater
        ? noPool
          ? 'Friday – Strength, Endurance & Swim Prep Combo'
          : doRuckThisWeek
            ? 'Friday – Strength, Ruck & Swim Combo'
            : 'Friday – Strength, Endurance Run & Swim Combo'
        : doRuckThisWeek
          ? 'Friday – Strength, Core & Ruck Combo'
          : 'Friday – Strength, Core & Endurance Run',
      category: doRuckThisWeek ? 'RUCK_DURABILITY' : 'STRENGTH_RUN',
      isHardDay: true,
      isRunImpactDay: true,
      hasStrengthBlock: true,
      hasSwimBlock: hasWater && !noPool,
      isDryLandSwimSubstitute: noPool,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_STEADY,
      hrZoneTarget: EFFORT_STEADY,
      estDurationMin: 60,
      runMiles: longRunMiles,
      runZ2Miles: longRunMiles,
      runZ4Miles: 0,
      warmup: ['5–10 min dynamic warm-up'],
      blocks: bulletsToBlocks('Workout', friBullets, friBodyweight),
      coachBullets: friBullets,
      bodyweightBullets: friBodyweight,
      cooldown: ['10 min walk + full-body stretching'],
      safetyReminders: [
        ...(doRuckThisWeek
          ? ['Do NOT run with a rucksack. Stop if sharp shin, foot, or knee pain appears.']
          : []),
        ...(hasWater
          ? ['Always swim with a lifeguard or buddy watching. Never practice breath-holds alone.']
          : []),
      ],
    });

    // SATURDAY & SUNDAY — Rest & Recovery
    days.push(makeRestDay(weekNumber, 6, 'Saturday', 'Saturday – Rest & Recovery'));
    days.push(makeRestDay(weekNumber, 7, 'Sunday', 'Sunday – Full Rest'));

    return finalizeWeekMetrics(weekNumber, days, inputs, assessment);
  }

  // ===========================================================================
  // SCHEDULE BRANCH B: 4, 5, OR 6 TRAINING DAYS/WEEK
  // - 4 days: Mon, Tue, Thu, Sat active (Wed, Fri, Sun Rest)
  // - 5 days: Mon, Tue, Thu, Fri, Sat active (Wed, Sun Rest)
  // - 6 days: Mon, Tue, Wed, Thu, Fri, Sat active (Sun Rest)
  // ===========================================================================

  // MONDAY (Active in 4, 5, 6-day plans) — Upper Body Strength & Track Speed
  const monBullets = [
    pullSessionA,
    pushSessionA,
    situpSessionA,
    speedRunBullet,
    ...(bottleneckIsWater ? [lowerCoreBlock] : [dryWeakFinisher]),
  ];
  const monBodyweight = [
    pullSessionABodyweight,
    pushSessionA,
    situpSessionA,
    speedRunBullet,
    ...(bottleneckIsWater ? [lowerCoreBodyweight] : [dryWeakFinisher]),
  ];

  days.push({
    id: `w${weekNumber}-d1`,
    weekNumber,
    dayNumber: 1,
    dayLabel: 'Monday',
    title: 'Monday – Upper Body & Track Speed',
    category: 'STRENGTH_RUN',
    isHardDay: true,
    isRunImpactDay: true,
    hasStrengthBlock: true,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: EFFORT_HARD,
    hrZoneTarget: EFFORT_HARD,
    estDurationMin: 55,
    runMiles: speedRunMiles,
    runZ2Miles: speedIsFoundation ? 0 : 0.5,
    runZ4Miles: speedIsFoundation ? speedRunMiles : round1(speedRunMiles - 0.5),
    warmup: ['5–10 min dynamic warm-up (arm circles, leg swings, easy jog)'],
    blocks: bulletsToBlocks('Workout', monBullets, monBodyweight),
    coachBullets: monBullets,
    bodyweightBullets: monBodyweight,
    cooldown: ['5 min easy walk + calf, hamstring, and shoulder stretches'],
    safetyReminders: inputs.priorInjury12m
      ? ['Stop running immediately if sharp pain hits 3/10 or you start to limp.']
      : [],
  });

  // TUESDAY (Active in 4, 5, 6-day plans) — Swim Day 1 & Core (or Cardio + Lower-Body/Core for SERE/EOD)
  const tueBullets = hasWater
    ? [
        ...swimDay1Bullets,
        bottleneckIsWater ? poolWeakFinisher : lowerCoreBlock,
      ]
    : [
        ...swimDay1Bullets,
        ...(activeDays === 4 ? [dryWeakFinisher] : []),
      ];

  days.push({
    id: `w${weekNumber}-d2`,
    weekNumber,
    dayNumber: 2,
    dayLabel: 'Tuesday',
    title: !hasWater
      ? 'Tuesday – Easy Cardio, Legs & Core'
      : noPool
        ? 'Tuesday – Easy Bike, Core & Swim Prep (No Pool)'
        : domain.swimLevel === 'advanced'
          ? 'Tuesday – Maintenance Swim, Underwaters & Core'
          : 'Tuesday – Swim & Water Confidence',
    category: !hasWater ? 'Z1_RECOVERY' : noPool ? 'DRY_LAND_SWIM' : 'SWIM_TECH',
    isHardDay: false,
    isRunImpactDay: false,
    hasStrengthBlock: false,
    hasSwimBlock: hasWater && !noPool,
    isDryLandSwimSubstitute: noPool,
    isGenuineZ1Recovery: !hasWater,
    rpeTarget: !hasWater || noPool ? EFFORT_EASY : EFFORT_STEADY,
    hrZoneTarget: !hasWater || noPool ? EFFORT_EASY : EFFORT_STEADY,
    estDurationMin: 50,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: ['5 min dynamic shoulder/hip prep'],
    blocks: bulletsToBlocks('Workout', tueBullets),
    coachBullets: tueBullets,
    cooldown: ['5 min stretching and hydration'],
    safetyReminders: hasWater
      ? ['Always swim with a lifeguard or buddy watching. Never hyperventilate.']
      : [],
  });

  // WEDNESDAY — Active in 6-day plan ONLY; Rest & Recovery in 4-day and 5-day plans
  if (activeDays === 6) {
    const wedFlushBullet = lowImpactProtected
      ? eq === 'Full Gym'
        ? `Easy Low-Impact Flush: ${20 + (weekNumber - 1) * 3} min easy rower, SkiErg, Assault bike, or elliptical (can hold a conversation — protects joints)`
        : `Easy Low-Impact Flush: ${20 + (weekNumber - 1) * 3} min easy stationary bike or brisk incline walk (can hold a conversation — protects joints)`
      : eq === 'Full Gym'
        ? 'Easy Aerobic Flush: 20 min easy rower, SkiErg, or Assault bike to keep legs loose for Thursday'
        : eq === 'Bar+DBs'
          ? 'Easy Aerobic Flush: 20 min easy bike, brisk incline walk, or light DB farmer carry intervals to stay loose for Thursday'
          : 'Easy Aerobic Flush: 20 min brisk incline walk or relaxed conversational walk/jog to keep legs loose for Thursday';

    const wedBullets = [
      pullSessionA,
      lowerCoreBlock,
      wedFlushBullet,
    ];
    const wedBodyweight = [
      pullSessionABodyweight,
      lowerCoreBodyweight,
      'Easy Aerobic Flush: 20 min brisk walk or easy bike + hip mobility',
    ];

    days.push({
      id: `w${weekNumber}-d3`,
      weekNumber,
      dayNumber: 3,
      dayLabel: 'Wednesday',
      title: 'Wednesday – Pull Strength, Legs & Core',
      category: 'STRENGTH',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: true,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_STEADY,
      hrZoneTarget: EFFORT_STEADY,
      estDurationMin: 50,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min dynamic shoulder and core activation'],
      blocks: bulletsToBlocks('Workout', wedBullets, wedBodyweight),
      coachBullets: wedBullets,
      bodyweightBullets: wedBodyweight,
      cooldown: ['5–10 min calf, hip flexor, and lat stretching'],
      safetyReminders: [],
    });
  } else {
    days.push(makeRestDay(weekNumber, 3, 'Wednesday', 'Wednesday – Rest & Recovery'));
  }

  // THURSDAY (Active in 4, 5, 6-day plans) — Calisthenics B, Tempo Run & Core Finisher
  const thuBullets = [
    pullSessionB,
    pushSessionB,
    situpSessionB,
    tempoRunBullet,
    bottleneckIsWater ? thuCoreLegFinisher : dryWeakFinisher,
  ];
  const thuBodyweight = [
    pullSessionBBodyweight,
    pushSessionB,
    situpSessionB,
    tempoRunBullet,
    bottleneckIsWater ? thuCoreLegFinisherBodyweight : dryWeakFinisher,
  ];

  // Ensure Foundation Pull-Up Thursday ALWAYS includes the 3-round Core & Leg Finisher
  if (
    (domain.pullUpLevel === 'foundation' || domain.pullUpLevel === 'foundation_low') &&
    !thuBullets.includes(thuCoreLegFinisher)
  ) {
    thuBullets.splice(4, 0, thuCoreLegFinisher);
    thuBodyweight.splice(4, 0, thuCoreLegFinisherBodyweight);
  }

  days.push({
    id: `w${weekNumber}-d4`,
    weekNumber,
    dayNumber: 4,
    dayLabel: 'Thursday',
    title: 'Thursday – Calisthenics & Tempo Run',
    category: 'STRENGTH_RUN',
    isHardDay: true,
    isRunImpactDay: true,
    hasStrengthBlock: true,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: EFFORT_STEADY,
    hrZoneTarget: EFFORT_STEADY,
    estDurationMin: 55,
    runMiles: tempoRunMiles,
    runZ2Miles: round1(tempoRunMiles * 0.5),
    runZ4Miles: round1(tempoRunMiles * 0.5),
    warmup: ['5–10 min dynamic warm-up + arm/shoulder prep'],
    blocks: bulletsToBlocks('Workout', thuBullets, thuBodyweight),
    coachBullets: thuBullets,
    bodyweightBullets: thuBodyweight,
    cooldown: ['5 min walk + lower-leg and chest stretches'],
    safetyReminders: [],
  });

  // FRIDAY — Active in 5 & 6-day plans; Rest & Recovery in 4-day plan (Swim Day 2 moves to Sat combo in 4-day)
  if (activeDays >= 5) {
    const friNonWaterRunMiles =
      !hasWater && !lowImpactProtected
        ? round1(impactLevelCfg.sereFriRunMiles * (inputs.impactYears === '<0.5' ? 0.85 : 1.0))
        : 0;
    const friSteadyMin =
      inputs.impactYears === '<0.5'
        ? Math.max(15, impactLevelCfg.sereFriRunMin - 4)
        : impactLevelCfg.sereFriRunMin;
    const friCircuitText = inputs.priorInjury12m
      ? eq === 'Bodyweight'
        ? '3-round unilateral leg/core circuit (10/leg slow split squats, 10/leg single-leg RDLs, 8/leg slow step-downs, 1-min plank, 25 flutter kicks)'
        : eq === 'Bar+DBs'
          ? '3-round unilateral leg/core circuit (10/leg DB split squats, 10/leg single-leg DB RDLs, 40m heavy DB farmer carries, 1-min plank, 25 flutter kicks)'
          : '3-round unilateral leg/core circuit (10/leg single-leg leg press or split squats, 10/leg single-leg cable/DB RDLs, 25m light sled push, 1-min plank, 25 flutter kicks)'
      : eq === 'Bodyweight'
        ? '3-round leg/core circuit (20 lunges, 20 air squats, 1-min plank, 25 flutter kicks, 15 burpees)'
        : eq === 'Bar+DBs'
          ? '3-round leg/core circuit (12 goblet squats or DB RDLs, 10/leg DB lunges, 40m heavy DB farmer carries, 1-min plank, 25 flutter kicks)'
          : '3-round leg/core circuit (12 leg press or rack barbell RDLs, 25m sled push, 1-min plank, 25 flutter kicks, 15 burpees)';
    const friBodyweightCircuitText = inputs.priorInjury12m
      ? '3-round unilateral leg/core circuit (10/leg slow split squats, 10/leg single-leg RDLs, 8/leg slow step-downs, 1-min plank, 25 flutter kicks)'
      : '3-round leg/core circuit (20 lunges, 20 air squats, 1-min plank, 25 flutter kicks, 15 burpees)';
    const friGripFinisher =
      eq === 'Bodyweight'
        ? 'Grip & Core Finisher: 3 rounds of 45s dead-hang from bar/towel + 20 slow hanging knee raises'
        : eq === 'Bar+DBs'
          ? 'Loaded Carry & Grip Finisher: 3 rounds of 40m heavy DB farmer carries + 45s dead-hang from bar'
          : 'Erg & Grip Finisher: 10 min steady SkiErg or rower + 3 × 45s dead-hang holds';

    const friNonWaterBullets = lowImpactProtected
      ? [
          pullSessionA,
          `Leg & Core Conditioning Circuit: ${friCircuitText}`,
          eq === 'Full Gym'
            ? 'Steady Low-Impact Finish: 20 min steady Assault bike, rower, or SkiErg + 3 × 45s dead-hang grip holds'
            : eq === 'Bar+DBs'
              ? 'Steady Low-Impact Finish: 20 min steady bike or brisk incline walk + 3 × 40m heavy DB farmer carries'
              : 'Steady Low-Impact Finish: 20 min brisk incline walk or easy bike + 3 × 45s dead-hang grip holds',
          dryWeakFinisher,
        ]
      : [
          pullSessionA,
          `Steady Run or Conditioning Circuit: ${friSteadyMin}-min steady run (~${tempoPaceMin}–${tempoPaceMax}/mi, tough but controlled) OR ${friCircuitText}`,
          friGripFinisher,
          dryWeakFinisher,
        ];
    const friNonWaterBodyweight = [
      pullSessionABodyweight,
      lowImpactProtected
        ? `Leg & Core Conditioning Circuit: ${friBodyweightCircuitText}`
        : `Steady Run or Conditioning Circuit: ${friSteadyMin}-min steady run (~${tempoPaceMin}–${tempoPaceMax}/mi, tough but controlled) OR ${friBodyweightCircuitText}`,
      'Grip & Core Finisher: 3 rounds of 45s dead-hang from bar/towel + 20 slow hanging knee raises',
      dryWeakFinisher,
    ];

    const friWaterBullets = [
      pullSessionA,
      ...swimDay2Bullets,
      bottleneckIsWater ? poolWeakFinisher : dryWeakFinisher,
    ];
    const friWaterBodyweight = [
      pullSessionABodyweight,
      ...swimDay2Bullets,
      bottleneckIsWater ? poolWeakFinisher : dryWeakFinisher,
    ];

    const friBullets = hasWater ? friWaterBullets : friNonWaterBullets;
    const friBodyweight = hasWater ? friWaterBodyweight : friNonWaterBodyweight;

    days.push({
      id: `w${weekNumber}-d5`,
      weekNumber,
      dayNumber: 5,
      dayLabel: 'Friday',
      title: !hasWater
        ? 'Friday – Pull Strength & Conditioning'
        : noPool
          ? 'Friday – Pull Strength & Swim Mobility (No Pool)'
          : domain.swimLevel === 'advanced'
            ? 'Friday – Pull Strength & Pipeline Fin Swim'
            : 'Friday – Pull Strength & Swim Speed/Technique',
      category:
        hasWater && !noPool
          ? 'SWIM_TECH'
          : noPool
            ? 'DRY_LAND_SWIM'
            : friNonWaterRunMiles > 0
              ? 'STRENGTH_RUN'
              : 'STRENGTH',
      isHardDay: false,
      isRunImpactDay: friNonWaterRunMiles > 0,
      hasStrengthBlock: true,
      hasSwimBlock: hasWater && !noPool,
      isDryLandSwimSubstitute: noPool,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_STEADY,
      hrZoneTarget: EFFORT_STEADY,
      estDurationMin: hasWater && !noPool ? 55 : 55,
      runMiles: friNonWaterRunMiles,
      runZ2Miles: friNonWaterRunMiles,
      runZ4Miles: 0,
      warmup: ['5 min dynamic shoulder prep'],
      blocks: bulletsToBlocks('Workout', friBullets, friBodyweight),
      coachBullets: friBullets,
      bodyweightBullets: friBodyweight,
      cooldown: ['5 min shoulder, hip, and calf stretch'],
      safetyReminders: hasWater
        ? ['Always swim under supervision. Never practice underwater breath-holds alone.']
        : [],
    });
  } else {
    days.push(makeRestDay(weekNumber, 5, 'Friday', 'Friday – Rest & Recovery'));
  }

  // SATURDAY (Active in 4, 5, 6-day plans) — Long Easy Run / Ruck (+ Swim Day 2 or Pull/Core in 4-day combo)
  const satHasSwimCombo = activeDays === 4 && hasWater;
  const satBullets =
    activeDays === 4
      ? hasWater
        ? [
            longRunOrRuckBullets[0],
            pullSessionA,
            ...swimDay2Bullets,
            bottleneckIsWater ? poolWeakFinisher : longRunOrRuckBullets[2],
          ]
        : [
            pullSessionA,
            longRunOrRuckBullets[0],
            lowerCoreBlock,
            longRunOrRuckBullets[2],
          ]
      : longRunOrRuckBullets;

  const satBodyweight =
    activeDays === 4
      ? hasWater
        ? [
            longRunOrRuckBullets[0],
            pullSessionABodyweight,
            ...swimDay2Bullets,
            bottleneckIsWater ? poolWeakFinisher : longRunOrRuckBullets[2],
          ]
        : [
            pullSessionABodyweight,
            longRunOrRuckBullets[0],
            lowerCoreBodyweight,
            longRunOrRuckBullets[2],
          ]
      : undefined;

  const satTitle = doRuckThisWeek
    ? satHasSwimCombo && !noPool
      ? 'Saturday – Pipeline Ruck & Swim Combo'
      : 'Saturday – Pipeline Ruck Progression'
    : satHasSwimCombo
      ? noPool
        ? 'Saturday – Endurance Run, Pulls & Swim Prep (No Pool)'
        : 'Saturday – Long Easy Run & Swim Combo'
      : lowImpactProtected
        ? 'Saturday – Easy Run-Walk / Low-Impact Endurance'
        : 'Saturday – Long Easy Run';

  days.push({
    id: `w${weekNumber}-d6`,
    weekNumber,
    dayNumber: 6,
    dayLabel: 'Saturday',
    title: satTitle,
    category: doRuckThisWeek ? 'RUCK_DURABILITY' : 'RUN_Z2',
    isHardDay: false,
    isRunImpactDay: true,
    hasStrengthBlock: activeDays === 4,
    hasSwimBlock: satHasSwimCombo && !noPool,
    isDryLandSwimSubstitute: satHasSwimCombo && noPool,
    isGenuineZ1Recovery: false,
    rpeTarget: doRuckThisWeek ? EFFORT_STEADY : EFFORT_EASY,
    hrZoneTarget: doRuckThisWeek ? EFFORT_STEADY : EFFORT_EASY,
    estDurationMin: doRuckThisWeek || activeDays === 4 ? 60 : 50,
    runMiles: longRunMiles,
    runZ2Miles: longRunMiles,
    runZ4Miles: 0,
    warmup: ['5 min brisk walk + dynamic leg and ankle prep'],
    blocks: bulletsToBlocks('Workout', satBullets, satBodyweight),
    coachBullets: satBullets,
    bodyweightBullets: satBodyweight,
    cooldown: ['10 min stretch + hydrate'],
    safetyReminders: [
      ...(doRuckThisWeek
        ? ['Do NOT run with a rucksack. Stop if sharp shin, foot, or knee pain appears.']
        : []),
      ...(satHasSwimCombo
        ? ['Always swim with a lifeguard or buddy watching. Never hyperventilate.']
        : []),
    ],
  });

  // SUNDAY — Full Rest
  days.push(makeRestDay(weekNumber, 7, 'Sunday', 'Sunday – Full Rest'));

  return finalizeWeekMetrics(weekNumber, days, inputs, assessment);
}

function buildWeek4Deload(
  inputs: CandidateInputs,
  assessment: AssessmentResult,
  baselineWeek3Miles: number,
): WeekPlan {
  const { track, runSplits } = assessment;
  const hasWater = track.hasWaterEvents;
  const noPool = hasWater && inputs.poolDays === 0;
  const isDft = inputs.mode === 'DFT';

  const targetLapStr = formatSecondsToMMSS(track.runMinSec / (track.runDistanceMiles * 4.02336));
  const easyPaceMin = formatSecondsToMMSS(runSplits.z2EasyMinSecPerMi);
  const easyPaceMax = formatSecondsToMMSS(runSplits.z2EasyMaxSecPerMi);
  const mockRunDist = isDft ? 1.5 : track.runDistanceMiles;

  const monBullets = [
    'Light Calisthenics (~50% Volume): 2 crisp sets each of pull-ups, push-ups, and sit-ups — stop well short of failure',
    `Short Pace Shakeout: 3 × 400m smooth strides near ${targetLapStr}/lap with 2 min easy walk rest`,
    'Goal: Stay sharp and snappy without creating soreness before Friday',
  ];

  const tueBullets = !hasWater
    ? [
        `Easy Taper Shakeout (~50% Volume): 15 min easy jog (~${easyPaceMin}–${easyPaceMax}/mi) or 20 min easy bike`,
        'Mobility: 10 min hips, calves, hamstrings, and shoulders',
        'Hydrate and fuel carbs well today so your energy stores top off',
      ]
    : noPool
      ? [
          'Easy Taper Cardio (~50% Volume): 20 min easy bike or brisk walk',
          'Mobility: 10 min shoulder, thoracic, and ankle stretches',
          'Prepare gear and confirm your Friday Mock IFT testing location',
        ]
      : [
          'Easy Taper Swim (~50% Volume): 4 × 50m smooth freestyle/CSS with plenty of rest + 50m easy cool-down',
          'Focus: Keep strokes long, relaxed, and effortless—zero hard sprints today',
          'Hydrate and eat steady carbohydrates for Friday test prep',
        ];

  const wedBullets = [
    'Complete Rest Day (48-Hour IFT Taper — Day 1 of 2).',
    'Light walking and gentle stretching only—no running, lifting, or hard swimming.',
    'Drink steadily (pale-yellow urine) and get 8+ hours of sleep tonight.',
  ];

  const thuBullets = [
    'Complete Rest Day (48-Hour IFT Taper — Day 2 of 2).',
    'Lay out your shoes, stopwatch, and swim gear (if applicable) tonight.',
    'Eat a familiar carb-rich dinner, hydrate well, and get to bed early.',
  ];

  const mockSequenceBullets = [
    `Calisthenics (Official Rests): Pull-Ups (${track.pullupsTimeLimitMin}m) → 2 min rest → Sit-Ups (2m) → 2 min rest → Push-Ups (2m) → 10 min rest`,
    'Form Standards: Sit-Ups are continuous with no stopping or pauses allowed (lifting hips off the mat or unclasping hands invalidates the repetition). Push-Ups require feet kept together, resting only in the UP (rigid plank) position without hands/feet leaving the ground, and keeping knees off the deck (knees touching terminates the event).',
    `Timed Run: ${mockRunDist}-mile all-out timed run (Cutoff: ${formatSecondsToMMSS(track.runMinSec)} | Comp: ${formatSecondsToMMSS(track.runCompSec)})`,
    ...(hasWater && !isDft
      ? noPool
        ? [
            'Water Events (Pending Pool Access): Once you have a 25m pool + lifeguard, add the 30-min rest → 2×25m Underwater (3-min cycles) → Surface Swim',
          ]
        : [
            `Water Events (After 30-min Rest): Supervised 2×25m Underwaters (3-min cycles) → ${track.swimDistanceMeters}m Timed Swim (Cutoff: ${formatSecondsToMMSS(track.swimMinSec ?? 750)} | Comp: ${formatSecondsToMMSS(track.swimCompSec ?? 600)})`,
          ]
      : ['Post-Test: Walk 10 minutes to cool down, hydrate, and log your new baseline scores in Tab 1!']),
  ];

  const satBullets = [
    'Light Recovery Flush: 20–30 min easy walk or gentle spin on a bike.',
    '10–15 min full-body stretching (calves, hamstrings, hips, shoulders).',
    'Update your new Mock IFT numbers on the Intake tab to build your next 4-week plan.',
  ];

  const sunBullets = [
    'Full Rest Day — completely off.',
    'Hydrate, eat well, and sleep 7–9 hours before starting your next 4-week block.',
  ];

  const monRunMiles = 0.75;
  const tueRunMiles = !hasWater && !assessment.noConsecutiveRunDays ? 1.0 : 0;

  const rawDays: RawDayPlan[] = [
    {
      id: 'w4-d1',
      weekNumber: 4,
      dayNumber: 1,
      dayLabel: 'Monday',
      title: 'Monday – Light Tune-Up (50% Volume)',
      category: 'DELOAD_TUNEUP',
      isHardDay: false,
      isRunImpactDay: true,
      hasStrengthBlock: true,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_EASY,
      hrZoneTarget: EFFORT_EASY,
      estDurationMin: 30,
      runMiles: monRunMiles,
      runZ2Miles: 0.25,
      runZ4Miles: 0.5,
      warmup: ['8 min dynamic warm-up'],
      blocks: bulletsToBlocks('Workout', monBullets, monBullets),
      coachBullets: monBullets,
      bodyweightBullets: monBullets,
      cooldown: ['5 min walk + stretch'],
      safetyReminders: [],
    },
    {
      id: 'w4-d2',
      weekNumber: 4,
      dayNumber: 2,
      dayLabel: 'Tuesday',
      title: hasWater
        ? noPool
          ? 'Tuesday – Light Cardio & Mobility (50% Volume)'
          : 'Tuesday – Light Swim Tune-Up (50% Volume)'
        : 'Tuesday – Light Shakeout & Mobility (50% Volume)',
      category: 'DELOAD_TUNEUP',
      isHardDay: false,
      isRunImpactDay: tueRunMiles > 0,
      hasStrengthBlock: false,
      hasSwimBlock: hasWater && !noPool,
      isDryLandSwimSubstitute: noPool,
      isGenuineZ1Recovery: true,
      rpeTarget: EFFORT_EASY,
      hrZoneTarget: EFFORT_EASY,
      estDurationMin: 25,
      runMiles: tueRunMiles,
      runZ2Miles: tueRunMiles,
      runZ4Miles: 0,
      warmup: ['5 min light prep'],
      blocks: bulletsToBlocks('Workout', tueBullets),
      coachBullets: tueBullets,
      cooldown: ['5 min stretch'],
      safetyReminders: hasWater ? ['Always swim with a lifeguard or buddy watching.'] : [],
    },
    makeRestDay(4, 3, 'Wednesday', 'Wednesday – Full Rest (48-Hour Taper)', wedBullets),
    makeRestDay(4, 4, 'Thursday', 'Thursday – Full Rest (48-Hour Taper)', thuBullets),
    {
      id: 'w4-d5',
      weekNumber: 4,
      dayNumber: 5,
      dayLabel: 'Friday',
      title: isDft
        ? 'Friday – Full Timed Mock DFT (Land Only)'
        : hasWater
          ? 'Friday – Full-Sequence Timed Mock IFT'
          : 'Friday – Full-Sequence Timed Mock IFT (Land Track)',
      category: 'MOCK_IFT',
      isHardDay: true,
      isRunImpactDay: true,
      hasStrengthBlock: true,
      hasSwimBlock: hasWater && !isDft && !noPool,
      isDryLandSwimSubstitute: hasWater && !isDft && noPool,
      isGenuineZ1Recovery: false,
      rpeTarget: EFFORT_HARD,
      hrZoneTarget: EFFORT_HARD,
      estDurationMin: hasWater && !isDft ? 80 : 40,
      runMiles: mockRunDist,
      runZ2Miles: 0,
      runZ4Miles: mockRunDist,
      warmup: ['10 min thorough dynamic warm-up before starting the clock'],
      blocks: bulletsToBlocks('Mock Test Sequence', mockSequenceBullets, mockSequenceBullets),
      coachBullets: mockSequenceBullets,
      bodyweightBullets: mockSequenceBullets,
      cooldown: ['10 min easy walk, stretch, and rehydrate'],
      safetyReminders:
        hasWater && !isDft
          ? [
              'Official Rests: 2 min after pull-ups, 2 min after sit-ups, 10 min before run, 30 min before pool.',
              'NEVER attempt 2×25m underwaters without a lifeguard or trained buddy directly watching.',
            ]
          : ['Official Rests: 2 min after pull-ups, 2 min after sit-ups, 10 min before run.'],
    },
    {
      id: 'w4-d6',
      weekNumber: 4,
      dayNumber: 6,
      dayLabel: 'Saturday',
      title: 'Saturday – Light Recovery Walk & Stretch',
      category: 'Z1_RECOVERY',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: true,
      rpeTarget: EFFORT_EASY,
      hrZoneTarget: EFFORT_EASY,
      estDurationMin: 30,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: [],
      blocks: bulletsToBlocks('Recovery', satBullets),
      coachBullets: satBullets,
      cooldown: [],
      safetyReminders: [],
    },
    makeRestDay(4, 7, 'Sunday', 'Sunday – Full Rest', sunBullets),
  ];

  const days: DayPlan[] = rawDays.map((day) => {
    const reminders = [...day.safetyReminders];
    if (inputs.priorInjury12m && isRunOrLegDay(day) && !reminders.includes(STOP_ON_PAIN_CUE)) {
      reminders.push(STOP_ON_PAIN_CUE);
    }
    const enriched: RawDayPlan = { ...day, safetyReminders: reminders };
    return {
      ...enriched,
      fullProtocol: buildDayFullProtocol(enriched, inputs, assessment),
    };
  });

  const totalRunMiles = round1(days.reduce((sum, d) => sum + d.runMiles, 0));
  const totalZ2 = round1(days.reduce((sum, d) => sum + d.runZ2Miles, 0));
  const z2RunPct = totalRunMiles > 0 ? Math.round((totalZ2 / totalRunMiles) * 100) : 0;
  const z4RunPct = totalRunMiles > 0 ? Math.max(0, 100 - z2RunPct) : 0;
  const longestSingleRunMi = round1(Math.max(0, ...days.map((d) => d.runMiles)));
  const cutPct =
    baselineWeek3Miles > 0
      ? Math.max(40, Math.min(60, Math.round((1 - totalRunMiles / baselineWeek3Miles) * 100)))
      : 50;

  return {
    weekNumber: 4,
    theme: 'Taper & Mock IFT Week',
    focusSummary: WEEK4_TAPER_SUMMARY,
    isDeload: true,
    deloadVolumeCutPct: cutPct,
    totalRunMiles,
    z2RunPct,
    z4RunPct,
    longestSingleRunMi,
    singleRunCapCheck: 'Taper Week — Volume Cut ~50%',
    twoWeekVolumeCapCheck: `Deload (-${cutPct}% vs. Wk 3)`,
    days,
  };
}

function getSwtwWarmupMeta(
  category: RawDayPlan['category'],
): { type: DayFullProtocol['swtwWarmupType']; label: string } {
  switch (category) {
    case 'RUN_INTERVAL':
    case 'MOCK_IFT':
      return {
        type: 'conditioning',
        label: 'Conditioning Warm-Up Level I–III (SWTW Manual pp. 6–7)',
      };
    case 'RUN_Z2':
    case 'STRENGTH_RUN':
      return {
        type: 'running',
        label: 'Running Warm-Up (SWTW Manual p. 6)',
      };
    case 'RUCK_DURABILITY':
      return {
        type: 'crawl',
        label: 'Crawl Warm-Up (SWTW Manual p. 6)',
      };
    default:
      return {
        type: 'inplace',
        label: 'In-Place Warm-Up (SWTW Manual p. 6)',
      };
  }
}

function parseBulletToProtocolItem(bullet: string, day: RawDayPlan): ProtocolSetDetail {
  const colonIdx = bullet.indexOf(':');
  const label =
    colonIdx > 0 && colonIdx <= 38 ? bullet.slice(0, colonIdx).trim() : 'Session Directive';
  const prescription =
    colonIdx > 0 && colonIdx <= 38 ? bullet.slice(colonIdx + 1).trim() : bullet;

  return {
    label,
    prescription,
    effortCue: day.hrZoneTarget,
  };
}

function buildDayFullProtocol(
  day: RawDayPlan,
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): DayFullProtocol {
  const warmupMeta = getSwtwWarmupMeta(day.category);

  const coachingCues: string[] = [];

  if (inputs.age >= 35 && day.category !== 'REST') {
    coachingCues.push(
      'Age 35+ Recovery Cue: Take 10–15 min to warm up, lower slowly on pull-ups and squats, and keep running days non-consecutive.',
    );
  }

  if (assessment.biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    coachingCues.push(
      'Joint Protection: Keep running on non-consecutive days and use bike, elliptical, or swim for extra cardio.',
    );
  }

  if (inputs.priorInjury12m && day.category !== 'REST') {
    coachingCues.push(
      'Injury Guardrail: Stop immediately if sharp pain hits 3/10 or alters your stride.',
    );
  }

  return {
    sessionIntent: day.title,
    energySystem: day.hrZoneTarget,
    hrZoneDetail: day.hrZoneTarget,
    rpeRirDetail: day.hrZoneTarget,
    swtwWarmupType: warmupMeta.type,
    swtwWarmupLabel: warmupMeta.label,
    protocolItems: day.coachBullets.map((b) => parseBulletToProtocolItem(b, day)),
    bodyweightProtocolItems: day.bodyweightBullets
      ? day.bodyweightBullets.map((b) => parseBulletToProtocolItem(b, day))
      : undefined,
    coachingCues,
  };
}

function finalizeWeekMetrics(
  weekNumber: 1 | 2 | 3,
  rawDays: RawDayPlan[],
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): WeekPlan {
  const days: DayPlan[] = rawDays.map((day) => {
    const reminders = day.safetyReminders.filter(
      (r) => !/Stop running immediately if sharp pain hits/i.test(r),
    );
    if (inputs.priorInjury12m && isRunOrLegDay(day) && !reminders.includes(STOP_ON_PAIN_CUE)) {
      reminders.push(STOP_ON_PAIN_CUE);
    }
    const enriched: RawDayPlan = { ...day, safetyReminders: reminders };
    return {
      ...enriched,
      fullProtocol: buildDayFullProtocol(enriched, inputs, assessment),
    };
  });

  const totalRunMiles = round1(days.reduce((sum, d) => sum + d.runMiles, 0));
  const totalZ2 = round1(days.reduce((sum, d) => sum + d.runZ2Miles, 0));
  const z2RunPct = totalRunMiles > 0 ? Math.round((totalZ2 / totalRunMiles) * 100) : 100;
  const z4RunPct = totalRunMiles > 0 ? Math.max(0, 100 - z2RunPct) : 0;
  const longestSingleRunMi = round1(Math.max(0, ...days.map((d) => d.runMiles)));

  const tierThemeMap: Record<1 | 2 | 3, string> =
    assessment.tier === 1
      ? {
          1: 'Foundation Week — Build Rhythm & Strict Form',
          2: 'Steady Build — Consistent Reps & Paces',
          3: 'Peak Foundation Week — Lock In Cutoffs',
        }
      : {
          1: 'Competitive Build — Strength & Speed',
          2: 'Density & Speed Progression',
          3: 'Peak Volume Week — Pipeline Stamina',
        };

  return {
    weekNumber,
    theme: tierThemeMap[weekNumber],
    focusSummary:
      assessment.tier === 1
        ? 'Focus on strict form, steady pacing, and showing up consistently without rushing intensity.'
        : 'Build competitive margin on calisthenics, track speed, and durable endurance.',
    isDeload: false,
    totalRunMiles,
    z2RunPct,
    z4RunPct,
    longestSingleRunMi,
    singleRunCapCheck: 'Within <= +10% 30-day cap',
    twoWeekVolumeCapCheck: 'Within <= +30% 2-week cap',
    days,
  };
}

export function generateMesocyclePlan(
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): MesocyclePlan {
  const priority = buildTopPriority(inputs, assessment);
  const domain = evaluateDomainProfile(inputs, assessment);

  const w1 = buildModularWeek(1, inputs, assessment, domain);
  const w2 = buildModularWeek(2, inputs, assessment, domain);
  const w3 = buildModularWeek(3, inputs, assessment, domain);

  // Compute exact cap-check labels for W1-W3
  const baseSingle = Math.max(0.5, w1.longestSingleRunMi);
  const baseVol = Math.max(0.5, w1.totalRunMiles);

  for (const wk of [w1, w2, w3]) {
    const singleDeltaPct = Math.round(((wk.longestSingleRunMi - baseSingle) / baseSingle) * 100);
    const volDeltaPct = Math.round(((wk.totalRunMiles - baseVol) / baseVol) * 100);
    wk.singleRunCapCheck =
      wk.weekNumber === 1
        ? `Baseline (${wk.longestSingleRunMi} mi max)`
        : `${singleDeltaPct >= 0 ? '+' : ''}${singleDeltaPct}% vs Wk 1 (<= +10% cap)`;
    wk.twoWeekVolumeCapCheck =
      wk.weekNumber === 1
        ? `Baseline (${wk.totalRunMiles} mi/wk)`
        : `${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct}% vs Wk 1 (<= +30% cap)`;
  }

  const w4 = buildWeek4Deload(inputs, assessment, w3.totalRunMiles);

  return {
    generatedForTrack: inputs.track,
    equipment: inputs.equipment,
    impactLevel: inputs.impactLevel,
    impactYears: inputs.impactYears,
    priorInjury12m: inputs.priorInjury12m,
    impactRampSummary: buildImpactRampSummary(inputs.impactLevel, inputs.impactYears),
    injuryProtectiveRampNotice: inputs.priorInjury12m ? INJURY_PROTECTIVE_RAMP_NOTICE : null,
    tier: assessment.tier,
    phase: assessment.phase,
    requestedDays: inputs.weeklyDays,
    effectiveTrainingDays: assessment.effectiveWeeklyDays,
    scheduleCapNote: assessment.scheduleCapNote,
    topPriorityTitle: priority.title,
    topPriorityMessage: priority.message,
    weeks: [w1, w2, w3, w4],
  };
}

export function formatPlanForClipboard(
  inputs: CandidateInputs,
  assessment: AssessmentResult,
  plan: MesocyclePlan,
  selectedWeekNumber: 1 | 2 | 3 | 4 = 1,
): string {
  const week =
    plan.weeks.find((w) => w.weekNumber === selectedWeekNumber) ?? plan.weeks[0];

  const lines: string[] = [
    'AIR FORCE SPECIAL WARFARE IFT & DFT READINESS PLANNER — TRAINING SUMMARY',
    `Track: ${assessment.track.label} (${inputs.mode} Mode)`,
    `Plan Level: ${assessment.tierLabel} (${plan.effectiveTrainingDays} training days/wk)`,
    `Equipment Access: ${plan.equipment}`,
    `Impact Profile: ${plan.impactRampSummary}`,
  ];

  if (plan.injuryProtectiveRampNotice) {
    lines.push(`Protective Ramp: ${plan.injuryProtectiveRampNotice}`);
  }

  lines.push('', 'CURRENT SCORES VS. MINIMUMS:');

  for (const gap of assessment.eventGaps) {
    lines.push(
      `- ${gap.name}: ${gap.currentDisplay} (Min: ${gap.minDisplay} | Comp: ${gap.compDisplay}) — ${gap.gapToMinDisplay}`,
    );
  }

  lines.push('');
  lines.push('TOP PRIORITY RIGHT NOW:');
  lines.push(plan.topPriorityTitle);
  lines.push(plan.topPriorityMessage);

  lines.push('');
  lines.push(`WEEK ${week.weekNumber} PLAN (${week.theme.toUpperCase()}):`);
  for (const day of week.days) {
    const meta =
      day.category !== 'REST' ? ` (~${day.estDurationMin} min · ${day.hrZoneTarget})` : '';
    lines.push(`${day.title}${meta}`);
    for (const bullet of day.coachBullets) {
      lines.push(`  • ${bullet}`);
    }
    for (const rem of day.safetyReminders) {
      lines.push(`  ! ${rem}`);
    }
  }

  if (week.weekNumber !== 4) {
    lines.push('');
    lines.push('WEEK 4 TAPER & MOCK IFT:');
    lines.push(WEEK4_TAPER_SUMMARY);
    lines.push(
      'MOCK IFT FORM STANDARDS: Sit-Ups are continuous with no stopping or pauses allowed (lifting hips off the mat or unclasping hands invalidates the repetition). Push-Ups require feet kept together, resting only in the UP (rigid plank) position without hands/feet leaving the ground, and keeping knees off the deck (knees touching terminates the event).',
    );
  }

  if (assessment.track.hasWaterEvents) {
    lines.push('');
    lines.push(
      'WATER SAFETY REMINDER: Never practice breath-holds or underwater swims alone, and never hyperventilate before submerging.',
    );
  }

  return lines.join('\n');
}
