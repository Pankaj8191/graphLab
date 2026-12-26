import { AlertTriangle, ChevronLeft, ChevronRight, Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import type { ValidationIssue } from '../engine/algorithms';

interface BottomBarProps {
  message: string;
  issue: ValidationIssue | null;
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: number;
  onReset: () => void;
  onPrev: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onSpeedChange: (speed: number) => void;
  onScrub: (step: number) => void;
}

const iconButton =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/70 text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-zinc-800 disabled:hover:bg-zinc-900/70 disabled:hover:text-zinc-300';

export default function BottomBar({
  message,
  issue,
  currentStep,
  totalSteps,
  isPlaying,
  speed,
  onReset,
  onPrev,
  onTogglePlay,
  onNext,
  onSpeedChange,
  onScrub,
}: BottomBarProps) {
  const disabled = totalSteps === 0;
  const safeIndex = totalSteps > 0 ? Math.min(Math.max(currentStep, 0), totalSteps - 1) : 0;
  const atStart = disabled || safeIndex === 0;
  const atEnd = disabled || safeIndex >= totalSteps - 1;

  return (
    <footer className="shrink-0 border-t border-zinc-800/80 bg-[#0b0c10]/95 px-3 py-3 backdrop-blur sm:px-5">
      <div className="flex items-start gap-2.5">
        <span
          className={`mt-px inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] ${
            issue
              ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              : 'border-cyan-500/25 bg-cyan-500/[0.07] text-cyan-300'
          }`}
        >
          {issue && <AlertTriangle size={11} />}
          {issue ? 'blocked' : totalSteps > 0 ? `${safeIndex + 1} / ${totalSteps}` : '0 / 0'}
        </span>
        <p
          className={`min-w-0 flex-1 text-[12.5px] font-medium leading-5 sm:text-[13px] ${
            issue ? 'text-amber-100' : 'text-zinc-300'
          }`}
          title={message}
        >
          {message}
        </p>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onReset} disabled={atStart && !isPlaying} className={iconButton} title="Reset to step 1" aria-label="Reset to first step">
            <RotateCcw size={15} />
          </button>
          <button type="button" onClick={onPrev} disabled={atStart} className={iconButton} title="Previous step (←)" aria-label="Previous step">
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={disabled}
            className="inline-flex h-9 min-w-[88px] items-center justify-center gap-2 rounded-lg border border-cyan-300/40 bg-cyan-400 px-4 text-xs font-semibold text-cyan-950 shadow-[0_0_24px_rgba(34,211,238,0.18)] transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:border-zinc-800 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none"
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={onNext} disabled={atEnd} className={iconButton} title="Next step (→)" aria-label="Next step">
            <ChevronRight size={17} />
          </button>
        </div>

        <div className="flex min-w-[170px] flex-1 items-center gap-3">
          <input
            type="range"
            className="range-cyan h-1 w-full flex-1"
            min={0}
            max={Math.max(totalSteps - 1, 0)}
            step={1}
            value={safeIndex}
            disabled={disabled}
            onChange={(event) => onScrub(Number(event.target.value))}
            aria-label="Step scrubber"
          />
          <span className="w-[58px] shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-400">
            {totalSteps > 0 ? `${safeIndex + 1} / ${totalSteps}` : '0 / 0'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Gauge size={14} className="shrink-0 text-zinc-500" />
          <input
            type="range"
            className="range-cyan h-1 w-24"
            min={0.25}
            max={4}
            step={0.25}
            value={speed}
            onChange={(event) => onSpeedChange(Number(event.target.value))}
            aria-label="Playback speed"
          />
          <span className="w-10 shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">{speed}×</span>
        </div>
      </div>
    </footer>
  );
}
