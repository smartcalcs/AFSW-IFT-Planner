import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import {
  INSTALL_FALLBACK_TIP,
  type InstallTriggerOutcome,
} from '../hooks/useInstallPrompt';

interface InstallTipBannerProps {
  testId: string;
  onDismiss: () => void;
}

export function InstallTipBanner({ testId, onDismiss }: InstallTipBannerProps) {
  return (
    <div
      role="note"
      data-testid={testId}
      className="flex items-start justify-between gap-2.5 rounded-lg border border-sky-500/40 bg-[#0D1622] px-3 py-2 text-xs text-slate-200 leading-relaxed max-w-md"
    >
      <span>{INSTALL_FALLBACK_TIP}</span>
      <button
        type="button"
        data-testid={`${testId}-dismiss`}
        onClick={onDismiss}
        aria-label="Dismiss install tip"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

interface InstallAppButtonProps {
  isStandalone: boolean;
  onTriggerInstall: () => Promise<InstallTriggerOutcome>;
  testId?: string;
  /** Optional external handler when parent renders the inline tip below a multi-button toolbar */
  onManualTipToggle?: (nextOpen?: boolean) => void;
  tipOpen?: boolean;
}

export function InstallAppButton({
  isStandalone,
  onTriggerInstall,
  testId = 'install-app-btn',
  onManualTipToggle,
  tipOpen,
}: InstallAppButtonProps) {
  const [internalShowTip, setInternalShowTip] = useState(false);

  if (isStandalone) return null;

  const isControlled = typeof onManualTipToggle === 'function';
  const showTip = isControlled ? Boolean(tipOpen) : internalShowTip;

  const handleClick = async () => {
    const outcome = await onTriggerInstall();
    if (outcome === 'manual-tip') {
      if (isControlled) {
        onManualTipToggle();
      } else {
        setInternalShowTip((prev) => !prev);
      }
    } else if (isControlled) {
      onManualTipToggle(false);
    } else {
      setInternalShowTip(false);
    }
  };

  if (isControlled) {
    return (
      <button
        type="button"
        data-testid={testId}
        onClick={handleClick}
        aria-expanded={showTip}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0 print:hidden"
      >
        <Smartphone className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
        Install App
      </button>
    );
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-2 print:hidden">
      <button
        type="button"
        data-testid={testId}
        onClick={handleClick}
        aria-expanded={showTip}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1A2332] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
        Install App
      </button>

      {showTip && (
        <InstallTipBanner
          testId={`${testId}-tip`}
          onDismiss={() => setInternalShowTip(false)}
        />
      )}
    </div>
  );
}
