import type { ActiveTab } from '../types/afsw';

export const CANONICAL_ORIGIN = 'https://iftcalc.com';
export const CANONICAL_URL = 'https://iftcalc.com/';

export const TAB_DOCUMENT_TITLES: Record<ActiveTab, string> = {
  intake: 'IFT & DFT Readiness Intake | Air Force Special Warfare Planner',
  gaps: 'IFT Gap Dashboard & AFSC Cutoffs | Air Force Special Warfare Planner',
  plan: 'Adaptive 4-Week IFT Training Plan | Air Force Special Warfare Planner',
  hub: 'Performance Hub & Official IFT Rules | Air Force Special Warfare Planner',
};

export function getDocumentTitleForTab(tab: ActiveTab): string {
  return TAB_DOCUMENT_TITLES[tab];
}

export interface SeoFaqItem {
  id: string;
  question: string;
  answer: string;
}

/**
 * Canonical FAQ entries rendered as visible HTML text in StandardsFaqSection
 * and mirrored verbatim in the index.html FAQPage JSON-LD schema.
 */
export const SEO_FAQ_ITEMS: SeoFaqItem[] = [
  {
    id: 'afsc-cutoffs',
    question:
      'What are the AETC Form 1035 IFT minimum cutoffs for PJ, CCT, TACP, SR, and Officer STO/CRO?',
    answer:
      'Under AETC Form 1035 (eff. 1 Oct 2025), Enlisted Special Warfare operators (PJ, CCT, TACP, SR) require at least 8 pull-ups in 2:00, 50 sit-ups in 2:00, 40 push-ups in 2:00, a 10:20 1.5-mile run, two 25m underwater swims on 3-minute cycles, and a 12:30 500m surface swim. SERE requires 8 pull-ups, 48 sit-ups, 40 push-ups, and an 11:00 1.5-mile run (no water events); EOD requires 6 pull-ups, 40 sit-ups, 40 push-ups, and an 11:00 1.5-mile run. Officer STO/CRO requires 12 pull-ups in 1:00, 75 sit-ups in 2:00, 64 push-ups in 2:00, a 22:00 3-mile run, 2x25m underwaters, and a 32:00 1,500m swim (TACPO uses a 12:30 500m swim).',
  },
  {
    id: 'event-grading',
    question:
      'How are Pull-Ups, Sit-Ups, and Push-Ups graded on the Air Force Special Warfare IFT?',
    answer:
      'Pull-Ups (2:00 Enlisted / 1:00 Officer) start from a full dead hang with arms extended, chin clearing the bar, and zero kipping or swinging. Sit-Ups (2:00) require fingers interlocked behind the head or hands cupped behind ears/shoulders per proctor brief (no pulling neck) and are a continuous event with no stopping or pauses allowed; lifting hips off the mat or unclasping hands invalidates the repetition. Push-Ups (2:00) require a rigid plank with feet kept together, elbows bending to at least 90 degrees, resting only in the UP (rigid plank) position without hands or feet leaving the ground, and keeping knees off the deck (knees touching the deck terminates the event).',
  },
  {
    id: 'shallow-water-blackout',
    question:
      'What is the Shallow Water Blackout safety rule for underwater and swim training?',
    answer:
      'Never train breath-holds, underwater swims, or lap swimming alone, and never hyperventilate before submerging (no repeated deep or rapid breaths). A certified lifeguard or an alert, dedicated safety buddy at deck or water level is mandatory for every water session.',
  },
  {
    id: 'ift-vs-dft',
    question:
      'What is the difference between the IFT and the Developmental Fitness Test (DFT)?',
    answer:
      'The Initial Fitness Test (IFT) is the full official AETC Form 1035 entrance standard required to contract and ship for Air Force Special Warfare AFSCs, including calisthenics, timed run, and water events where applicable. DFT (Land Only) mode tracks land-event progression against custom developmental targets when pool access is unavailable or while building toward full IFT minimums.',
  },
  {
    id: 'unofficial-privacy',
    question:
      'Is IFTCalc an official U.S. Air Force website, and does it collect personal data?',
    answer:
      'No. IFTCalc (Air Force Special Warfare IFT & DFT Readiness Planner) is an unofficial educational training aid and is not affiliated with or endorsed by the U.S. Air Force, AETC, or the Department of Defense. All calculations, scores, and logs run 100% locally in your browser via localStorage with zero PII collected or sent to any server.',
  },
];

export const STANDARDS_SOURCES: { title: string; detail: string }[] = [
  {
    title: 'AETC Form 1035 (eff. 1 Oct 2025)',
    detail:
      'Official Initial Fitness Test (IFT) minimum cutoffs, event sequence, and rest intervals across Enlisted SW, SERE, EOD, STO/CRO, and TACPO tracks.',
  },
  {
    title: 'USAF Special Warfare Pre-Accessions PT Preparation Manual',
    detail:
      'Progressive conditioning framework, calisthenics technique standards, and pool/underwater safety guidance for Special Warfare candidates.',
  },
  {
    title: 'DAFMAN 36-2032 (Dec 2025) & DAFMAN 36-2905 (Mar 2026)',
    detail:
      'Air Force accessions fitness administration baseline and physical fitness program reference directives.',
  },
];
