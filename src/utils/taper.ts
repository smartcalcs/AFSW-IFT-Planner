export interface AutoTaperStatus {
  iftTaperActive: boolean;
  shipZeroInjuryActive: boolean;
  daysUntilIft: number | null;
  daysUntilShip: number | null;
}

export const IFT_TAPER_BANNER_TEXT =
  '48-Hour IFT Taper Active — Take two full days off from pull-ups, hard runs, and hard swims to peak for test day.';

export const SHIP_ZERO_INJURY_BANNER_TEXT =
  'Zero-Injury Rule Active (Final 14 Days) — Drop all rucking and weighted pull-ups. Cut run and swim volume by 40–50% and keep only short, sharp bodyweight sets so you ship healthy.';

function parseLocalDate(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

function getLocalMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getDaysUntilIsoDate(
  isoDate: string,
  today: Date = new Date(),
): number | null {
  const target = parseLocalDate(isoDate);
  if (!target) return null;
  const startToday = getLocalMidnight(today);
  const diffMs = target.getTime() - startToday.getTime();
  return Math.round(diffMs / 86_400_000);
}

/**
 * Evaluates 48-hour IFT Taper (0–2 days out) and Final-14-Day Zero-Injury Ship Rule (0–14 days out).
 */
export function evaluateAutoTaper(
  nextIftDate: string,
  shipDate: string,
  today: Date = new Date(),
): AutoTaperStatus {
  const daysUntilIft = getDaysUntilIsoDate(nextIftDate, today);
  const daysUntilShip = getDaysUntilIsoDate(shipDate, today);

  const iftTaperActive =
    daysUntilIft !== null && daysUntilIft >= 0 && daysUntilIft <= 2;
  const shipZeroInjuryActive =
    daysUntilShip !== null && daysUntilShip >= 0 && daysUntilShip <= 14;

  return {
    iftTaperActive,
    shipZeroInjuryActive,
    daysUntilIft,
    daysUntilShip,
  };
}
