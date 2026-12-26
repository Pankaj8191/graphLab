import {
  AlertCircle,
  Check,
  GitBranch,
  LayoutGrid,
  ListTree,
  Network,
  Route,
  SlidersHorizontal,
  TrendingDown,
  Unplug,
  Waypoints,
  X,
} from 'lucide-react';
import type { AlgorithmCategory, AlgorithmId, GraphIR } from '../engine/types';
import { ALGORITHMS, CATEGORY_ORDER, getAlgorithm } from '../engine/algorithms';
import { PRESETS, type PresetId, type GraphPreset } from '../engine/presets';

interface SidebarProps {
  open: boolean;
  onToggleOpen: () => void;
  algorithmId: AlgorithmId;
  onSelectAlgorithm: (id: AlgorithmId) => void;
  activePreset: PresetId | null;
  onSelectPreset: (id: PresetId) => void;
  graph: GraphIR;
  startNode: string;
  targetNode: string | null;
  onStartChange: (id: string) => void;
  onTargetChange: (id: string | null) => void;
  onToggleDirected: () => void;
  onToggleWeighted: () => void;
  inputText: string;
  onInputTextChange: (value: string) => void;
  onApplyInput: () => void;
  inputError: string | null;
}

const CATEGORY_ICONS: Record<AlgorithmCategory, typeof Route> = {
  Traversal: Route,
  'Shortest Paths': Waypoints,
  'Minimum Spanning Tree': Network,
  'Ordering & Sets': ListTree,
};

const PRESET_ICONS: Record<PresetId, typeof Waypoints> = {
  weighted: Waypoints,
  'zero-one': LayoutGrid,
  dag: GitBranch,
  'negative-cycle': TrendingDown,
  disconnected: Unplug,
};

const selectClass =
  'w-full rounded-lg border border-zinc-800 bg-[#090a0d] px-2.5 py-2 font-mono text-xs text-zinc-200 outline-none transition-colors focus:border-cyan-500/60 disabled:cursor-not-allowed disabled:opacity-50';

