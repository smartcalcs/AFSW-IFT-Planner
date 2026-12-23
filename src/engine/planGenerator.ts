import { formatSecondsToMMSS, parseTimeToSeconds } from './rulesEngine';
import type {
  AssessmentResult,
  CandidateInputs,
  DayFullProtocol,
  DayPlan,
  MesocyclePlan,
  PlanViewMode,
  ProtocolSetDetail,
  WeekPlan,
  WorkoutBlock,
} from '../types/afsw';

type RawDayPlan = Omit<DayPlan, 'fullProtocol'>;

function round1(n: number): number {
  return Number(n.toFixed(1));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export const WEEK4_TAPER_SUMMARY =
  'Taper & Mock IFT Week — Cut volume in half on Mon–Tue, take Wed–Thu completely off (48-hour IFT taper), and run a full-sequence timed Mock IFT on Friday.';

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
    const minSwim = track.swimMinSec ? formatSecondsToMMSS(track.swimMinSec) : '15:00';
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
  const effectiveRunDist = inputs.mode === 'DFT' ? 1.5 : track.runDistanceMiles;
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
  return [
    {
      title,
      exercises: bullets.map((b) => {
        const colonIdx = b.indexOf(':');
        if (colonIdx > 0 && colonIdx < 32) {
          return {
            name: b.slice(0, colonIdx).trim(),
            prescription: b.slice(colonIdx + 1).trim(),
          };
        }
        return {
          name: b,
          prescription: '',
        };
      }),
      bodyweightFallback: bodyweightBullets
        ? bodyweightBullets.map((b) => {
            const colonIdx = b.indexOf(':');
            if (colonIdx > 0 && colonIdx < 32) {
              return {
                name: b.slice(0, colonIdx).trim(),
                prescription: b.slice(colonIdx + 1).trim(),
              };
            }
            return {
              name: b,
              prescription: '',
            };
          })
        : undefined,
    },
  ];
}

