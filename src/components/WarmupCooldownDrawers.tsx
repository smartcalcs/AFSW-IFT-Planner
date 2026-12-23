import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Flame, HeartPulse } from 'lucide-react';
import {
  SWTW_AUXILIARY_SOFT_TISSUE,
  SWTW_CONDITIONING_WARMUP,
  SWTW_COOLDOWN_STRETCHES,
  SWTW_CRAWL_WARMUP,
  SWTW_IN_PLACE_WARMUP,
  SWTW_REGEN_GUIDANCE,
  SWTW_RUNNING_WARMUP,
} from '../data/swtwReference';
import type { DayCategory } from '../types/afsw';

type WarmupKey = 'running' | 'crawl' | 'inplace' | 'conditioning';

function getRecommendedWarmup(category: DayCategory): WarmupKey {
  switch (category) {
    case 'RUN_INTERVAL':
    case 'MOCK_IFT':
      return 'conditioning';
    case 'RUN_Z2':
    case 'STRENGTH_RUN':
      return 'running';
    case 'RUCK_DURABILITY':
      return 'crawl';
    default:
      return 'inplace';
  }
}

const WARMUP_TABS: { id: WarmupKey; label: string }[] = [
  { id: 'running', label: 'Running (p. 6)' },
  { id: 'crawl', label: 'Crawl (p. 6)' },
  { id: 'inplace', label: 'In-Place (p. 6)' },
  { id: 'conditioning', label: 'Conditioning I–III (pp. 6–7)' },
];

interface WarmupCooldownDrawersProps {
  dayId: string;
  category: DayCategory;
  inlineMode?: boolean;
}