function ToggleCard({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
        checked
          ? 'border-cyan-500/35 bg-cyan-500/[0.07]'
          : 'border-zinc-800 bg-[#090a0d] hover:border-zinc-700'
      }`}
    >
      <span className="min-w-0">
        <span className={`block text-[12px] font-medium ${checked ? 'text-cyan-100' : 'text-zinc-300'}`}>{label}</span>
        <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{hint}</span>
      </span>
      <span
        className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-cyan-400' : 'bg-zinc-700'
        }`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-[3px] h-3 w-3 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[17px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

function PresetButton({
  preset,
  active,
  onSelect,
  className = '',
}: {
  preset: GraphPreset;
  active: boolean;
  onSelect: () => void;
  className?: string;
}) {
  const Icon = PRESET_ICONS[preset.id];
  return (
    <button
      type="button"
      onClick={onSelect}
      title={preset.description}
      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[12px] font-medium transition-colors ${className} ${
        active
          ? 'border-cyan-500/45 bg-cyan-500/[0.09] text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.08)]'
          : 'border-zinc-800 bg-[#090a0d] text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
      }`}
    >
      <Icon size={14} className={active ? 'shrink-0 text-cyan-300' : 'shrink-0 text-zinc-500'} />
      <span className="truncate">{preset.name}</span>
    </button>
  );
}

export default function Sidebar({
  open,
  onToggleOpen,
  algorithmId,
  onSelectAlgorithm,
  activePreset,
  onSelectPreset,
  graph,
  startNode,
  targetNode,
  onStartChange,
  onTargetChange,
  onToggleDirected,
  onToggleWeighted,
  inputText,
  onInputTextChange,
  onApplyInput,
  inputError,
}: SidebarProps) {
  const meta = getAlgorithm(algorithmId).meta;

  return (
    <aside className="panel-surface flex w-full shrink-0 flex-col border-b lg:h-full lg:w-[320px] lg:border-b-0 lg:border-r">
      <div className="flex shrink-0 items-center gap-3 border-b border-zinc-800/80 px-4 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-300 shadow-glow">
          <Waypoints size={20} strokeWidth={2.1} />
        </div>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold tracking-tight text-white">GraphLab</div>
          <div className="truncate text-[11px] text-zinc-500">Algorithms Visualizer · Phase 1</div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-controls="sidebar-config"
          className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white lg:hidden"
        >
          {open ? <X size={14} /> : <SlidersHorizontal size={14} />}
          {open ? 'Close' : 'Configure'}
        </button>
        <span className="ml-auto hidden shrink-0 rounded-md border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-zinc-500 xl:inline">
          cp
        </span>
      </div>

      <div
        id="sidebar-config"
        className={`${open ? 'block' : 'hidden'} min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 lg:block`}
      >
        <section>
          <div className="section-label mb-2.5">Algorithms</div>
          <div className="space-y-3.5">
            {CATEGORY_ORDER.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              const entries = ALGORITHMS.filter((entry) => entry.meta.category === category);
              return (
                <div key={category}>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-medium text-zinc-400">
                    <Icon size={12} className="text-zinc-500" />
                    {category}
                  </div>
                  <div className="space-y-1">
                    {entries.map(({ meta: item }) => {
                      const selected = item.id === algorithmId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectAlgorithm(item.id)}
                          aria-pressed={selected}
                          className={`group flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-[7px] text-left text-[12.5px] font-medium transition-colors ${
                            selected
                              ? 'border-cyan-500/40 bg-cyan-500/[0.085] text-cyan-50'
                              : 'border-transparent text-zinc-400 hover:border-zinc-800 hover:bg-zinc-900/70 hover:text-zinc-100'
                          }`}
                        >
                          <span className="truncate">{item.name}</span>
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                              selected ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]' : 'bg-zinc-700 group-hover:bg-zinc-500'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="border-t border-zinc-800/70 pt-4">
          <div className="section-label mb-2.5">Graph presets</div>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((preset, index) => (
              <PresetButton
                key={preset.id}
                preset={preset}
                active={activePreset === preset.id}
                onSelect={() => onSelectPreset(preset.id)}
                className={index === PRESETS.length - 1 && PRESETS.length % 2 === 1 ? 'col-span-2' : ''}
              />
            ))}
          </div>
        </section>

        <section className="border-t border-zinc-800/70 pt-4">
          <div className="section-label mb-2.5">Graph settings</div>
          <div className="grid grid-cols-2 gap-1.5">
            <ToggleCard
              label="Directed"
              hint="one-way edges"
              checked={graph.directed}
              onChange={onToggleDirected}
            />
            <ToggleCard
              label="Weighted"
              hint="show edge weights"
              checked={graph.weighted}
              onChange={onToggleWeighted}
            />
          </div>

          <div className={`mt-2 grid gap-2 ${meta.usesEnd ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <label className="block min-w-0">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                Start node
              </span>
              <select
                className={selectClass}
                value={startNode}
                disabled={graph.nodes.length === 0}
                onChange={(event) => onStartChange(event.target.value)}
              >
                {graph.nodes.length === 0 && <option value="">no nodes</option>}
                {graph.nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.label}
                  </option>
                ))}
              </select>
            </label>
            {meta.usesEnd && (
              <label className="block min-w-0">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                  Target node
                </span>
                <select
                  className={selectClass}
                  value={targetNode ?? ''}
                  disabled={graph.nodes.length === 0}
                  onChange={(event) => onTargetChange(event.target.value === '' ? null : event.target.value)}
                >
                  <option value="">None</option>
                  {graph.nodes.map((node) => (
                    <option key={node.id} value={node.id}>
                      {node.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {!meta.usesEnd && (
            <p className="mt-2 text-[10.5px] leading-4 text-zinc-600">
              {meta.name} does not use a target node.
            </p>
          )}
        </section>

        <section className="border-t border-zinc-800/70 pt-4">
          <div className="section-label mb-2.5">Graph input</div>
          <textarea
            value={inputText}
            onChange={(event) => onInputTextChange(event.target.value)}
            spellCheck={false}
            rows={7}
            aria-label="Graph input"
            placeholder={'n m\nu v [w]\n...'}
            className="w-full resize-y rounded-xl border border-zinc-800 bg-[#090a0d] p-3 font-mono text-[11.5px] leading-5 text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 focus:border-cyan-500/50"
          />
          {inputError && (
            <div className="mt-2 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/[0.07] px-2.5 py-2 text-[11px] leading-4 text-rose-200">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">{inputError}</span>
            </div>
          )}
          <button
            type="button"
            onClick={onApplyInput}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-100 transition-colors hover:border-cyan-400/50 hover:bg-cyan-500/15"
          >
            <Check size={14} />
            Apply input
          </button>
          <p className="mt-2 text-[10.5px] leading-4 text-zinc-500">
            First line <span className="font-mono text-zinc-400">n m</span>, then m lines{' '}
            <span className="font-mono text-zinc-400">u v [w]</span>. Integer weights, no commas. Use node 0 for
            0-indexing; otherwise input is read as 1-indexed. Up to 16 nodes and 64 edges.
          </p>
        </section>

        <div className="border-t border-zinc-800/70 pt-4 lg:hidden">
          <button
            type="button"
            onClick={onToggleOpen}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X size={14} />
            Close configuration · view graph
          </button>
          <div className="h-36" aria-hidden="true" />
        </div>
      </div>
    </aside>
  );
}
