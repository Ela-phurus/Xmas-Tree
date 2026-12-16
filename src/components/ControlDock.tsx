import { Orbit, Palette, RotateCcw, RotateCw, Sparkles } from 'lucide-react';
import {
  SHIMMER_THEMES,
  type FireworkPhase,
  type GalaxyPhase,
  type ShimmerMode,
} from '../types/scene';

interface ControlDockProps {
  shimmerMode: ShimmerMode;
  autoRotate: boolean;
  fireworkPhase: FireworkPhase;
  galaxyPhase: GalaxyPhase;
  onCyclePalette: () => void;
  onToggleAutoRotate: () => void;
  onTriggerFireworks: () => void;
  onTriggerSupernova: () => void;
  onResetAll: () => void;
}

export function ControlDock({
  shimmerMode,
  autoRotate,
  fireworkPhase,
  galaxyPhase,
  onCyclePalette,
  onToggleAutoRotate,
  onTriggerFireworks,
  onTriggerSupernova,
  onResetAll,
}: ControlDockProps) {
  const currentTheme =
    SHIMMER_THEMES.find((theme) => theme.id === shimmerMode) ?? SHIMMER_THEMES[0];

  const fireworkLabel =
    fireworkPhase === 'launching'
      ? 'Launching…'
      : fireworkPhase === 'morphing'
        ? 'Forming…'
        : fireworkPhase === 'holding'
          ? 'Replay Fireworks'
          : 'Fireworks';

  const galaxyLabel =
    galaxyPhase === 'exploding'
      ? 'Supernova…'
      : galaxyPhase === 'galaxy'
        ? 'Replay Galaxy'
        : galaxyPhase === 'reassembling'
          ? 'Restoring…'
          : 'Supernova';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-3">
      {/* Compact 5-button bottom dock — solid dark surface (zero backdrop-filter over WebGL) */}
      <nav
        aria-label="Scene Controls"
        className="pointer-events-auto no-scrollbar flex max-w-[96vw] items-center gap-2 overflow-x-auto rounded-xl border border-sky-200/20 bg-[#060d1a]/92 px-3 py-2 shadow-2xl"
      >
        {/* Button 1: Cycle Palette */}
        <button
          type="button"
          onClick={onCyclePalette}
          title="Cycle color palette (P)"
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#0d192d] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-sky-200/40 hover:bg-[#13233e] hover:text-white whitespace-nowrap shrink-0"
        >
          <Palette className="h-3.5 w-3.5 text-sky-300 shrink-0" />
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${currentTheme.swatchClass}`}
            aria-hidden="true"
          />
          <span>{currentTheme.label}</span>
        </button>

        {/* Button 2: Auto Rotate Toggle */}
        <button
          type="button"
          onClick={onToggleAutoRotate}
          aria-pressed={autoRotate}
          title="Toggle auto rotation (Space)"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            autoRotate
              ? 'border-sky-300/45 bg-sky-400/18 text-sky-100'
              : 'border-white/10 bg-[#0d192d] text-slate-300 hover:border-white/25 hover:text-white'
          }`}
        >
          <RotateCw className="h-3.5 w-3.5 shrink-0" />
          <span>Auto Orbit</span>
        </button>

        {/* Button 3: Fireworks */}
        <button
          type="button"
          onClick={onTriggerFireworks}
          title="Launch fireworks greeting (F)"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            fireworkPhase !== 'idle'
              ? 'border-amber-300/60 bg-amber-400/20 text-amber-100'
              : 'border-rose-400/50 bg-rose-600/85 text-white hover:bg-rose-500'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>{fireworkLabel}</span>
        </button>

        {/* Button 4: Supernova -> Milky Way Galaxy */}
        <button
          type="button"
          onClick={onTriggerSupernova}
          title="Supernova explosion into Milky Way galaxy (G)"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            galaxyPhase === 'exploding' || galaxyPhase === 'galaxy'
              ? 'border-indigo-300/60 bg-indigo-500/25 text-indigo-100'
              : 'border-violet-400/45 bg-indigo-600/80 text-white hover:bg-indigo-500'
          }`}
        >
          <Orbit className="h-3.5 w-3.5 shrink-0" />
          <span>{galaxyLabel}</span>
        </button>

        {/* Button 5: One-Click Reset (View & All States) */}
        <button
          type="button"
          onClick={onResetAll}
          title="Reset view and all states (R)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0d192d] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-200/40 hover:bg-[#13233e] hover:text-white whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Reset</span>
        </button>
      </nav>
    </div>
  );
}
