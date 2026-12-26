import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Clock,
  Code2,
  HardDrive,
  Lightbulb,
  ListChecks,
  ShieldCheck,
} from 'lucide-react';
import type { AlgorithmMeta, ValidationIssue } from '../engine/algorithms';
import type { TraceFrame } from '../engine/types';
import AuxView from './AuxView';
import CodeBlock from './CodeBlock';
import PracticeView from './PracticeView';

type TabId = 'state' | 'code' | 'notes' | 'practice';

interface RightPanelProps {
  meta: AlgorithmMeta;
  frame: TraceFrame | null;
  stepIndex: number;
  totalSteps: number;
  issue: ValidationIssue | null;
  onUsePreset: (presetId: string) => void;
  solvedProblems: ReadonlySet<string>;
  onToggleSolved: (problemId: string) => void;
}

const TABS: Array<{ id: TabId; label: string; icon: typeof Activity }> = [
  { id: 'state', label: 'State', icon: Activity },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'notes', label: 'Notes', icon: BookOpen },
  { id: 'practice', label: 'Practice', icon: ListChecks },
];

export default function RightPanel({
  meta,
  frame,
  stepIndex,
  totalSteps,
  issue,
  onUsePreset,
  solvedProblems,
  onToggleSolved,
}: RightPanelProps) {
  const [tab, setTab] = useState<TabId>('state');

  return (
    <aside className="panel-surface flex h-[560px] w-full shrink-0 flex-col border-t lg:h-full lg:w-[390px] lg:border-l lg:border-t-0 xl:w-[430px]">
      <div role="tablist" aria-label="Algorithm details" className="flex shrink-0 border-b border-zinc-800/80 bg-[#0b0c10]">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`relative flex flex-1 items-center justify-center gap-2 px-3 py-3 text-xs font-medium transition-colors ${
                active ? 'text-cyan-300' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon size={14} strokeWidth={2} />
              {label}
              {active && <span className="absolute inset-x-4 -bottom-px h-0.5 rounded-full bg-cyan-400" />}
            </button>
          );
        })}
      </div>

      {tab === 'state' && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">
            <div>
              <div className="section-label">Live state</div>
              <div className="mt-0.5 text-[13px] font-medium text-zinc-200">{meta.name}</div>
            </div>
            <span className="shrink-0 rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-1 font-mono text-[10.5px] text-zinc-400">
              {totalSteps > 0 ? `${Math.min(stepIndex, totalSteps - 1) + 1} / ${totalSteps}` : '0 / 0'}
            </span>
          </div>
          <div className="px-4 pb-5">
            {issue ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-300" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-amber-100">This algorithm cannot run yet</div>
                    <p className="mt-1.5 text-[12.5px] leading-5 text-amber-100/75">{issue.message}</p>
                    {issue.presetId && issue.actionLabel && (
                      <button
                        type="button"
                        onClick={() => onUsePreset(issue.presetId as string)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/20"
                      >
                        {issue.actionLabel}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : frame ? (
              <AuxView aux={frame.auxState} />
            ) : (
              <p className="rounded-xl border border-zinc-800 bg-[#090a0d] p-4 text-xs leading-5 text-zinc-500">
                No steps to show. Load a graph with at least one node and choose a start node.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'code' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-800/70 bg-[#0b0c10] px-4 py-2">
            <span className="text-[11px] font-medium text-zinc-400">C++17 · reference implementation</span>
            <span className="font-mono text-[10.5px] text-zinc-500">
              {frame ? `line ${frame.line}` : 'no active line'}
            </span>
          </div>
          <div className="min-h-0 flex-1">
            <CodeBlock code={meta.code} activeLine={frame?.line ?? null} />
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-4 p-4 pb-6">
            <div>
              <div className="section-label">{meta.category}</div>
              <h3 className="mt-1 text-base font-semibold text-zinc-100">{meta.name}</h3>
              <p className="mt-2 text-[12.5px] leading-5 text-zinc-400">{meta.blurb}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-zinc-800/80 bg-[#090a0d] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  <Clock size={12} />
                  Time
                </div>
                <div className="mt-2 font-mono text-[15px] font-medium text-cyan-200">{meta.time}</div>
              </div>
              <div className="rounded-xl border border-zinc-800/80 bg-[#090a0d] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  <HardDrive size={12} />
                  Space
                </div>
                <div className="mt-2 font-mono text-[15px] font-medium text-sky-200">{meta.space}</div>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.045] p-3.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                <ShieldCheck size={14} />
                Core invariant
              </div>
              <p className="mt-2 text-[12.5px] leading-5 text-zinc-300">{meta.invariant}</p>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-[#090a0d] p-3.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-300">
                <Lightbulb size={14} />
                Good to know
              </div>
              <p className="mt-2 text-[12.5px] leading-5 text-zinc-400">{meta.caution}</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'practice' && (
        <PracticeView
          algorithmId={meta.id}
          algorithmName={meta.name}
          solvedProblems={solvedProblems}
          onToggleSolved={onToggleSolved}
        />
      )}
    </aside>
  );
}
