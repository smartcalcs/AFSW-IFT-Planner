import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EMPTY_INTAKE_INPUTS, TRACK_STANDARDS } from '../data/standards';
import {
  CANONICAL_URL,
  getDocumentTitleForTab,
  SEO_FAQ_ITEMS,
  TAB_DOCUMENT_TITLES,
} from '../data/seoFaq';
import { evaluateAssessment } from '../engine/rulesEngine';
import { formatPlanForClipboard, generateMesocyclePlan } from '../engine/planGenerator';
import { OFFICIAL_IFT_SEQUENCE_RULES } from '../data/swtwReference';
import { resolveCandidateInputs } from './storage';
import {
  buildPreFilledShareUrl,
  decodeIntakeFromHash,
  encodeIntakeToHash,
  formatRecruiterResultsMessage,
} from './shareLink';
import { evaluateAutoTaper } from './taper';
import {
  computeBaselineVsLatestDeltas,
  formatSignedSecondsDelta,
} from './scoreHistory';
import { buildMockIftStages } from './iftTimerSequence';
import {
  INSTALL_FALLBACK_TIP,
  isRunningStandalone,
} from '../hooks/useInstallPrompt';
import type { IntakeFormInputs, ScoreCheckIn } from '../types/afsw';

test('shareLink round-trips non-PII intake inputs and sanitizes malformed hashes', () => {
  const sample: IntakeFormInputs = {
    ...EMPTY_INTAKE_INPUTS,
    track: 'officer_sto_cro',
    mode: 'IFT',
    pullups: 14,
    situps: 78,
    pushups: 68,
    runTime: '21:15',
    swimTime: '30:40',
    uwStatus: 'Pass',
    age: 24,
    sex: 'M',
    heightFt: 5,
    heightIn: 11,
    weightLbs: 182,
    waistIn: 32,
    weeklyDays: 5,
    equipment: 'Full Gym',
    poolDays: 3,
    impactLevel: 'High',
    impactYears: '2-3',
    priorInjury12m: true,
    nextIftDate: '2026-12-25',
    shipDate: '2027-01-04',
  };

  const hash = encodeIntakeToHash(sample);
  assert.ok(hash.startsWith('#data='));
  const url = buildPreFilledShareUrl(sample, 'https://afsw-ift-planner.pages.dev/#old');
  assert.ok(url.startsWith('https://afsw-ift-planner.pages.dev/#data='));

  const decoded = decodeIntakeFromHash(hash);
  assert.ok(decoded !== null);
  assert.equal(decoded.track, 'officer_sto_cro');
  assert.equal(decoded.pullups, 14);
  assert.equal(decoded.runTime, '21:15');
  assert.equal(decoded.swimTime, '30:40');
  assert.equal(decoded.poolDays, 3);
  assert.equal(decoded.priorInjury12m, true);
  assert.equal(decoded.nextIftDate, '2026-12-25');
  assert.equal(decoded.shipDate, '2027-01-04');

  assert.equal(decodeIntakeFromHash(''), null);
  assert.equal(decodeIntakeFromHash('#data=!!!invalid-base64!!!'), null);
  assert.equal(decodeIntakeFromHash('#other=abc'), null);
});

test('evaluateAutoTaper activates 48-hour IFT taper (0-2 days) and 14-day Ship rule (0-14 days)', () => {
  const today = new Date(2026, 11, 23); // 2026-12-23 local

  // Within 48 hours of IFT (2 days out) and 14 days of Ship
  const activeBoth = evaluateAutoTaper('2026-12-25', '2027-01-06', today);
  assert.equal(activeBoth.iftTaperActive, true);
  assert.equal(activeBoth.daysUntilIft, 2);
  assert.equal(activeBoth.shipZeroInjuryActive, true);
  assert.equal(activeBoth.daysUntilShip, 14);

  // Just outside windows (3 days IFT, 15 days Ship)
  const outsideBoth = evaluateAutoTaper('2026-12-26', '2027-01-07', today);
  assert.equal(outsideBoth.iftTaperActive, false);
  assert.equal(outsideBoth.shipZeroInjuryActive, false);

  // Past dates should not trigger active taper
  const pastDates = evaluateAutoTaper('2026-12-22', '2026-12-20', today);
  assert.equal(pastDates.iftTaperActive, false);
  assert.equal(pastDates.shipZeroInjuryActive, false);

  // Blank dates
  const blank = evaluateAutoTaper('', '', today);
  assert.equal(blank.iftTaperActive, false);
  assert.equal(blank.shipZeroInjuryActive, false);
});

