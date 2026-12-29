import { formatSecondsToMMSS } from '../engine/rulesEngine';
import type { TrackStandard } from '../types/afsw';

export type TimerStageMode = 'countdown' | 'stopwatch';
export type TimerStageCategory = 'work' | 'rest' | 'water';

export interface MockIftStage {
  id: string;
  label: string;
  shortLabel: string;
  mode: TimerStageMode;
  durationSec: number; // >0 for countdown, 0 for stopwatch
  category: TimerStageCategory;
  isWaterStage: boolean;
  targetSummary: string;
  instructions: string;
}

/**
 * Builds the exact official AETC Form 1035 Mock IFT sequence & rest intervals
 * for the selected track. Automatically skips the 30-min rest and all water
 * stages for land-only tracks (SERE / EOD).
 */
export function buildMockIftStages(track: TrackStandard): MockIftStage[] {
  const pullupSec = track.pullupsTimeLimitMin * 60;
  const runDistanceLabel = track.runDistanceMiles === 3.0 ? '3-Mile' : '1.5-Mile';

  const stages: MockIftStage[] = [
    {
      id: 'pullups',
      label: `Pull-Ups (${track.pullupsTimeLimitMin}:00 Max)`,
      shortLabel: 'Pull-Ups',
      mode: 'countdown',
      durationSec: pullupSec,
      category: 'work',
      isWaterStage: false,
      targetSummary: `Min ${track.pullupsMin} · Comp ${track.pullupsComp}`,
      instructions:
        'Dead-hang start, chin clearly over the bar on every rep, full arm lockout at bottom. Zero kipping or swinging.',
    },
    {
      id: 'rest-pullups',
      label: 'Rest — Pull-Ups to Sit-Ups (2:00)',
      shortLabel: '2:00 Rest',
      mode: 'countdown',
      durationSec: 120,
      category: 'rest',
      isWaterStage: false,
      targetSummary: 'Official 2:00 rest clock',
      instructions:
        'Shake out forearms, hydrate lightly, and get positioned on the mat for sit-ups.',
    },
    {
      id: 'situps',
      label: 'Sit-Ups (2:00 Max)',
      shortLabel: 'Sit-Ups',
      mode: 'countdown',
      durationSec: 120,
      category: 'work',
      isWaterStage: false,
      targetSummary: `Min ${track.situpsMin} · Comp ${track.situpsComp}`,
      instructions:
        'Fingers interlocked behind head or hands cupped behind ears/shoulders per proctor brief (no pulling neck); shoulder blades touch ground and elbows reach vertical/knee plane. Continuous event — no stopping or pauses allowed; lifting hips off the mat or unclasping hands invalidates the repetition.',
    },
    {
      id: 'rest-situps',
      label: 'Rest — Sit-Ups to Push-Ups (2:00)',
      shortLabel: '2:00 Rest',
      mode: 'countdown',
      durationSec: 120,
      category: 'rest',
      isWaterStage: false,
      targetSummary: 'Official 2:00 rest clock',
      instructions:
        'Recover breathing and get into push-up starting position before the buzzer.',
    },
    {
      id: 'pushups',
      label: 'Push-Ups (2:00 Max)',
      shortLabel: 'Push-Ups',
      mode: 'countdown',
      durationSec: 120,
      category: 'work',
      isWaterStage: false,
      targetSummary: `Min ${track.pushupsMin} · Comp ${track.pushupsComp}`,
      instructions:
        'Maintain a rigid plank from head to heels with feet kept together; lower chest until elbows bend to at least 90° and press to full lockout. Rest only in the UP (rigid plank) position without hands or feet leaving the ground. Keep knees off the deck — knees touching the deck terminates the event.',
    },
    {
      id: 'rest-pushups',
      label: 'Rest — Transition to Run (10:00)',
      shortLabel: '10:00 Rest',
      mode: 'countdown',
      durationSec: 600,
      category: 'rest',
      isWaterStage: false,
      targetSummary: 'Official 10:00 transition clock',
      instructions:
        'Lace running shoes, sip water, and jog/shake out legs lightly to the track start line.',
    },
    {
      id: 'run',
      label: `${runDistanceLabel} Run (Stopwatch)`,
      shortLabel: `${track.runDistanceMiles}-Mi Run`,
      mode: 'stopwatch',
      durationSec: 0,
      category: 'work',
      isWaterStage: false,
      targetSummary: `Min ${formatSecondsToMMSS(track.runMinSec)} · Comp ${formatSecondsToMMSS(track.runCompSec)}`,
      instructions:
        'Start the stopwatch at the line and tap "Finish & Next" (or Skip Stage) the moment you cross the finish line.',
    },
  ];

  if (track.hasWaterEvents && track.swimDistanceMeters && track.swimMinSec && track.swimCompSec) {
    stages.push(
      {
        id: 'rest-run',
        label: 'Rest — Transition to Pool (30:00)',
        shortLabel: '30:00 Rest',
        mode: 'countdown',
        durationSec: 1800,
        category: 'rest',
        isWaterStage: false,
        targetSummary: 'Official 30:00 pool transition',
        instructions:
          'Change into swim gear, rehydrate, confirm a lifeguard or alert safety buddy is on deck, and warm up lightly before water events.',
      },
      {
        id: 'uw-1',
        label: '2×25m Underwater — Rep 1 (3:00 Send-Off)',
        shortLabel: 'UW Rep 1',
        mode: 'countdown',
        durationSec: 180,
        category: 'water',
        isWaterStage: true,
        targetSummary: 'Pass / Fail · 3:00 send-off cycle',
        instructions:
          'Submerge and swim 25m underwater with smooth keyhole pull and glide (no surfacing). Use the remainder of the 3:00 clock for calm surface recovery before Rep 2.',
      },
      {
        id: 'uw-2',
        label: '2×25m Underwater — Rep 2 (3:00 Send-Off)',
        shortLabel: 'UW Rep 2',
        mode: 'countdown',
        durationSec: 180,
        category: 'water',
        isWaterStage: true,
        targetSummary: 'Pass / Fail · 3:00 send-off cycle',
        instructions:
          'Complete the second 25m underwater cleanly on the 3:00 send-off. Recover calmly at the wall through the remainder of the cycle before the surface swim.',
      },
      {
        id: 'swim',
        label: `${track.swimDistanceMeters.toLocaleString()}m Surface Swim (Stopwatch)`,
        shortLabel: `${track.swimDistanceMeters.toLocaleString()}m Swim`,
        mode: 'stopwatch',
        durationSec: 0,
        category: 'water',
        isWaterStage: true,
        targetSummary: `Min ${formatSecondsToMMSS(track.swimMinSec)} · Comp ${formatSecondsToMMSS(track.swimCompSec)}`,
        instructions:
          'Freestyle or breaststroke (CSS where permitted). No standing on pool bottom or pulling on lane lines. Tap "Finish Test" when you touch the final wall.',
      },
    );
  }

  return stages;
}
