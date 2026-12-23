import { Mail } from 'lucide-react';

export function ComplianceFooter() {
  return (
    <footer
      data-testid="compliance-footer"
      className="print-footer mt-12 border-t border-slate-800/90 bg-[#080C12] text-slate-400"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-4 text-xs leading-relaxed">
        {/* Clickable feedback & support line */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <p className="text-slate-200 font-medium">
            Built by Jacob Apodaca • Technical feedback:{' '}
            <a
              href="mailto:smartcalcs.support@gmail.com?subject=AFSW%20Readiness%20Planner%20Feedback"
              className="inline-flex items-center gap-1 font-semibold text-sky-400 underline decoration-sky-400/50 underline-offset-2 hover:text-sky-300"
            >
              <Mail className="h-3.5 w-3.5 print:hidden" aria-hidden="true" />
              smartcalcs.support@gmail.com
            </a>
          </p>
          <p className="font-mono text-[11px] text-slate-400">
            Standards Baseline: AETC Form 1035 (Oct 2025) • DAFMAN 36-2032 (Dec 2025) • DAFMAN 36-2905 (Mar 2026)
          </p>
        </div>

        {/* Training Aid & Medical Disclaimer + Zero-PII Privacy Notice */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-[11px] text-slate-400">
          <p>
            Training aid built around the USAF Special Warfare Pre-Accessions Physical Training Preparation Manual and AETC Form 1035 / DAFMAN 36-2032 standards. For educational and fitness preparation purposes only—does not constitute official AETC policy or medical advice. Confirm current standards and medical clearance with your recruiter, developer, or a qualified healthcare provider.
          </p>
          <p>
            Privacy Notice: This static web tool executes 100% inside your browser and does not collect, transmit, or store PII on any server. Inputs and AAR logs stay strictly in local browser storage. Do not enter personal names or detailed medical records. Standard web-host access logs are governed by the hosting provider&apos;s policies.
          </p>
        </div>
      </div>
    </footer>
  );
}