test('computeBaselineVsLatestDeltas calculates exact rep and time improvements', () => {
  assert.equal(formatSignedSecondsDelta(-97), '-1:37');
  assert.equal(formatSignedSecondsDelta(15), '+0:15');
  assert.equal(formatSignedSecondsDelta(0), '0:00');

  const baseline: ScoreCheckIn = {
    id: '1',
    date: '2026-11-20',
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 4,
    situps: 45,
    pushups: 35,
    runTime: '12:22',
    swimTime: '14:10',
    uwStatus: 'Needs Work',
  };
  const latest: ScoreCheckIn = {
    id: '2',
    date: '2026-12-23',
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 8,
    situps: 58,
    pushups: 48,
    runTime: '10:45',
    swimTime: '12:15',
    uwStatus: 'Pass',
  };

  // Single entry returns empty deltas
  assert.equal(
    computeBaselineVsLatestDeltas([baseline], TRACK_STANDARDS.enlisted_operator).length,
    0,
  );

  const deltas = computeBaselineVsLatestDeltas(
    [baseline, latest],
    TRACK_STANDARDS.enlisted_operator,
  );
  const pullRow = deltas.find((d) => d.id === 'pullups');
  const runRow = deltas.find((d) => d.id === 'run');
  const swimRow = deltas.find((d) => d.id === 'swim');
  const uwRow = deltas.find((d) => d.id === 'uw');

  assert.equal(pullRow?.deltaDisplay, '+4');
  assert.equal(pullRow?.direction, 'improved');
  assert.equal(runRow?.deltaDisplay, '-1:37');
  assert.equal(runRow?.direction, 'improved');
  assert.equal(swimRow?.deltaDisplay, '-1:55');
  assert.equal(swimRow?.direction, 'improved');
  assert.equal(uwRow?.latestDisplay, 'Pass');
  assert.equal(uwRow?.direction, 'improved');
});

test('buildMockIftStages builds exact sequences for Enlisted, Officer, and SERE/EOD tracks', () => {
  // Enlisted SW (PJ/CCT/TACP/SR): 2:00 pull-ups, 1.5-mi run, 30:00 rest, 2x3:00 UW, 500m swim
  const enlistedStages = buildMockIftStages(TRACK_STANDARDS.enlisted_operator);
  assert.equal(enlistedStages.length, 11);
  assert.equal(enlistedStages[0].durationSec, 120);
  assert.equal(enlistedStages[1].durationSec, 120);
  assert.equal(enlistedStages[3].durationSec, 120);
  assert.equal(enlistedStages[5].durationSec, 600);
  assert.equal(enlistedStages[6].mode, 'stopwatch');
  assert.equal(enlistedStages[7].durationSec, 1800);
  assert.equal(enlistedStages[8].durationSec, 180);
  assert.equal(enlistedStages[8].isWaterStage, true);
  assert.equal(enlistedStages[9].durationSec, 180);
  assert.equal(enlistedStages[9].isWaterStage, true);
  assert.equal(enlistedStages[10].mode, 'stopwatch');
  assert.equal(enlistedStages[10].isWaterStage, true);
  assert.ok(enlistedStages[10].label.includes('500m'));

  // Officer STO/CRO: 1:00 pull-ups, 3-mi run, 1,500m swim
  const officerStages = buildMockIftStages(TRACK_STANDARDS.officer_sto_cro);
  assert.equal(officerStages.length, 11);
  assert.equal(officerStages[0].durationSec, 60);
  assert.ok(officerStages[6].label.includes('3-Mile'));
  assert.ok(officerStages[10].label.includes('1,500m'));

  // SERE & EOD: skips 30:00 rest and all water stages automatically (7 stages total)
  const sereStages = buildMockIftStages(TRACK_STANDARDS.enlisted_sere);
  const eodStages = buildMockIftStages(TRACK_STANDARDS.enlisted_eod);
  assert.equal(sereStages.length, 7);
  assert.equal(eodStages.length, 7);
  assert.equal(sereStages.some((s) => s.isWaterStage), false);
  assert.equal(eodStages.some((s) => s.id === 'rest-run'), false);
});