function buildTier1Week(
  weekNumber: 1 | 2 | 3,
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): WeekPlan {
  const { track, biometrics, runSplits, heartRate } = assessment;
  const hasWater = track.hasWaterEvents;
  const noPool = hasWater && inputs.poolDays === 0;
  const lowImpactProtected =
    inputs.age >= 35 || biometrics.impactCapActive || inputs.priorInjury12m;

  const z2Zone = heartRate.zones[1];
  const z4Zone = heartRate.zones[3];
  const z1Zone = heartRate.zones[0];

  // Personalized pacing strings
  const targetIftLapSec = track.runMinSec / (track.runDistanceMiles * 4.02336);
  const targetLapStr = formatSecondsToMMSS(targetIftLapSec);
  const tempoPaceMin = formatSecondsToMMSS(runSplits.mileSec + 25);
  const tempoPaceMax = formatSecondsToMMSS(runSplits.mileSec + 40);
  const easyPaceMin = formatSecondsToMMSS(runSplits.z2EasyMinSecPerMi);
  const easyPaceMax = formatSecondsToMMSS(runSplits.z2EasyMaxSecPerMi);

  // Personalized calisthenics reps (scaled cleanly Weeks 1 -> 3)
  const lowPullups = inputs.pullups < 4;
  const monPullReps = lowPullups
    ? weekNumber === 3
      ? '5×4 slow negatives (5s lower) or band-assisted strict pull-ups'
      : '5×3 slow negatives (5s lower) or band-assisted strict pull-ups'
    : `5×${clamp(Math.round(inputs.pullups * 0.45) + (weekNumber === 3 ? 1 : 0), 3, 5)} strict dead-hang reps (90s rest)`;

  const basePushEmom = clamp(Math.round(inputs.pushups * 0.18), 4, 10);
  const monPushEmom = basePushEmom + (weekNumber === 3 ? 1 : 0);

  const monSitupReps = clamp(Math.round(inputs.situps * 0.5), 20, 30);
  const monIntervalCount = weekNumber === 3 ? 7 : 6;
  const monRunMiles = round1(monIntervalCount * 0.25);

  const thuPushReps = clamp(Math.round(inputs.pushups * 0.32) + (weekNumber - 1), 10, 18);
  const thuTempoMiles = lowImpactProtected
    ? weekNumber === 3
      ? 1.8
      : 1.7
    : weekNumber === 3
      ? 2.2
      : 2.0;

  const wedEasyMiles = lowImpactProtected ? 0 : weekNumber === 1 ? 2.0 : 2.2;
  const satEasyMiles = lowImpactProtected
    ? weekNumber === 1
      ? 1.7
      : 1.8
    : weekNumber === 1
      ? 3.0
      : weekNumber === 2
        ? 3.1
        : 3.3;

  const days: RawDayPlan[] = [];

  // MONDAY – Upper Body & Track Intervals
  const monRunBullet = biometrics.impactCapActive
    ? `Run-Walk Intervals: ${monIntervalCount} × 400m brisk run-walk near ${targetLapStr}/lap effort, 90s walk rest (smooth, low-impact stride)`
    : `Run: ${monIntervalCount} × 400m at target IFT lap pace (~${targetLapStr}/lap), 90s easy walk/jog rest`;

  const monBullets = [
    `Pull-Ups: ${monPullReps}`,
    `Push-Ups: 10-min EMOM — ${monPushEmom} strict reps at the top of every minute`,
    `Sit-Ups: 3 × ${monSitupReps} strict reps (60s rest)`,
    monRunBullet,
  ];
  const monBodyweight = [
    lowPullups
      ? 'Pull-Ups (No Gym): 5×4 door/park-bar slow negatives (5s lower) or towel/table inverted rows'
      : `Pull-Ups (No Gym): 5×${clamp(Math.round(inputs.pullups * 0.45), 3, 5)} strict reps on park bar or 5×10 slow inverted rows`,
    `Push-Ups: 10-min EMOM — ${monPushEmom} strict reps every minute`,
    `Sit-Ups: 3 × ${monSitupReps} strict reps (60s rest)`,
    monRunBullet,
  ];

  days.push({
    id: `w${weekNumber}-d1`,
    weekNumber,
    dayNumber: 1,
    dayLabel: 'Monday',
    title: 'Monday – Upper Body & Track Intervals',
    category: 'STRENGTH_RUN',
    isHardDay: true,
    isRunImpactDay: true,
    hasStrengthBlock: true,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Moderate-Hard',
    hrZoneTarget: `Z4 ${z4Zone.minBpm}–${z4Zone.maxBpm} bpm`,
    estDurationMin: 50,
    runMiles: monRunMiles,
    runZ2Miles: 0,
    runZ4Miles: monRunMiles,
    warmup: ['5–10 min dynamic warm-up (arm circles, leg swings, easy jog)'],
    blocks: bulletsToBlocks('Workout', monBullets, monBodyweight),
    coachBullets: monBullets,
    bodyweightBullets: monBodyweight,
    cooldown: ['5 min easy walk + calf, hamstring, and shoulder stretches'],
    safetyReminders: inputs.priorInjury12m
      ? ['Stop running immediately if sharp pain hits 3/10 or you start to limp.']
      : [],
  });

  // TUESDAY – Swim & Water Confidence (hidden for SERE/EOD; swapped to Easy Bike/Mobility if 0 pool days)
  if (!hasWater) {
    const tueNonWaterBullets = [
      `Easy Cardio: ${25 + (weekNumber - 1) * 5} min easy stationary bike, elliptical, or brisk incline walk (conversational effort)`,
      'Mobility: 10 min hip flexor stretches, ankle circles, and thoracic spine rotations',
      'Core Finisher: 2 rounds of 45s plank + 20 slow dead bugs',
    ];
    days.push({
      id: `w${weekNumber}-d2`,
      weekNumber,
      dayNumber: 2,
      dayLabel: 'Tuesday',
      title: 'Tuesday – Easy Bike & Mobility',
      category: 'Z1_RECOVERY',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: true,
      rpeTarget: 'Easy',
      hrZoneTarget: `Z1–Z2 ${z1Zone.minBpm}–${z2Zone.maxBpm} bpm`,
      estDurationMin: 40,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min easy spin or light dynamic stretching'],
      blocks: bulletsToBlocks('Workout', tueNonWaterBullets),
      coachBullets: tueNonWaterBullets,
      cooldown: ['5 min gentle stretching'],
      safetyReminders: [],
    });
  } else if (noPool) {
    const tueNoPoolBullets = [
      `Easy Bike / Mobility (0 Pool Days): ${25 + (weekNumber - 1) * 5} min easy stationary bike or elliptical at conversational pace`,
      'Swim-Prep Mobility: 10 min shoulder wall slides, overhead lat stretches, and ankle pointing stretches',
      'Action Step: Call a local YMCA, city lap pool, or rec center this week to lock in 2 pool sessions/week',
    ];
    days.push({
      id: `w${weekNumber}-d2`,
      weekNumber,
      dayNumber: 2,
      dayLabel: 'Tuesday',
      title: 'Tuesday – Easy Bike & Mobility (No Pool Access)',
      category: 'DRY_LAND_SWIM',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: true,
      isGenuineZ1Recovery: false,
      rpeTarget: 'Easy',
      hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
      estDurationMin: 40,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min arm swings and easy spin'],
      blocks: bulletsToBlocks('Workout', tueNoPoolBullets),
      coachBullets: tueNoPoolBullets,
      cooldown: ['5 min shoulder and calf stretch'],
      safetyReminders: ['Never practice breath-holds on dry land or alone in water.'],
    });
  } else {
    const tueSwimReps = weekNumber === 1 ? 6 : weekNumber === 2 ? 7 : 8;
    const tueSwimBullets = [
      `Main Swim: ${tueSwimReps} × 50m easy freestyle or Combat Side Stroke (CSS) — take 45–60s rest between laps so form stays smooth`,
      'Water Confidence: 10 min relaxed rhythmic breathing (bobs), streamlined push-offs/glides, and easy treading',
      'Focus Cue: Exhale steadily underwater and stay relaxed—never rush your stroke or hold your breath until you panic',
    ];
    days.push({
      id: `w${weekNumber}-d2`,
      weekNumber,
      dayNumber: 2,
      dayLabel: 'Tuesday',
      title: 'Tuesday – Swim & Water Confidence',
      category: 'SWIM_TECH',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: true,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: false,
      rpeTarget: 'Easy-Moderate',
      hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
      estDurationMin: 40,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min shoulder circles + 100m super-easy warm-up swim'],
      blocks: bulletsToBlocks('Workout', tueSwimBullets),
      coachBullets: tueSwimBullets,
      cooldown: ['50m easy backstroke/freestyle cool-down'],
      safetyReminders: ['Always swim with a lifeguard or buddy watching. Never hyperventilate.'],
    });
  }

  // WEDNESDAY – Easy Recovery Run & Core (swapped to Bike/Elliptical if BMI >27.5 adiposity, Age 35+, or Prior Injury)
  const wedCardioBullet = lowImpactProtected
    ? `Low-Impact Cardio: ${25 + (weekNumber - 1) * 3} min easy stationary bike or elliptical at a conversational pace (protects shins, knees, and tendons)`
    : `Easy Run: ${weekNumber === 1 ? '20–25' : '25–30'} min easy conversational run (~${easyPaceMin}–${easyPaceMax}/mi — slow enough to talk in full sentences)`;
  const wedBullets = [
    wedCardioBullet,
    'Core Circuit (3 rounds, 60s rest): 1-minute plank, 20 four-count flutter kicks, and 15 V-ups',
    'Cool-Down: 5–10 min calf, hip flexor, and hamstring stretching',
  ];

  days.push({
    id: `w${weekNumber}-d3`,
    weekNumber,
    dayNumber: 3,
    dayLabel: 'Wednesday',
    title: lowImpactProtected
      ? 'Wednesday – Easy Bike/Elliptical & Core'
      : 'Wednesday – Easy Recovery Run & Core',
    category: lowImpactProtected ? 'Z1_RECOVERY' : 'RUN_Z2',
    isHardDay: false,
    isRunImpactDay: !lowImpactProtected,
    hasStrengthBlock: false,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: lowImpactProtected,
    rpeTarget: 'Easy',
    hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
    estDurationMin: 40,
    runMiles: wedEasyMiles,
    runZ2Miles: wedEasyMiles,
    runZ4Miles: 0,
    warmup: ['5 min brisk walk and leg swings'],
    blocks: bulletsToBlocks('Workout', wedBullets),
    coachBullets: wedBullets,
    cooldown: ['5 min easy walk + static stretch'],
    safetyReminders: [],
  });

  // THURSDAY – Calisthenics & Tempo Run
  const thuPullBullet = lowPullups
    ? 'Pull-Ups: 4 sets of 4 band-assisted strict pull-ups + 3 slow 5-second negatives (90s rest)'
    : weekNumber === 3 && inputs.pullups >= 6
      ? 'Pull-Up Pyramid: 1-2-3-4-3-2-1 strict dead-hang reps (45–60s rest between rungs)'
      : 'Pull-Up Pyramid: 1-2-3-2-1 strict dead-hang reps (45–60s rest between rungs)';

  const thuRunBullet = lowImpactProtected
    ? `Tempo Run-Walk: ${thuTempoMiles} miles steady effort (${tempoPaceMin}–${tempoPaceMax}/mi during run segments; walk 60s every 5 min to keep impact smooth)`
    : `Tempo Run: ${thuTempoMiles}-mile steady tempo run at ${tempoPaceMin}–${tempoPaceMax}/mi (comfortably hard, controlled breathing)`;

  const thuBullets = [
    thuPullBullet,
    `Push-Ups: 4 × ${thuPushReps} strict reps (60s rest between sets)`,
    'Sit-Ups: 2 × 1-minute max strict reps (2 min rest between sets)',
    thuRunBullet,
  ];
  const thuBodyweight = [
    lowPullups
      ? 'Pull-Ups (No Gym): 4×6 slow doorway/table inverted rows + 3 slow 5-second negatives'
      : 'Pull-Up Pyramid (No Gym): 1-2-3-2-1 strict reps on park bar or 4×10 slow inverted rows',
    `Push-Ups: 4 × ${thuPushReps} strict reps (60s rest)`,
    'Sit-Ups: 2 × 1-minute max strict reps (2 min rest)',
    thuRunBullet,
  ];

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
    rpeTarget: 'Moderate-Hard',
    hrZoneTarget: `Z3–Z4 ${z4Zone.minBpm}–${z4Zone.maxBpm} bpm`,
    estDurationMin: 50,
    runMiles: thuTempoMiles,
    runZ2Miles: round1(thuTempoMiles * 0.5),
    runZ4Miles: round1(thuTempoMiles * 0.5),
    warmup: ['5–10 min dynamic warm-up + arm/shoulder prep'],
    blocks: bulletsToBlocks('Workout', thuBullets, thuBodyweight),
    coachBullets: thuBullets,
    bodyweightBullets: thuBodyweight,
    cooldown: ['5 min walk + lower-leg and chest stretches'],
    safetyReminders: inputs.priorInjury12m
      ? ['Include 2×8 slow single-leg split squats before stretching to protect knee/hip symmetry.']
      : [],
  });

  // FRIDAY – Swim Technique & Distance (or Core/Mobility for SERE/EOD; Dry-Land for 0 Pool Days)
  if (!hasWater) {
    const friNonWaterBullets = [
      'Core Endurance: 3 rounds of 1-min side planks (30s/side), 20 bird-dogs, and 20 glute bridges',
      'Mobility & Recovery: 15 min full-body stretching (hips, hamstrings, calves, shoulders)',
      'Optional Easy Flush: 20 min brisk walk or easy spin to keep legs fresh for Saturday',
    ];
    days.push({
      id: `w${weekNumber}-d5`,
      weekNumber,
      dayNumber: 5,
      dayLabel: 'Friday',
      title: 'Friday – Core & Mobility',
      category: 'Z1_RECOVERY',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: true,
      rpeTarget: 'Easy',
      hrZoneTarget: `Z1 ${z1Zone.minBpm}–${z1Zone.maxBpm} bpm`,
      estDurationMin: 35,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min light movement'],
      blocks: bulletsToBlocks('Workout', friNonWaterBullets),
      coachBullets: friNonWaterBullets,
      cooldown: ['Deep nasal breathing and calf/hamstring stretch'],
      safetyReminders: [],
    });
  } else if (noPool) {
    const friNoPoolBullets = [
      'Dry-Land Swim Prep: 15 min shoulder circles, streamline wall holds, and ankle mobility',
      'Easy Cardio: 25 min easy bike, rower, or brisk walk at conversational effort',
      'Core: 2 rounds of 45s hollow-body hold + 20 slow flutter kicks',
    ];
    days.push({
      id: `w${weekNumber}-d5`,
      weekNumber,
      dayNumber: 5,
      dayLabel: 'Friday',
      title: 'Friday – Swim Mobility & Easy Cardio (No Pool Access)',
      category: 'DRY_LAND_SWIM',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: true,
      isGenuineZ1Recovery: false,
      rpeTarget: 'Easy',
      hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
      estDurationMin: 40,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min shoulder and hip warm-up'],
      blocks: bulletsToBlocks('Workout', friNoPoolBullets),
      coachBullets: friNoPoolBullets,
      cooldown: ['5 min stretching'],
      safetyReminders: ['Secure 25m lap pool access as soon as possible.'],
    });
  } else {
    const friReps = weekNumber === 1 ? 8 : weekNumber === 2 ? 10 : 12;
    const friSwimBullets = [
      'Warm-Up: 100m easy freestyle or CSS swim (stop at each wall if needed)',
      `Main Set: ${friReps} × 25m smooth, long strokes (30–45s rest between lengths — count your strokes and stay streamlined)`,
      'Cool-Down: 50m super-easy swim + 5 min shoulder stretching',
    ];
    days.push({
      id: `w${weekNumber}-d5`,
      weekNumber,
      dayNumber: 5,
      dayLabel: 'Friday',
      title: 'Friday – Swim Technique & Distance',
      category: 'SWIM_TECH',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: true,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: false,
      rpeTarget: 'Easy-Moderate',
      hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
      estDurationMin: 35,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: ['5 min dry-land arm circles before entering pool'],
      blocks: bulletsToBlocks('Workout', friSwimBullets),
      coachBullets: friSwimBullets,
      cooldown: ['50m easy cool-down'],
      safetyReminders: ['Always swim under supervision. Never practice underwater breath-holds alone.'],
    });
  }

  // SATURDAY – Long Easy Run (auto-scaled down to 20-25 min run-walk or low-impact cardio if Age 35+, BMI >27.5, or Prior Injury)
  const satBullets = lowImpactProtected
    ? [
        `Easy Run-Walk (Joint-Safe Scale): ${weekNumber === 1 ? '20' : '25'} min run-walk (2 min easy jog / 1 min brisk walk) OR 30 min low-impact bike/elliptical`,
        'Pacing Rule: Keep effort completely conversational—never race your Saturday endurance session',
        'Recovery: 10 min calf, quad, hip flexor, and hamstring stretching right after',
      ]
    : [
        `Long Easy Run: ${satEasyMiles}-mile easy conversational run (~${easyPaceMin}–${easyPaceMax}/mi)`,
        'Pacing Rule: If you cannot speak in full sentences, slow down—this builds your aerobic engine without beating up your legs',
        'Recovery: 10 min post-run walking cool-down and lower-body stretching',
      ];

  days.push({
    id: `w${weekNumber}-d6`,
    weekNumber,
    dayNumber: 6,
    dayLabel: 'Saturday',
    title: lowImpactProtected
      ? 'Saturday – Easy Run-Walk / Low-Impact Endurance'
      : 'Saturday – Long Easy Run',
    category: 'RUN_Z2',
    isHardDay: false,
    isRunImpactDay: true,
    hasStrengthBlock: false,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Easy',
    hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
    estDurationMin: lowImpactProtected ? 35 : 40,
    runMiles: satEasyMiles,
    runZ2Miles: satEasyMiles,
    runZ4Miles: 0,
    warmup: ['5 min brisk walk + leg swings'],
    blocks: bulletsToBlocks('Workout', satBullets),
    coachBullets: satBullets,
    cooldown: ['10 min stretch + hydrate'],
    safetyReminders: [],
  });

  // SUNDAY – Full Rest
  const sunBullets = [
    'Off day — no hard workouts today.',
    'Stretch tight areas (calves, hips, shoulders), hydrate steadily, and eat full balanced meals.',
    'Aim for 7–9 hours of sleep so you start Monday fresh.',
  ];
  days.push({
    id: `w${weekNumber}-d7`,
    weekNumber,
    dayNumber: 7,
    dayLabel: 'Sunday',
    title: 'Sunday – Full Rest',
    category: 'REST',
    isHardDay: false,
    isRunImpactDay: false,
    hasStrengthBlock: false,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: true,
    rpeTarget: 'Rest',
    hrZoneTarget: 'Off Day',
    estDurationMin: 15,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: [],
    blocks: bulletsToBlocks('Recovery', sunBullets),
    coachBullets: sunBullets,
    cooldown: [],
    safetyReminders: [],
  });

  return finalizeWeekMetrics(weekNumber, days, inputs, assessment);
}

