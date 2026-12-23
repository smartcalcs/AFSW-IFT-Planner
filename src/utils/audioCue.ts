let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  frequencyHz: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequencyHz, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Subtle single Web Audio API beep for stage start (zero external audio files).
 */
export function playStartBeep(muted = false): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 880, 0, 0.14, 0.12);
  } catch {
    // Ignore audio playback errors gracefully
  }
}

/**
 * Subtle double Web Audio API chime for stage finish / transition (zero external audio files).
 */
export function playFinishBeep(muted = false): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 660, 0, 0.14, 0.13);
    playTone(ctx, 990, 0.17, 0.22, 0.14);
  } catch {
    // Ignore audio playback errors gracefully
  }
}
