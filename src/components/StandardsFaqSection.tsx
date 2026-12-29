import { AlertTriangle, BookOpen, HelpCircle, ShieldCheck } from 'lucide-react';
import {
  AETC_FORM_EFFECTIVE_DATE,
  SHALLOW_WATER_BLACKOUT_BANNER,
  TRACK_LIST,
} from '../data/standards';
import { OFFICIAL_IFT_SEQUENCE_RULES } from '../data/swtwReference';
import { SEO_FAQ_ITEMS, STANDARDS_SOURCES } from '../data/seoFaq';
import { formatSecondsToMMSS } from '../engine/rulesEngine';

/**
 * Compact, always-visible HTML reference & FAQ section rendered below <main>
 * (hidden in print so printed workout sheets stay focused). Keeps AFSC cutoffs,
 * "How Each Event Is Graded" rules, Shallow Water Blackout warnings, FAQ items
 * matching index.html JSON-LD, and standards sources in real semantic HTML text.
 */
export function StandardsFaqSection() {
  return (
    <section
      aria-labelledby="standards-faq-heading"
      data-testid="standards-faq-section"
      className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 mt-10 print:hidden"
    >
      <div className="rounded-xl border border-slate-800/90 bg-[#0D131C] p-5 sm:p-6 space-y-6">
        {/* Header + Unofficial Tool Notice */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <h2
              id="standards-faq-heading"
              className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2"
            >
              <BookOpen className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
              AFSC Cutoffs, Event Grading Rules &amp; FAQ
            </h2>
            <p className="text-xs text-slate-400">
              Quick-reference baseline for {AETC_FORM_EFFECTIVE_DATE} across PJ, CCT, TACP, SR, SERE, EOD, STO, CRO, and TACPO candidates.
            </p>
          </div>
          <p className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#131A24] px-3 py-1.5 text-[11px] font-medium text-slate-300 shrink-0">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            Unofficial training aid — not affiliated with USAF / AETC / DoD
          </p>
        </div>

        {/* 1. Compact AFSC Minimum Cutoffs Table (Real HTML text) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Official AFSC Minimum Cutoffs ({AETC_FORM_EFFECTIVE_DATE})
          </h3>
          <div className="overflow-x-auto rounded-lg border border-slate-800/90 bg-[#090E16]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3">Career Track / AFSC</th>
                  <th className="py-2.5 px-3">Pull-Ups</th>
                  <th className="py-2.5 px-3">Sit-Ups (2m)</th>
                  <th className="py-2.5 px-3">Push-Ups (2m)</th>
                  <th className="py-2.5 px-3">Timed Run</th>
                  <th className="py-2.5 px-3">Water Events</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                {TRACK_LIST.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-900/40">
                    <td className="py-2 px-3 font-medium text-white whitespace-nowrap">
                      {t.label}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {t.pullupsMin} ({t.pullupsTimeLimitMin}:00)
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {t.situpsMin}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {t.pushupsMin}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {formatSecondsToMMSS(t.runMinSec)} ({t.runDistanceMiles}-mi)
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-slate-300">
                      {t.hasWaterEvents && t.swimMinSec && t.swimDistanceMeters
                        ? `2×25m UW + ${formatSecondsToMMSS(t.swimMinSec)} (${t.swimDistanceMeters.toLocaleString()}m)`
                        : 'Land only (no water)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. How Each Event Is Graded (Real HTML text aligned with Performance Hub) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            How Each Event Is Graded
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {OFFICIAL_IFT_SEQUENCE_RULES.map((rule) => (
              <div
                key={rule.order}
                className="rounded-lg border border-slate-800/80 bg-[#090E16] p-3.5 space-y-1.5"
              >
                <p className="text-xs font-semibold text-white">
                  <span className="font-mono text-sky-400 mr-1.5">{rule.order}.</span>
                  {rule.event}
                </p>
                <ul className="space-y-1 text-[11px] leading-relaxed text-slate-300 list-disc pl-4">
                  {rule.gradingStandards.map((std, idx) => (
                    <li key={idx}>{std}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Shallow Water Blackout Safety Warning (Real HTML text) */}
        <div
          role="note"
          aria-label="Shallow Water Blackout Safety Warning"
          className="rounded-lg border border-red-500/40 bg-red-950/30 p-3.5 flex items-start gap-2.5"
        >
          <AlertTriangle
            className="h-4 w-4 text-red-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-red-200">
              {SHALLOW_WATER_BLACKOUT_BANNER.title}
            </p>
            <p className="text-red-100/90 leading-relaxed">
              {SHALLOW_WATER_BLACKOUT_BANNER.body}
            </p>
          </div>
        </div>

        {/* 4. Compact Visible FAQ (matches index.html FAQPage JSON-LD verbatim) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            Frequently Asked Questions
          </h3>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SEO_FAQ_ITEMS.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800/80 bg-[#090E16] p-3.5 space-y-1.5"
              >
                <dt className="text-xs font-semibold text-white leading-snug">
                  {item.question}
                </dt>
                <dd className="text-[11px] leading-relaxed text-slate-300">
                  {item.answer}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* 5. Standards Sources & Unofficial Disclaimer */}
        <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Standards Sources &amp; Disclaimer
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-slate-400">
            {STANDARDS_SOURCES.map((src) => (
              <li
                key={src.title}
                className="rounded-lg border border-slate-800/70 bg-[#090E16] p-3 space-y-1"
              >
                <p className="font-semibold text-slate-200">{src.title}</p>
                <p className="leading-relaxed">{src.detail}</p>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Disclaimer: IFTCalc is an independent, unofficial preparation tool for educational and physical readiness planning only. Always verify official AETC Form 1035 test standards, waiver policies, and medical clearance with your Air Force Special Warfare recruiter, developer, or a qualified healthcare provider.
          </p>
        </div>
      </div>
    </section>
  );
}