export function WarmupCooldownDrawers({
  dayId,
  category,
  inlineMode = false,
}: WarmupCooldownDrawersProps) {
  const recommended = getRecommendedWarmup(category);
  const isRestDay = category === 'REST';
  const [warmupOpen, setWarmupOpen] = useState(inlineMode && !isRestDay);
  const [selectedWarmup, setSelectedWarmup] = useState<WarmupKey>(recommended);
  const [cooldownOpen, setCooldownOpen] = useState(inlineMode);
  const [checkedRegen, setCheckedRegen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedWarmup(recommended);
    if (inlineMode) {
      setWarmupOpen(!isRestDay);
      setCooldownOpen(true);
    } else {
      setWarmupOpen(false);
      setCooldownOpen(false);
    }
  }, [inlineMode, isRestDay, recommended]);

  const toggleRegenItem = (id: string) => {
    setCheckedRegen((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedRegenCount = Object.values(checkedRegen).filter(Boolean).length;
  const totalRegenItems =
    SWTW_COOLDOWN_STRETCHES.length + SWTW_AUXILIARY_SOFT_TISSUE.length;
  const recommendedLabel =
    WARMUP_TABS.find((t) => t.id === recommended)?.label ?? 'In-Place (p. 6)';

  return (
    <div
      data-testid={`swtw-drawers-${dayId}`}
      className="space-y-2.5 border-t border-slate-800/80 pt-4 print:hidden"
    >
      {/* Drawer 1: SWTW Manual Warm-Up Reference (omitted on full Rest days when inline) */}
      {!(inlineMode && isRestDay) && (
        <div
          className={`rounded-lg border overflow-hidden ${
            inlineMode
              ? 'border-amber-500/35 bg-[#0D131C]'
              : 'border-slate-800 bg-[#0D131C]'
          }`}
        >
          <button
            type="button"
            data-testid={`warmup-drawer-toggle-${dayId}`}
            aria-expanded={warmupOpen}
            onClick={() => setWarmupOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800/40"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Flame className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span className="truncate">
                {inlineMode
                  ? `Prescribed SWTW Warm-Up: ${recommendedLabel}`
                  : 'SWTW Warm-Up Reference (Manual pp. 6–7)'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-sky-300 shrink-0">
              {inlineMode
                ? warmupOpen
                  ? 'Hide'
                  : 'Show'
                : recommendedLabel.split(' ')[0]}
              {warmupOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
            </span>
          </button>

          {warmupOpen && (
            <div className="border-t border-slate-800/90 p-3.5 space-y-3.5">
            <div
              role="tablist"
              aria-label="SWTW Warm-Up Protocols"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
            >
              {WARMUP_TABS.map((tab) => {
                const active = selectedWarmup === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedWarmup(tab.id)}
                    className={`min-h-[44px] rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-sky-500/60 bg-sky-950/60 text-sky-200'
                        : 'border-slate-800 bg-[#131A24] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {selectedWarmup === 'running' && (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-300 leading-relaxed">
                  <span className="font-semibold text-white">
                    {SWTW_RUNNING_WARMUP.title} ({SWTW_RUNNING_WARMUP.sourcePage}):{' '}
                  </span>
                  {SWTW_RUNNING_WARMUP.instructions}
                </p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {SWTW_RUNNING_WARMUP.movements.map((m) => (
                    <li
                      key={m.num}
                      className="flex items-baseline gap-2 rounded bg-[#131A24] px-2.5 py-1.5 text-slate-200"
                    >
                      <span className="font-mono text-[11px] text-sky-400 w-5 shrink-0 tabular-nums">
                        {m.num}.
                      </span>
                      <span>{m.movement}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {selectedWarmup === 'crawl' && (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-300 leading-relaxed">
                  <span className="font-semibold text-white">
                    {SWTW_CRAWL_WARMUP.title} ({SWTW_CRAWL_WARMUP.sourcePage}):{' '}
                  </span>
                  {SWTW_CRAWL_WARMUP.instructions}
                </p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {SWTW_CRAWL_WARMUP.movements.map((m) => (
                    <li
                      key={m.num}
                      className="flex items-baseline gap-2 rounded bg-[#131A24] px-2.5 py-1.5 text-slate-200"
                    >
                      <span className="font-mono text-[11px] text-sky-400 w-5 shrink-0 tabular-nums">
                        {m.num}.
                      </span>
                      <span>{m.movement}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {selectedWarmup === 'inplace' && (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-300 leading-relaxed">
                  <span className="font-semibold text-white">
                    {SWTW_IN_PLACE_WARMUP.title} ({SWTW_IN_PLACE_WARMUP.sourcePage}):{' '}
                  </span>
                  {SWTW_IN_PLACE_WARMUP.instructions}
                </p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {SWTW_IN_PLACE_WARMUP.movements.map((m) => (
                    <li
                      key={m.num}
                      className="flex items-baseline gap-2 rounded bg-[#131A24] px-2.5 py-1.5 text-slate-200"
                    >
                      <span className="font-mono text-[11px] text-sky-400 w-5 shrink-0 tabular-nums">
                        {m.num}.
                      </span>
                      <span>{m.movement}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {selectedWarmup === 'conditioning' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  <span className="font-semibold text-white">
                    {SWTW_CONDITIONING_WARMUP.title} ({SWTW_CONDITIONING_WARMUP.sourcePage}):{' '}
                  </span>
                  {SWTW_CONDITIONING_WARMUP.instructions}
                </p>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-slate-400">
                    8 Dynamic Movements (alternate with Back Pedal across segments):
                  </p>
                  <ol className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                    {SWTW_CONDITIONING_WARMUP.movements.map((m) => (
                      <li
                        key={m.num}
                        className="flex items-baseline gap-1.5 rounded bg-[#131A24] px-2 py-1.5 text-slate-200"
                      >
                        <span className="font-mono text-[11px] text-sky-400 tabular-nums">
                          {m.num}.
                        </span>
                        <span className="truncate">{m.movement}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {SWTW_CONDITIONING_WARMUP.levels.map((lvl) => (
                    <div
                      key={lvl.level}
                      className="rounded-lg border border-slate-800 bg-[#131A24] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-white">
                        <span>{lvl.level}</span>
                        <span className="font-mono text-[11px] text-sky-300 tabular-nums">
                          {lvl.totalYards} yds
                        </span>
                      </div>
                      <ul className="space-y-1 text-[11px] text-slate-300 font-mono">
                        {lvl.segments.map((seg, idx) => (
                          <li key={idx}>• {seg}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>
          )}
        </div>
      )}

      {/* Drawer 2: SWTW Cool-Down & Regeneration Checklist (p. 10) */}
      <div
        className={`rounded-lg border overflow-hidden ${
          inlineMode
            ? 'border-emerald-500/35 bg-[#0D131C]'
            : 'border-slate-800 bg-[#0D131C]'
        }`}
      >
        <button
          type="button"
          data-testid={`cooldown-drawer-toggle-${dayId}`}
          aria-expanded={cooldownOpen}
          onClick={() => setCooldownOpen((prev) => !prev)}
          className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800/40"
        >
          <span className="flex items-center gap-2 min-w-0">
            <HeartPulse className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="truncate">
              {inlineMode
                ? 'Post-Workout Regeneration & Cool-Down Checklist (Manual p. 10)'
                : 'SWTW Cool-Down & Regeneration Checklist (Manual p. 10)'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 shrink-0 tabular-nums">
            {completedRegenCount}/{totalRegenItems}
            {cooldownOpen ? (
              <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </span>
        </button>

        {cooldownOpen && (
          <div className="border-t border-slate-800/90 p-3.5 space-y-4">
            <p className="text-xs text-slate-300 leading-relaxed">
              {SWTW_REGEN_GUIDANCE}
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Post-Workout Static Stretches */}
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-white">
                  Cool Down Post Workout — Static Stretches (0:30–1:00 min each)
                </h5>
                <div className="space-y-1">
                  {SWTW_COOLDOWN_STRETCHES.map((item) => {
                    const checked = Boolean(checkedRegen[item.id]);
                    return (
                      <label
                        key={item.id}
                        className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
                            : 'border-slate-800/90 bg-[#131A24] text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRegenItem(item.id)}
                            className="h-4 w-4 shrink-0 rounded border-slate-600 bg-[#0B0F15] text-emerald-500 focus:ring-emerald-500"
                          />
                          <span className={checked ? 'line-through opacity-80' : ''}>
                            {item.name}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {item.duration}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Pre/Post Auxiliary Foam Roller & Tennis Ball */}
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-white">
                  Auxiliary Pre and/or Post Workout — Foam Roller &amp; Tennis Ball
                </h5>
                <div className="space-y-1">
                  {SWTW_AUXILIARY_SOFT_TISSUE.map((item) => {
                    const checked = Boolean(checkedRegen[item.id]);
                    return (
                      <label
                        key={item.id}
                        className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
                            : 'border-slate-800/90 bg-[#131A24] text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRegenItem(item.id)}
                            className="h-4 w-4 shrink-0 rounded border-slate-600 bg-[#0B0F15] text-emerald-500 focus:ring-emerald-500"
                          />
                          <span className={checked ? 'line-through opacity-80' : ''}>
                            {item.name}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {item.duration}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