function buildTier23Week(
  weekNumber: 1 | 2 | 3,
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): WeekPlan {
  const { track, biometrics, runSplits, heartRate, tier } = assessment;
  const hasWater = track.hasWaterEvents;
  const noPool = hasWater && inputs.poolDays === 0;
  const isWeightedReady = inputs.pullups >= 11 && inputs.equipment !== 'Bodyweight';

  const z2Zone = heartRate.zones[1];
  const z4Zone = heartRate.zones[3];
  const z1Zone = heartRate.zones[0];

  // Personalized pacing & reps
  const pace800Min = formatSecondsToMMSS(runSplits.interval800MinSec);
  const pace800Max = formatSecondsToMMSS(runSplits.interval800MaxSec);
  const tempoPaceMin = formatSecondsToMMSS(runSplits.mileSec + 20);
  const tempoPaceMax = formatSecondsToMMSS(runSplits.mileSec + 35);
  const easyPaceMin = formatSecondsToMMSS(runSplits.z2EasyMinSecPerMi);
  const easyPaceMax = formatSecondsToMMSS(runSplits.z2EasyMaxSecPerMi);

  const weightedReps = weekNumber === 1 ? 4 : 5;
  const strictSetReps = clamp(Math.round(inputs.pullups * 0.5) + (weekNumber === 3 ? 1 : 0), 4, 9);
  const pullBullet = isWeightedReady
    ? `Pull-Ups: 5 × ${weightedReps} weighted pull-ups (+10–25 lb belt or vest, 2 min rest)`
    : `Pull-Ups: 5 × ${strictSetReps} strict dead-hang reps + 2 slow 5-second negatives on the final set (2 min rest)`;
  const pullBodyweight = `Pull-Ups (No Gym): 5 × ${strictSetReps} strict dead-hang reps with a slow 3-second lower (90s rest)`;

  const pushEmomReps = clamp(Math.round(inputs.pushups * 0.17) + (weekNumber === 3 ? 1 : 0), 8, 15);
  const situpPaceTarget = clamp(Math.round(track.situpsComp / 2), 30, 45);

  const track800Count = weekNumber === 1 ? 3 : 4;
  const tueRunMiles = round1(track800Count * 0.5 + 0.5);
  const thuTempoMin = weekNumber === 1 ? 20 : weekNumber === 2 ? 22 : 25;
  const thuRunMiles = weekNumber === 1 ? 2.8 : weekNumber === 2 ? 2.9 : 3.0;

  // Determine Saturday Run vs Ruck (Tier 3 alternates with 45-60 min 25-35 lb brisk-walk ruck unless gated off)
  const lowBmiRuckCap =
    biometrics.categoryCode === 'UNDERWEIGHT' || biometrics.categoryCode === 'LOW_BMI';
  const ruckLoadStr = lowBmiRuckCap ? '15–20 lb' : tier === 3 ? '25–35 lb' : '20–30 lb';
  const doRuckThisWeek =
    !assessment.ruckingGatedOff &&
    tier === 3 &&
    (weekNumber === 1 || weekNumber === 3);

  const satRunMiles = doRuckThisWeek
    ? 0
    : biometrics.impactCapActive
      ? weekNumber === 1
        ? 2.0
        : 2.2
      : weekNumber === 1
        ? 4.0
        : weekNumber === 2
          ? 4.2
          : 4.4;

  const days: RawDayPlan[] = [];

  // MONDAY – Pull Strength & Push-Up Density
  const monBullets = [
    pullBullet,
    `Push-Ups: 10-minute EMOM — ${pushEmomReps} strict reps at the top of every minute`,
    `Sit-Ups: 3 × 1-minute pace sets (target ~${situpPaceTarget} clean reps/min, 60s rest)`,
    ...(inputs.priorInjury12m
      ? ['Lower-Body Symmetry: 3 × 8 slow single-leg split squats per leg']
      : []),
  ];
  const monBodyweight = [
    pullBodyweight,
    `Push-Ups: 10-minute EMOM — ${pushEmomReps} strict reps every minute`,
    `Sit-Ups: 3 × 1-minute pace sets (target ~${situpPaceTarget} reps/min, 60s rest)`,
  ];

  days.push({
    id: `w${weekNumber}-d1`,
    weekNumber,
    dayNumber: 1,
    dayLabel: 'Monday',
    title: 'Monday – Pull Strength & Push-Up Density',
    category: 'STRENGTH',
    isHardDay: true,
    isRunImpactDay: false,
    hasStrengthBlock: true,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Moderate-Hard',
    hrZoneTarget: `Strength · Z2–Z3`,
    estDurationMin: 45,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: ['8 min dynamic shoulder/scapula prep + light push-ups'],
    blocks: bulletsToBlocks('Workout', monBullets, monBodyweight),
    coachBullets: monBullets,
    bodyweightBullets: monBodyweight,
    cooldown: ['5 min lat, chest, and forearm stretches'],
    safetyReminders: [],
  });

  // TUESDAY – Track Speed & Maintenance Swim (hide swim for SERE/EOD; dry-land swap for 0 pool days)
  const tueBullets = [
    `Track Intervals: ${track800Count} × 800m at goal pace (${pace800Min}–${pace800Max} per 800m), 2 min easy walk/jog rest`,
    'Cooldown Run: 10-minute easy conversational jog + calf/hamstring stretch',
    ...(hasWater
      ? noPool
        ? [
            'Swim Substitute (0 Pool Days): 15 min shoulder/ankle swim mobility + schedule 25m lap pool access this week',
          ]
        : [
            'Maintenance Swim: 500m smooth Combat Side Stroke (CSS) + supervised 2 × 25m underwaters on 3-min cycles (lifeguard/buddy required)',
          ]
      : ['Mobility & Strides: 10 min hip/ankle mobility and 4 relaxed 50m build-up strides']),
  ];

  days.push({
    id: `w${weekNumber}-d2`,
    weekNumber,
    dayNumber: 2,
    dayLabel: 'Tuesday',
    title: hasWater
      ? noPool
        ? 'Tuesday – Track Speed & Swim Mobility (No Pool)'
        : 'Tuesday – Track Speed & Maintenance Swim'
      : 'Tuesday – Track Speed & Mobility',
    category: 'RUN_INTERVAL',
    isHardDay: true,
    isRunImpactDay: true,
    hasStrengthBlock: false,
    hasSwimBlock: hasWater && !noPool,
    isDryLandSwimSubstitute: noPool,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Hard',
    hrZoneTarget: `Z4 ${z4Zone.minBpm}–${z4Zone.maxBpm} bpm`,
    estDurationMin: hasWater && !noPool ? 65 : 45,
    runMiles: tueRunMiles,
    runZ2Miles: 0.5,
    runZ4Miles: round1(tueRunMiles - 0.5),
    warmup: ['10 min easy jog + leg swings and high knees'],
    blocks: bulletsToBlocks('Workout', tueBullets),
    coachBullets: tueBullets,
    cooldown: ['5 min easy walk + lower-leg stretches'],
    safetyReminders: hasWater
      ? ['Always perform 2×25m underwaters with direct buddy/lifeguard supervision. Never hyperventilate.']
      : [],
  });

  // WEDNESDAY – Pull Strength & Core
  const wedBullets = [
    pullBullet,
    'Core Circuit (3 rounds, 60s rest): 1-minute plank, 25 four-count flutter kicks, and 15 V-ups',
    'Optional Flush: 15–20 min easy bike or brisk walk to keep legs loose without extra running impact',
  ];
  const wedBodyweight = [
    pullBodyweight,
    'Core Circuit (3 rounds, 60s rest): 1-minute plank, 25 four-count flutter kicks, and 15 V-ups',
    'Optional Flush: 15–20 min brisk walk and hip mobility',
  ];

  days.push({
    id: `w${weekNumber}-d3`,
    weekNumber,
    dayNumber: 3,
    dayLabel: 'Wednesday',
    title: 'Wednesday – Pull Strength & Core',
    category: 'STRENGTH',
    isHardDay: false,
    isRunImpactDay: false,
    hasStrengthBlock: true,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Moderate',
    hrZoneTarget: `Z1–Z2 ${z1Zone.minBpm}–${z2Zone.maxBpm} bpm`,
    estDurationMin: 40,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: ['5 min dynamic shoulder & core activation'],
    blocks: bulletsToBlocks('Workout', wedBullets, wedBodyweight),
    coachBullets: wedBullets,
    bodyweightBullets: wedBodyweight,
    cooldown: ['5 min hanging lat stretch and torso mobility'],
    safetyReminders: [],
  });

  // THURSDAY – Tempo Run & Push-Up Density
  const thuBullets = [
    `Tempo Run: 5-min easy warm-up → ${thuTempoMin}-min continuous tempo run at ${tempoPaceMin}–${tempoPaceMax}/mi → 5-min easy cool-down`,
    `Push-Ups: 10-minute EMOM — ${pushEmomReps} strict reps at the top of every minute`,
    'Cooldown: 5–10 min calf, hip flexor, and chest stretches',
  ];

  days.push({
    id: `w${weekNumber}-d4`,
    weekNumber,
    dayNumber: 4,
    dayLabel: 'Thursday',
    title: 'Thursday – Tempo Run & Push-Up Density',
    category: 'STRENGTH_RUN',
    isHardDay: true,
    isRunImpactDay: true,
    hasStrengthBlock: true,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Moderate-Hard',
    hrZoneTarget: `Z3–Z4 ${z4Zone.minBpm}–${z4Zone.maxBpm} bpm`,
    estDurationMin: 50,
    runMiles: thuRunMiles,
    runZ2Miles: 0.75,
    runZ4Miles: round1(Math.max(0.5, thuRunMiles - 0.75)),
    warmup: ['5 min easy warm-up jog + dynamic leg swings'],
    blocks: bulletsToBlocks('Workout', thuBullets, thuBullets),
    coachBullets: thuBullets,
    bodyweightBullets: thuBullets,
    cooldown: ['5 min easy walk + stretch'],
    safetyReminders: [],
  });

  // FRIDAY – Pull Strength & Pipeline Fin Swim (hide swim for SERE/EOD; dry-land swap for 0 pool days)
  const finMeters = weekNumber === 1 ? '1,000m' : weekNumber === 2 ? '1,250m' : '1,500m';
  const friBullets = [
    pullBullet,
    'Sit-Ups: 2 × 2-minute max strict reps (3 min rest between sets)',
    ...(hasWater
      ? noPool
        ? [
            'Swim Substitute (0 Pool Days): 25 min easy bike/rower + 10 min ankle & shoulder mobility',
          ]
        : [
            `Pipeline Fin Swim: ${finMeters} continuous fin swim (CSS or freestyle) at steady, relaxed breathing pace`,
          ]
      : [
          'Core & Grip Finisher: 3 rounds of 45s dead-hang from bar + 20 slow hanging knee raises',
        ]),
  ];
  const friBodyweight = [
    pullBodyweight,
    'Sit-Ups: 2 × 2-minute max strict reps (3 min rest)',
    ...(hasWater
      ? noPool
        ? ['Swim Substitute (0 Pool Days): 25 min brisk walk or bike + shoulder/ankle mobility']
        : [`Pipeline Fin Swim: ${finMeters} continuous fin swim (CSS or freestyle)`]
      : ['Core & Grip Finisher: 3 rounds of 45s dead-hang + 20 lying leg raises']),
  ];

  days.push({
    id: `w${weekNumber}-d5`,
    weekNumber,
    dayNumber: 5,
    dayLabel: 'Friday',
    title: hasWater
      ? noPool
        ? 'Friday – Pull Strength & Swim Mobility (No Pool)'
        : 'Friday – Pull Strength & Pipeline Fin Swim'
      : 'Friday – Pull Strength & Core Endurance',
    category: hasWater && !noPool ? 'SWIM_TECH' : 'STRENGTH',
    isHardDay: false,
    isRunImpactDay: false,
    hasStrengthBlock: true,
    hasSwimBlock: hasWater && !noPool,
    isDryLandSwimSubstitute: noPool,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Moderate',
    hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
    estDurationMin: hasWater && !noPool ? 60 : 40,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: ['5 min dynamic shoulder prep'],
    blocks: bulletsToBlocks('Workout', friBullets, friBodyweight),
    coachBullets: friBullets,
    bodyweightBullets: friBodyweight,
    cooldown: ['5 min shoulder, hip, and calf stretch'],
    safetyReminders: hasWater
      ? ['Use well-fitting fins/booties to prevent blisters; always swim with supervision.']
      : [],
  });

  // SATURDAY – Aerobic Base Run / Ruck Progression
  let satTitle: string;
  let satBullets: string[];
  let satCategory: DayPlan['category'];

  if (doRuckThisWeek) {
    const ruckMins = weekNumber === 1 ? 45 : 60;
    satTitle = 'Saturday – Pipeline Ruck Progression';
    satCategory = 'RUCK_DURABILITY';
    satBullets = [
      `Brisk-Walk Ruck: ${ruckMins} min brisk walk with ${ruckLoadStr} pack (~15:00/mi pace) — keep weight high and tight to your back`,
      'Strict Ruck Rule: NEVER run or jog with a ruck; use short, quick walking steps to protect knees and shins',
      'Footwear & Fuel: Wear broken-in boots/socks, sip water every 15–20 min, and stretch calves afterward',
    ];
  } else if (biometrics.impactCapActive) {
    satTitle = 'Saturday – Low-Impact Aerobic Endurance';
    satCategory = 'RUN_Z2';
    satBullets = [
      'Aerobic Base (Joint-Safe): 25 min easy run-walk (3 min easy jog / 1 min walk) + 20 min easy bike or elliptical',
      'Pacing Rule: Keep breathing conversational the entire time—no rucking until impact cap clears',
      'Cooldown: 10 min calf, quad, and hamstring stretching',
    ];
  } else {
    satTitle = 'Saturday – Aerobic Base Run';
    satCategory = 'RUN_Z2';
    satBullets = [
      `Easy Aerobic Run: ${satRunMiles}-mile easy conversational run (~${easyPaceMin}–${easyPaceMax}/mi)`,
      'Pacing Rule: Hold a smooth pace where you can talk in full sentences—save your speed for Tuesday and Thursday',
      'Cooldown: 10 min easy walking cool-down and lower-body stretching',
    ];
  }

  days.push({
    id: `w${weekNumber}-d6`,
    weekNumber,
    dayNumber: 6,
    dayLabel: 'Saturday',
    title: satTitle,
    category: satCategory,
    isHardDay: false,
    isRunImpactDay: true,
    hasStrengthBlock: false,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: false,
    rpeTarget: 'Easy-Moderate',
    hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
    estDurationMin: doRuckThisWeek ? 60 : 45,
    runMiles: satRunMiles,
    runZ2Miles: satRunMiles,
    runZ4Miles: 0,
    warmup: ['5 min brisk walk + dynamic leg and ankle prep'],
    blocks: bulletsToBlocks('Workout', satBullets),
    coachBullets: satBullets,
    cooldown: ['10 min stretch + hydrate'],
    safetyReminders: doRuckThisWeek
      ? ['Do NOT run with a rucksack. Stop if sharp shin, foot, or knee pain appears.']
      : [],
  });

  // SUNDAY – Full Rest
  const sunBullets = [
    'Off day — full rest and recovery.',
    'Stretch calves, hips, and shoulders, hydrate well, and eat full whole-food meals.',
    'Aim for 7–9 hours of sleep to lock in your weekly gains.',
  ];
  days.push({
    id: `w${weekNumber}-d7`,
    weekNumber,
    dayNumber: 7,
    dayLabel: 'Sunday',
    title: 'Sunday – Full Rest',
    category: 'REST',
    isHardDay: false,
    isRunImpactDay: false,
    hasStrengthBlock: false,
    hasSwimBlock: false,
    isDryLandSwimSubstitute: false,
    isGenuineZ1Recovery: true,
    rpeTarget: 'Rest',
    hrZoneTarget: 'Off Day',
    estDurationMin: 15,
    runMiles: 0,
    runZ2Miles: 0,
    runZ4Miles: 0,
    warmup: [],
    blocks: bulletsToBlocks('Recovery', sunBullets),
    coachBullets: sunBullets,
    cooldown: [],
    safetyReminders: [],
  });

  return finalizeWeekMetrics(weekNumber, days, inputs, assessment);
}