test('formatRecruiterResultsMessage outputs clean zero-PII summary with track, scores vs mins, tier, top priority, and clickable #data= link', () => {
  const swInputs: IntakeFormInputs = {
    ...EMPTY_INTAKE_INPUTS,
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 10,
    situps: 55,
    pushups: 48,
    runTime: '10:05',
    swimTime: '11:45',
    uwStatus: 'Pass',
    poolDays: 3,
  };
  const swResolved = resolveCandidateInputs(swInputs);
  const swAssessment = evaluateAssessment(swResolved);
  const swPlan = generateMesocyclePlan(swResolved, swAssessment);
  const swText = formatRecruiterResultsMessage(
    swInputs,
    swAssessment,
    swPlan,
    'https://afsw-ift-planner.pages.dev/',
  );

  assert.ok(swText.includes('Track: Enlisted SW (PJ, CCT, TACP, SR) | Mode: IFT'));
  assert.ok(swText.includes(`Tier: ${swAssessment.tierLabel}`));
  assert.ok(swText.includes(`Top Priority: ${swPlan.topPriorityTitle}`));
  assert.ok(swText.includes('Pull-Ups'));
  assert.ok(swText.includes('10 reps'));
  assert.ok(swText.includes('500m'));
  assert.ok(swText.includes('11:45'));
  assert.ok(swText.includes('https://afsw-ift-planner.pages.dev/#data='));

  // SERE omits water events cleanly
  const sereInputs: IntakeFormInputs = {
    ...EMPTY_INTAKE_INPUTS,
    track: 'enlisted_sere',
    mode: 'IFT',
    pullups: 9,
    situps: 52,
    pushups: 44,
    runTime: '10:40',
  };
  const sereResolved = resolveCandidateInputs(sereInputs);
  const sereAssessment = evaluateAssessment(sereResolved);
  const serePlan = generateMesocyclePlan(sereResolved, sereAssessment);
  const sereText = formatRecruiterResultsMessage(
    sereInputs,
    sereAssessment,
    serePlan,
    'https://afsw-ift-planner.pages.dev/',
  );

  assert.ok(sereText.includes('Track: SERE Specialist (SERE) | Mode: IFT'));
  assert.equal(sereText.includes('Swim'), false);
  assert.equal(sereText.includes('Underwater'), false);
  assert.ok(sereText.includes('https://afsw-ift-planner.pages.dev/#data='));
});

test('isRunningStandalone detects display-mode standalone and iOS standalone accurately', () => {
  assert.equal(
    isRunningStandalone({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: false },
    }),
    false,
  );
  assert.equal(
    isRunningStandalone({
      matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
      navigator: { standalone: false },
    }),
    true,
  );
  assert.equal(
    isRunningStandalone({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
    }),
    true,
  );
  assert.equal(
    INSTALL_FALLBACK_TIP,
    'iPhone: Tap the Share icon (box with arrow) at the bottom of Safari, then tap "Add to Home Screen".',
  );
});

test('Event Standards / Mock IFT rules align Pull-Ups, Sit-Ups, and Push-Ups across Hub, Timer, Plan, and Export', () => {
  // 1. Performance Hub OFFICIAL_IFT_SEQUENCE_RULES
  const pullRule = OFFICIAL_IFT_SEQUENCE_RULES.find((r) => r.order === 1);
  const sitRule = OFFICIAL_IFT_SEQUENCE_RULES.find((r) => r.order === 2);
  const pushRule = OFFICIAL_IFT_SEQUENCE_RULES.find((r) => r.order === 3);

  assert.ok(pullRule);
  assert.equal(pullRule.event, 'Pull-Ups (2:00 Enlisted / 1:00 Officer)');
  assert.ok(pullRule.gradingStandards.some((r) => r.includes('Start from a full dead hang with arms fully extended')));

  assert.ok(sitRule);
  const sitText = sitRule.gradingStandards.join(' ');
  assert.ok(sitText.includes('fingers interlocked behind the head'));
  assert.ok(sitText.includes('lifting hips off the mat or unclasping hands invalidates the repetition'));
  assert.match(sitText, /continuous.*no stopping or pauses/i);
  assert.equal(/resting is permitted/i.test(sitText), false);

  assert.ok(pushRule);
  const pushText = pushRule.gradingStandards.join(' ');
  assert.match(pushText, /feet kept together/i);
  assert.match(pushText, /rest only in the up \(rigid plank\) position/i);
  assert.match(pushText, /knees off the deck/i);
  assert.match(pushText, /knees touching the deck terminates the event/i);
  assert.equal(/arched|piked/i.test(pushText), false);

  // 2. Mock IFT Timer stages (Enlisted & Officer)
  for (const track of [TRACK_STANDARDS.enlisted_operator, TRACK_STANDARDS.officer_sto_cro]) {
    const stages = buildMockIftStages(track);
    const pullStage = stages.find((s) => s.id === 'pullups');
    const sitStage = stages.find((s) => s.id === 'situps');
    const pushStage = stages.find((s) => s.id === 'pushups');

    assert.ok(pullStage);
    assert.equal(pullStage.label, `Pull-Ups (${track.pullupsTimeLimitMin}:00 Max)`);
    assert.ok(pullStage.instructions.includes('Dead-hang start'));

    assert.ok(sitStage);
    assert.ok(sitStage.instructions.includes('Fingers interlocked behind head'));
    assert.ok(sitStage.instructions.includes('lifting hips off the mat or unclasping hands invalidates the repetition'));
    assert.match(sitStage.instructions, /continuous.*no stopping or pauses/i);
    assert.equal(/resting is permitted/i.test(sitStage.instructions), false);

    assert.ok(pushStage);
    assert.match(pushStage.instructions, /feet kept together/i);
    assert.match(pushStage.instructions, /rest only in the up \(rigid plank\) position/i);
    assert.match(pushStage.instructions, /knees off the deck/i);
    assert.match(pushStage.instructions, /knees touching the deck terminates the event/i);
    assert.equal(/arched|piked/i.test(pushStage.instructions), false);
  }

  // 3. Week 4 Mock IFT Plan & Clipboard / Print summaries
  const resolved = resolveCandidateInputs({
    ...EMPTY_INTAKE_INPUTS,
    track: 'enlisted_operator',
    mode: 'IFT',
    pullups: 10,
    situps: 55,
    pushups: 48,
    runTime: '10:05',
    swimTime: '11:45',
    uwStatus: 'Pass',
    poolDays: 3,
  });
  const assessment = evaluateAssessment(resolved);
  const plan = generateMesocyclePlan(resolved, assessment);

  const mockDay = plan.weeks[3].days.find((d) => d.id === 'w4-d5');
  assert.ok(mockDay);
  const mockDayText = mockDay.coachBullets.join(' ');
  assert.match(mockDayText, /sit-ups are continuous with no stopping or pauses allowed/i);
  assert.match(mockDayText, /feet kept together/i);
  assert.match(mockDayText, /up \(rigid plank\) position/i);
  assert.match(mockDayText, /knees off the deck/i);
  assert.equal(/arched|piked/i.test(mockDayText), false);

  for (const wk of [1, 4] as const) {
    const clip = formatPlanForClipboard(resolved, assessment, plan, wk);
    assert.match(clip, /sit-ups are continuous with no stopping or pauses allowed/i);
    assert.match(clip, /feet kept together/i);
    assert.match(clip, /up \(rigid plank\) position/i);
    assert.match(clip, /knees off the deck/i);
    assert.equal(/arched|piked/i.test(clip), false);
  }
});

