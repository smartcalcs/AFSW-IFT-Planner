import { AlertTriangle } from 'lucide-react';
import { SHALLOW_WATER_BLACKOUT_BANNER } from '../data/standards';

interface SwbSafetyBannerProps {
  compact?: boolean;
}

export function SwbSafetyBanner({ compact = false }: SwbSafetyBannerProps) {
  return (
    <div
      role="alert"
      data-testid="swb-safety-banner"
      className={`rounded-lg border border-red-500/50 bg-red-950/75 text-red-100 ${
        compact ? 'px-3.5 py-3' : 'px-4 py-3.5'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-bold tracking-wide text-red-300">
            {SHALLOW_WATER_BLACKOUT_BANNER.title}
          </p>
          <p className="text-xs leading-relaxed text-red-100/95">
            {SHALLOW_WATER_BLACKOUT_BANNER.body}
          </p>
        </div>
      </div>
    </div>
  );
}