function buildWeek4Deload(
  inputs: CandidateInputs,
  assessment: AssessmentResult,
  baselineWeek3Miles: number,
): WeekPlan {
  const { track, heartRate, runSplits } = assessment;
  const hasWater = track.hasWaterEvents;
  const noPool = hasWater && inputs.poolDays === 0;
  const isDft = inputs.mode === 'DFT';
  const z2Zone = heartRate.zones[1];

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
    `Timed Run: ${mockRunDist}-mile all-out timed run (Cutoff: ${formatSecondsToMMSS(track.runMinSec)} | Comp: ${formatSecondsToMMSS(track.runCompSec)})`,
    ...(hasWater && !isDft
      ? noPool
        ? [
            'Water Events (Pending Pool Access): Once you have a 25m pool + lifeguard, add the 30-min rest → 2×25m Underwater (3-min cycles) → Surface Swim',
          ]
        : [
            `Water Events (After 30-min Rest): Supervised 2×25m Underwaters (3-min cycles) → ${track.swimDistanceMeters}m Timed Swim (Cutoff: ${formatSecondsToMMSS(track.swimMinSec ?? 900)} | Comp: ${formatSecondsToMMSS(track.swimCompSec ?? 660)})`,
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
      rpeTarget: 'Light',
      hrZoneTarget: `Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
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
      rpeTarget: 'Light',
      hrZoneTarget: `Z1–Z2 ${z2Zone.minBpm}–${z2Zone.maxBpm} bpm`,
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
    {
      id: 'w4-d3',
      weekNumber: 4,
      dayNumber: 3,
      dayLabel: 'Wednesday',
      title: 'Wednesday – Full Rest (48-Hour Taper)',
      category: 'REST',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: true,
      rpeTarget: 'Rest',
      hrZoneTarget: 'Off Day',
      estDurationMin: 15,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: [],
      blocks: bulletsToBlocks('Recovery', wedBullets),
      coachBullets: wedBullets,
      cooldown: [],
      safetyReminders: [],
    },
    {
      id: 'w4-d4',
      weekNumber: 4,
      dayNumber: 4,
      dayLabel: 'Thursday',
      title: 'Thursday – Full Rest (48-Hour Taper)',
      category: 'REST',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: true,
      rpeTarget: 'Rest',
      hrZoneTarget: 'Off Day',
      estDurationMin: 15,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: [],
      blocks: bulletsToBlocks('Recovery', thuBullets),
      coachBullets: thuBullets,
      cooldown: [],
      safetyReminders: [],
    },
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
      rpeTarget: 'Max Test Effort',
      hrZoneTarget: `Test Effort`,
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
      rpeTarget: 'Very Easy',
      hrZoneTarget: 'Easy Walk',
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
    {
      id: 'w4-d7',
      weekNumber: 4,
      dayNumber: 7,
      dayLabel: 'Sunday',
      title: 'Sunday – Full Rest',
      category: 'REST',
      isHardDay: false,
      isRunImpactDay: false,
      hasStrengthBlock: false,
      hasSwimBlock: false,
      isDryLandSwimSubstitute: false,
      isGenuineZ1Recovery: true,
      rpeTarget: 'Rest',
      hrZoneTarget: 'Off Day',
      estDurationMin: 15,
      runMiles: 0,
      runZ2Miles: 0,
      runZ4Miles: 0,
      warmup: [],
      blocks: bulletsToBlocks('Recovery', sunBullets),
      coachBullets: sunBullets,
      cooldown: [],
      safetyReminders: [],
    },
  ];

  const days: DayPlan[] = rawDays.map((day) => ({
    ...day,
    fullProtocol: buildDayFullProtocol(day, inputs, assessment),
  }));

  const totalRunMiles = round1(days.reduce((sum, d) => sum + d.runMiles, 0));
  const totalZ2 = round1(days.reduce((sum, d) => sum + d.runZ2Miles, 0));
  const totalZ4 = round1(days.reduce((sum, d) => sum + d.runZ4Miles, 0));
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

function parseBulletToProtocolItem(
  bullet: string,
  day: RawDayPlan,
  assessment: AssessmentResult,
): ProtocolSetDetail {
  const [z1, z2, z3, z4, z5] = assessment.heartRate.zones;
  const colonIdx = bullet.indexOf(':');
  const label =
    colonIdx > 0 && colonIdx <= 38 ? bullet.slice(0, colonIdx).trim() : 'Session Directive';
  const prescription =
    colonIdx > 0 && colonIdx <= 38 ? bullet.slice(colonIdx + 1).trim() : bullet;
  const lower = `${label} ${prescription}`.toLowerCase();

  if (day.category === 'MOCK_IFT') {
    if (lower.includes('calisthenics') || lower.includes('pull-up')) {
      return {
        label,
        prescription,
        effortCue: 'RPE 9.5–10 · 0 RIR (Max Strict Standard Reps)',
        notes: 'Strict AETC Form 1035 ROM — zero kipping, full lockout, exact rest clock.',
      };
    }
    if (lower.includes('timed run')) {
      return {
        label,
        prescription,
        effortCue: `Z4–Z5 · ${z4.minBpm}–${z5.maxBpm} bpm · RPE 9.5–10`,
        notes: 'Negative-split first 400m slightly controlled, then hold target cutoff pace.',
      };
    }
    if (lower.includes('water events')) {
      return {
        label,
        prescription,
        effortCue: `Z3–Z4 · ${z3.minBpm}–${z4.maxBpm} bpm · RPE 8–9`,
        notes: 'Strict 30-min rest before water. Lifeguard/buddy required for 2×25m underwaters.',
      };
    }
    return {
      label,
      prescription,
      effortCue: `Z1 · ${z1.minBpm}–${z1.maxBpm} bpm · RPE 3–4`,
    };
  }

  if (day.category === 'REST') {
    return {
      label,
      prescription,
      effortCue: 'Off Day · RPE 1–3 (Parasympathetic Recovery)',
    };
  }

  if (day.category === 'DELOAD_TUNEUP') {
    if (lower.includes('calisthenics')) {
      return {
        label,
        prescription,
        effortCue: 'RPE 5–6 · 4–5 RIR (Crisp Taper Volume)',
        notes: 'Stop well short of muscular fatigue to maximize Friday freshness.',
      };
    }
    if (lower.includes('400m') || lower.includes('shakeout')) {
      return {
        label,
        prescription,
        effortCue: `Z2–Z3 · ${z2.minBpm}–${z3.maxBpm} bpm · RPE 5–6`,
      };
    }
    if (lower.includes('swim') || lower.includes('cardio')) {
      return {
        label,
        prescription,
        effortCue: `Z1–Z2 · ${z1.minBpm}–${z2.maxBpm} bpm · RPE 4–5`,
      };
    }
    return {
      label,
      prescription,
      effortCue: `Z1 · ${z1.minBpm}–${z1.maxBpm} bpm · RPE 3–4`,
    };
  }

  if (lower.includes('pull-up') || lower.includes('weighted pull')) {
    return {
      label,
      prescription,
      effortCue: 'RPE 7–8 · 2–3 RIR (Strict Dead-Hang)',
      notes: 'Full elbow lockout at bottom, chin clearly over bar, controlled eccentric lower.',
    };
  }
  if (lower.includes('push-up')) {
    return {
      label,
      prescription,
      effortCue: 'RPE 7–8 · 2–3 RIR (EMOM / Density Pacing)',
      notes: 'Rigid plank line, elbows to 90° bottom, full lockout at top.',
    };
  }
  if (lower.includes('sit-up')) {
    return {
      label,
      prescription,
      effortCue: 'RPE 7–8 · 2–3 RIR (Cadence Control)',
      notes: 'Shoulder blades touch mat on descent; elbows touch knees/thighs on ascent.',
    };
  }
  if (lower.includes('lower-body symmetry') || lower.includes('split squat')) {
    return {
      label,
      prescription,
      effortCue: 'RPE 6–7 · 3 RIR (Controlled 3s Eccentric)',
    };
  }
  if (lower.includes('core') || lower.includes('grip')) {
    return {
      label,
      prescription,
      effortCue: 'RPE 6–7 · 3–4 RIR (Braced Posture)',
    };
  }
  if (
    lower.includes('track interval') ||
    lower.includes('400m') ||
    lower.includes('800m') ||
    lower.includes('run-walk interval')
  ) {
    return {
      label,
      prescription,
      effortCue: `Z4 · ${z4.minBpm}–${z4.maxBpm} bpm · RPE 8–9 (1–2 Words)`,
      notes: 'Hit target lap split consistently—do not sprint rep 1 and fade on final reps.',
    };
  }
  if (lower.includes('tempo run')) {
    return {
      label,
      prescription,
      effortCue: `Z3–Z4 · ${z3.minBpm}–${z4.maxBpm} bpm · RPE 7–8 (1–2 Short Sentences)`,
    };
  }
  if (lower.includes('ruck')) {
    return {
      label,
      prescription,
      effortCue: `Z2–Z3 · ${z2.minBpm}–${z3.maxBpm} bpm · RPE 5–7 (Brisk Walk Only)`,
      notes: 'Short rapid stride, weight high & tight, NEVER run or jog with a rucksack.',
    };
  }
  if (lower.includes('fin swim') || lower.includes('maintenance swim') || lower.includes('main swim') || lower.includes('main set') || lower.includes('water confidence')) {
    return {
      label,
      prescription,
      effortCue: `Z2 · ${z2.minBpm}–${z2.maxBpm} bpm · RPE 5–6 (Relaxed Exhale)`,
      notes: 'Prioritize streamline glide length and calm nasal/oral exhale underwater.',
    };
  }
  if (
    lower.includes('easy run') ||
    lower.includes('long easy run') ||
    lower.includes('aerobic base') ||
    lower.includes('easy aerobic') ||
    lower.includes('cooldown run')
  ) {
    return {
      label,
      prescription,
      effortCue: `Z2 · ${z2.minBpm}–${z2.maxBpm} bpm · RPE 5–6 (Conversational)`,
    };
  }
  if (
    lower.includes('low-impact cardio') ||
    lower.includes('easy cardio') ||
    lower.includes('easy bike') ||
    lower.includes('optional flush') ||
    lower.includes('recovery flush') ||
    lower.includes('swim substitute')
  ) {
    return {
      label,
      prescription,
      effortCue: `Z1–Z2 · ${z1.minBpm}–${z2.maxBpm} bpm · RPE 4–5 (Normal Talking)`,
    };
  }
  if (lower.includes('mobility') || lower.includes('stretch') || lower.includes('cool-down') || lower.includes('cooldown') || lower.includes('warm-up')) {
    return {
      label,
      prescription,
      effortCue: `Z1 · ${z1.minBpm}–${z1.maxBpm} bpm · RPE 3–4 (Mobility & Recovery)`,
    };
  }

  return {
    label,
    prescription,
    effortCue: `Execution Standard · ${day.hrZoneTarget}`,
  };
}

function buildDayFullProtocol(
  day: RawDayPlan,
  inputs: CandidateInputs,
  assessment: AssessmentResult,
): DayFullProtocol {
  const [z1, z2, z3, z4, z5] = assessment.heartRate.zones;
  const hrMax = assessment.heartRate.hrMax;
  const warmupMeta = getSwtwWarmupMeta(day.category);

  let sessionIntent = '';
  let energySystem = '';
  let hrZoneDetail = '';
  let rpeRirDetail = '';

  switch (day.category) {
    case 'STRENGTH_RUN': {
      const isTrackIntervals = day.dayNumber === 1 && assessment.tier === 1;
      sessionIntent = isTrackIntervals
        ? 'Build strict dead-hang pulling/calisthenics patterns paired with goal-pace 400m track economy.'
        : 'Develop sustained upper-body calisthenics stamina alongside controlled threshold tempo running.';
      energySystem = isTrackIntervals
        ? 'Anaerobic Glycolytic (400m Track / Calisthenics Density) + Aerobic Recovery'
        : 'Aerobic Threshold / Lactate Clearance (Tempo Run) + Muscular Endurance';
      hrZoneDetail = isTrackIntervals
        ? `Intervals: Z4 · ${z4.minBpm}–${z4.maxBpm} bpm (80–90% Tanaka HRmax ${hrMax} bpm)`
        : `Tempo: Z3–Z4 · ${z3.minBpm}–${z4.maxBpm} bpm (70–90% Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = isTrackIntervals
        ? 'Calisthenics: RPE 7–8 (2–3 RIR) · 400m Run: RPE 8–9 (1–2 Words Talk Test)'
        : 'Calisthenics: RPE 7–8 (2–3 RIR) · Tempo Run: RPE 7–8 (1–2 Short Sentences)';
      break;
    }
    case 'STRENGTH':
      sessionIntent =
        'Build strict dead-hang pulling force, shoulder girdle durability, and high-density calisthenics output.';
      energySystem = 'Phosphagen / ATP-PC (Primary Pulls) & Anaerobic Glycolytic (EMOM / Core)';
      hrZoneDetail = `Strength / Rest: Z1–Z2 · ${z1.minBpm}–${z2.maxBpm} bpm (Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'Primary Strength/Pulls: RPE 7–8 (2–3 RIR) · EMOM/Core: RPE 6–8 (2–4 RIR)';
      break;
    case 'RUN_INTERVAL':
      sessionIntent =
        'Raise VO2max running velocity, 800m IFT split pacing precision, and neuromuscular stride efficiency.';
      energySystem = 'Anaerobic Threshold / VO2max Glycolytic Intervals (80–90% HRmax)';
      hrZoneDetail = `Work: Z4 · ${z4.minBpm}–${z4.maxBpm} bpm · Jog/Swim: Z2 · ${z2.minBpm}–${z2.maxBpm} bpm (HRmax ${hrMax})`;
      rpeRirDetail = '800m Repeats: RPE 8–9 (1–2 Words) · Cooldown / Swim: RPE 5–6 (Conversational)';
      break;
    case 'RUN_Z2':
      sessionIntent =
        'Expand aerobic mitochondrial base, capillary density, and lower-limb tissue tolerance without excess mechanical fatigue.';
      energySystem = 'Aerobic Capacity / Oxidative Base (60–70% Tanaka HRmax — Polarized 80/20)';
      hrZoneDetail = `Z2 · ${z2.minBpm}–${z2.maxBpm} bpm (60–70% Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'Run/Endurance: RPE 5–6 (Full-Sentence Conversational) · Core: RPE 6–7 (3–4 RIR)';
      break;
    case 'SWIM_TECH':
      sessionIntent =
        'Refine stroke-length efficiency, rhythmic bilateral breathing, and continuous aquatic endurance under supervision.';
      energySystem = 'Aerobic Oxidative Aquatic Conditioning (+ Pulling Strength if paired)';
      hrZoneDetail = `Swim: Z2 · ${z2.minBpm}–${z2.maxBpm} bpm (Tanaka HRmax ${hrMax} bpm — calm breathing)`;
      rpeRirDetail = day.hasStrengthBlock
        ? 'Pulls/Sit-Ups: RPE 7–8 (2–3 RIR) · Swim: RPE 5–6 (Controlled Rhythmic Exhale)'
        : 'Swim & Water Confidence: RPE 5–6 (Controlled Rhythmic Exhale, Zero Panic)';
      break;
    case 'DRY_LAND_SWIM':
      sessionIntent =
        'Preserve aerobic capacity and overhead swim shoulder/ankle mobility while securing 2×/wk 25m lap pool access.';
      energySystem = 'Aerobic Oxidative Cross-Training (Low Impact) + Aquatic Mobility';
      hrZoneDetail = `Z2 · ${z2.minBpm}–${z2.maxBpm} bpm (60–70% Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'Cardio: RPE 5–6 (Conversational) · Core/Mobility: RPE 5–6 (4–5 RIR)';
      break;
    case 'RUCK_DURABILITY':
      sessionIntent =
        'Condition pipeline load-carriage posture, foot/ankle connective tissue, and brisk 15:00/mi walking efficiency.';
      energySystem = 'Aerobic Endurance / Sustained Load-Carriage Oxidative System';
      hrZoneDetail = `Z2–Z3 · ${z2.minBpm}–${z3.maxBpm} bpm (60–80% Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'Brisk Ruck: RPE 5–7 (Conversational to Short Sentences · Zero Running)';
      break;
    case 'Z1_RECOVERY':
      sessionIntent =
        'Accelerate active venous return, joint range of motion, and autonomic recovery with zero skeletal impact stress.';
      energySystem = 'Active Recovery / Low-Intensity Aerobic Oxidative (50–65% HRmax)';
      hrZoneDetail = `Z1 · ${z1.minBpm}–${z1.maxBpm} bpm (cap <= ${z2.maxBpm} bpm · Tanaka HRmax ${hrMax})`;
      rpeRirDetail = 'Active Flush: RPE 4–5 (Normal Talking) · Core/Mobility: RPE 5–6 (4–5 RIR)';
      break;
    case 'DELOAD_TUNEUP':
      sessionIntent =
        'Flush accumulated mesocycle fatigue (~40–50% volume taper) while preserving crisp neuromuscular snap for Friday Mock IFT.';
      energySystem = 'Neuromuscular Sharpening & Taper Supercompensation';
      hrZoneDetail = `Z1–Z2 · ${z1.minBpm}–${z2.maxBpm} bpm (Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'Calisthenics: RPE 5–6 (4–5 RIR — Zero Failure) · Cardio/Swim: RPE 4–5 (Easy)';
      break;
    case 'MOCK_IFT':
      sessionIntent =
        'Validate 4-week readiness gains under exact AETC Form 1035 test sequence, movement standards, and official rest clocks.';
      energySystem = 'Full-Spectrum Test Output — Calisthenics Stamina, VO2max Run & Aquatic Capacity';
      hrZoneDetail = `Run/Test Peak: Z4–Z5 · ${z4.minBpm}–${z5.maxBpm} bpm (80–100% Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'Timed Test Events: RPE 9.5–10 (0 RIR All-Out Standard Execution)';
      break;
    case 'REST':
    default:
      sessionIntent =
        'Complete physiological supercompensation, muscle glycogen replenishment, and bone/tendon remodeling.';
      energySystem = 'Parasympathetic Recovery & Connective-Tissue Repair';
      hrZoneDetail = `Resting HR · Complete Off Day (Tanaka HRmax ${hrMax} bpm)`;
      rpeRirDetail = 'RPE 1–3 (No Effort) · Hydration, Full Meals & 7–9 Hours Sleep';
      break;
  }

  const coachingCues: string[] = [];

  if (day.isRunImpactDay || day.category === 'RUCK_DURABILITY') {
    coachingCues.push(
      'Load Progression Guardrail: Cap single-run distance increases <= +10% per 30 days and 2-week running volume <= +30% to prevent tibial/bone-stress injury.',
    );
  }

  if (inputs.age >= 35 && day.category !== 'REST') {
    coachingCues.push(
      'Age 35+ Tendon & Recovery Cue: Extend dynamic warm-up to 12–15 min, use controlled 3-second eccentrics on pulling/lower-body reps, and keep impact days non-consecutive.',
    );
  }

  if (inputs.sex === 'F') {
    coachingCues.push(
      'Female Athlete & REDs Guardrail: Maintain strict dead-hang pulling frequency 3×/wk (form before load) and fuel ~45 kcal/kg FFM/day with 1.6–2.0 g/kg protein, calcium, iron, and Vitamin D.',
    );
  }

  if (assessment.biometrics.categoryCode === 'HIGH_BMI_ADIPOSITY') {
    coachingCues.push(
      'High-BMI Joint Protection: Keep running on non-consecutive days, substitute low-impact bike/elliptical/swim for extra aerobic volume, and keep rucking gated off until impact cap clears.',
    );
  } else if (
    assessment.biometrics.categoryCode === 'UNDERWEIGHT' ||
    assessment.biometrics.categoryCode === 'LOW_BMI'
  ) {
    coachingCues.push(
      'Low-BMI Fueling & Ruck Cap: Maintain a +300–400 kcal/day whole-food surplus (1.6–2.0 g/kg protein) and cap any ruck load strictly at <= 20 lb.',
    );
  }

  if (inputs.priorInjury12m && day.category !== 'REST') {
    coachingCues.push(
      'Prior 12-Month Injury Protocol: Respect the 16-week protective ramp, keep unilateral lower-body symmetry work strict, and stop immediately if localized pain reaches >= 3/10 or alters gait.',
    );
  }

  if (day.isDryLandSwimSubstitute) {
    coachingCues.push(
      'Pool Access Priority: Lock in 2×/wk supervised 25m lap pool access before attempting timed 500m/1500m swims or supervised 2×25m underwaters.',
    );
  }

  return {
    sessionIntent,
    energySystem,
    hrZoneDetail,
    rpeRirDetail,
    swtwWarmupType: warmupMeta.type,
    swtwWarmupLabel: warmupMeta.label,
    protocolItems: day.coachBullets.map((b) => parseBulletToProtocolItem(b, day, assessment)),
    bodyweightProtocolItems: day.bodyweightBullets
      ? day.bodyweightBullets.map((b) => parseBulletToProtocolItem(b, day, assessment))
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
  const days: DayPlan[] = rawDays.map((day) => ({
    ...day,
    fullProtocol: buildDayFullProtocol(day, inputs, assessment),
  }));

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

  const w1 =
    assessment.tier === 1
      ? buildTier1Week(1, inputs, assessment)
      : buildTier23Week(1, inputs, assessment);
  const w2 =
    assessment.tier === 1
      ? buildTier1Week(2, inputs, assessment)
      : buildTier23Week(2, inputs, assessment);
  const w3 =
    assessment.tier === 1
      ? buildTier1Week(3, inputs, assessment)
      : buildTier23Week(3, inputs, assessment);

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
  viewMode: PlanViewMode = 'focused',
): string {
  const week =
    plan.weeks.find((w) => w.weekNumber === selectedWeekNumber) ?? plan.weeks[0];

  const isFullProtocol = viewMode === 'full_protocol';

  const lines: string[] = [
    isFullProtocol
      ? 'AFSW IFT & DFT READINESS PLANNER — FULL PROTOCOL BRIEF'
      : 'AFSW IFT & DFT READINESS PLANNER — TRAINING SUMMARY',
    `Track: ${assessment.track.label} (${inputs.mode} Mode)`,
    `Plan Level: ${assessment.tierLabel} (${plan.phase})`,
    `View Mode: ${isFullProtocol ? 'Full Protocol (HR Zones, RPE/RIR, SWTW Warm-Ups & Guardrails)' : 'Focused (Track-Ready Daily Bullets)'}`,
  ];

  if (isFullProtocol) {
    lines.push(
      `Tanaka HRmax: ${assessment.heartRate.hrMax} bpm | Week ${week.weekNumber} Run Volume: ${week.totalRunMiles} mi (${week.z2RunPct}% Z2 / ${week.z4RunPct}% Z4)`,
      `Progression Guardrails: Single-Run ${week.singleRunCapCheck} | 2-Wk Volume ${week.twoWeekVolumeCapCheck}`,
    );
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
    if (!isFullProtocol) {
      lines.push(`${day.title}`);
      for (const bullet of day.coachBullets) {
        lines.push(`  • ${bullet}`);
      }
    } else {
      const fp = day.fullProtocol;
      lines.push(`${day.title} (~${day.estDurationMin} min)`);
      lines.push(`  Intent: ${fp.sessionIntent}`);
      lines.push(`  Energy System: ${fp.energySystem}`);
      lines.push(`  HR Target: ${fp.hrZoneDetail}`);
      lines.push(`  RPE / RIR: ${fp.rpeRirDetail}`);
      if (day.category !== 'REST') {
        lines.push(`  Prescribed Warm-Up: ${fp.swtwWarmupLabel}`);
      }
      for (const item of fp.protocolItems) {
        lines.push(`  • ${item.label}: ${item.prescription} [${item.effortCue}]`);
      }
      if (day.category !== 'REST') {
        lines.push(
          '  Cool-Down / Regen: SWTW Post-Workout Static Stretches (0:30–1:00 each) & Soft-Tissue Checklist (Manual p. 10)',
        );
      }
      for (const cue of fp.coachingCues) {
        lines.push(`  Guardrail: ${cue}`);
      }
      lines.push('');
    }
  }

  if (week.weekNumber !== 4) {
    lines.push('');
    lines.push('WEEK 4 TAPER & MOCK IFT:');
    lines.push(WEEK4_TAPER_SUMMARY);
  }

  if (assessment.track.hasWaterEvents) {
    lines.push('');
    lines.push(
      'WATER SAFETY REMINDER: Never practice breath-holds or underwater swims alone, and never hyperventilate before submerging.',
    );
  }

  return lines.join('\n');
}