test('SEO metadata, JSON-LD SoftwareApplication + FAQPage schema, and per-tab titles are aligned for https://iftcalc.com', () => {
  const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

  // Canonical and Open Graph / Twitter tags point to https://iftcalc.com/
  assert.ok(html.includes(`<link rel="canonical" href="${CANONICAL_URL}" />`));
  assert.ok(html.includes(`<meta property="og:url" content="${CANONICAL_URL}" />`));
  assert.ok(html.includes('content="https://iftcalc.com/icon-512.png"'));
  assert.ok(html.includes(`<meta name="twitter:url" content="${CANONICAL_URL}" />`));

  // Parse all JSON-LD blocks in index.html
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(ldMatches.length, 2);

  const schemas = ldMatches.map((m) => JSON.parse(m[1]));
  const appSchema = schemas.find((s) => s['@type'] === 'SoftwareApplication');
  const faqSchema = schemas.find((s) => s['@type'] === 'FAQPage');

  assert.ok(appSchema);
  assert.equal(appSchema.url, CANONICAL_URL);
  assert.equal(appSchema.offers?.price, '0');

  assert.ok(faqSchema);
  assert.equal(Array.isArray(faqSchema.mainEntity), true);
  assert.equal(faqSchema.mainEntity.length, SEO_FAQ_ITEMS.length);

  // Ensure every JSON-LD FAQ entry matches the visible HTML SEO_FAQ_ITEMS verbatim
  for (let i = 0; i < SEO_FAQ_ITEMS.length; i++) {
    assert.equal(faqSchema.mainEntity[i].name, SEO_FAQ_ITEMS[i].question);
    assert.equal(faqSchema.mainEntity[i].acceptedAnswer.text, SEO_FAQ_ITEMS[i].answer);
  }

  // Per-tab document titles are distinct and descriptive
  const tabs = ['intake', 'gaps', 'plan', 'hub'] as const;
  const titles = tabs.map((t) => getDocumentTitleForTab(t));
  assert.equal(new Set(titles).size, 4);
  assert.equal(Object.keys(TAB_DOCUMENT_TITLES).length, 4);
  for (const title of titles) {
    assert.ok(title.length >= 30);
    assert.ok(title.includes('Air Force Special Warfare Planner'));
  }

  // Public verification & sitemap files remain intact
  assert.equal(
    fs.existsSync(new URL('../../public/googlea241c7ea6155c46b.html', import.meta.url)),
    true,
  );
  assert.equal(fs.existsSync(new URL('../../public/sitemap.xml', import.meta.url)), true);
  assert.equal(fs.existsSync(new URL('../../public/robots.txt', import.meta.url)), true);
});


