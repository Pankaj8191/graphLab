import { useEffect, useMemo, useState } from 'react';
import { ListTree, Network, Route, Waypoints } from 'lucide-react';
import BottomBar from './components/BottomBar';
import GraphCanvas from './components/GraphCanvas';
import RightPanel from './components/RightPanel';
import Sidebar from './components/Sidebar';
import {
  getAlgorithm,
  runAlgorithm,
  validateAlgorithm,
  type ValidationIssue,
} from './engine/algorithms';
import {
  graphStructureKey,
  nextEdgeId,
  nextNodeLabel,
  parseGraphInput,
  serializeGraphInput,
} from './engine/parser';
import { cloneGraph, getPreset, isPresetId, type PresetId } from './engine/presets';
import type { AlgorithmCategory, AlgorithmId, GraphIR, TraceFrame } from './engine/types';
import { MAX_EDGES, MAX_NODES } from './engine/types';
import { loadInitialState, savePersistedState, type PersistedState } from './lib/persistence';
import { loadSolvedProblems, saveSolvedProblems } from './lib/practiceProgress';

const CATEGORY_ICONS: Record<AlgorithmCategory, typeof Route> = {
  Traversal: Route,
  'Shortest Paths': Waypoints,
  'Minimum Spanning Tree': Network,
  'Ordering & Sets': ListTree,
};

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [graph, setGraph] = useState<GraphIR>(initial.graph);
  const [algorithmId, setAlgorithmId] = useState<AlgorithmId>(initial.algorithmId);
  const [startNode, setStartNode] = useState<string>(initial.startNode);
  const [targetNode, setTargetNode] = useState<string | null>(initial.targetNode);
  const [speed, setSpeed] = useState<number>(initial.speed);
  const [activePreset, setActivePreset] = useState<PresetId | null>(initial.presetId);
  const [solvedProblems, setSolvedProblems] = useState<ReadonlySet<string>>(() => loadSolvedProblems());

  const [inputText, setInputText] = useState<string>(() => serializeGraphInput(initial.graph));
  const [inputError, setInputError] = useState<string | null>(null);

  const [fitSignal, setFitSignal] = useState(0);
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const meta = getAlgorithm(algorithmId).meta;
  const CategoryIcon = CATEGORY_ICONS[meta.category];

  // Coordinates are excluded from the trace fingerprint, so dragging a node
  // never restarts or recomputes the algorithm run.
  const structureKey = useMemo(() => graphStructureKey(graph), [graph]);
  const structuralGraph = useMemo<GraphIR>(
    () => ({
      nodes: graph.nodes.map((node) => ({ id: node.id, label: node.label, x: 0, y: 0 })),
      edges: graph.edges.map((edge) => ({ ...edge })),
      directed: graph.directed,
      weighted: graph.weighted,
    }),
    [structureKey],
  );
  const inputSnapshot = useMemo(() => serializeGraphInput(graph), [structureKey]);

  // Keep the paste box in sync with structural edits (presets, toggles, add/delete, apply).
  // Plain typing does not change inputSnapshot, so unfinished text is never overwritten.
  useEffect(() => {
    setInputText(inputSnapshot);
    setInputError(null);
  }, [inputSnapshot]);

  const validation = useMemo(
    () => validateAlgorithm(algorithmId, structuralGraph),
    [algorithmId, structuralGraph],
  );

  const { frames, runtimeError } = useMemo<{ frames: TraceFrame[]; runtimeError: string | null }>(() => {
    if (validation) return { frames: [], runtimeError: null };
    try {
      return {
        frames: runAlgorithm(algorithmId, structuralGraph, startNode, targetNode ?? undefined),
        runtimeError: null,
      };
    } catch (error) {
      return {
        frames: [],
        runtimeError: error instanceof Error ? error.message : 'Unknown error while building the trace.',
      };
    }
  }, [algorithmId, structuralGraph, startNode, targetNode, validation]);

  const issue: ValidationIssue | null =
    validation ?? (runtimeError ? { message: `Could not build the trace: ${runtimeError}` } : null);

  const totalSteps = frames.length;
  const safeIndex = totalSteps > 0 ? Math.min(Math.max(step, 0), totalSteps - 1) : 0;
  const frame = totalSteps > 0 ? frames[safeIndex] : null;

  // A new algorithm, endpoint, or graph structure starts the playback from the beginning.
  useEffect(() => {
    setStep(0);
    setIsPlaying(false);
  }, [algorithmId, startNode, targetNode, structureKey]);

  // Step-by-step autoplay.
  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return;
    if (step >= totalSteps - 1) {
      setIsPlaying(false);
      return;
    }
    const delay = Math.max(80, 700 / speed);
    const timer = window.setTimeout(() => {
      setStep((previous) => Math.min(previous + 1, totalSteps - 1));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [isPlaying, step, totalSteps, speed]);

  // Persist graph, algorithm choice, endpoints, and speed. The URL hash mirrors the
  // same payload so refreshing or sharing the link restores the session.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      savePersistedState({
        graph,
        algorithmId,
        startNode,
        targetNode,
        speed,
        presetId: activePreset,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [graph, algorithmId, startNode, targetNode, speed, activePreset]);

  // Practice progress is stored separately in localStorage, so it does not
  // grow the shareable URL hash or touch the graph session.
  useEffect(() => {
    saveSolvedProblems(solvedProblems);
  }, [solvedProblems]);

  const handleToggleProblemSolved = (problemId: string) => {
    setSolvedProblems((previous) => {
      const next = new Set(previous);
      if (next.has(problemId)) next.delete(problemId);
      else next.add(problemId);
      return next;
    });
  };

  const handleReset = () => {
    setIsPlaying(false);
    setStep(0);
  };

  const handlePrev = () => {
    if (totalSteps === 0) return;
    setIsPlaying(false);
    setStep(Math.max(0, safeIndex - 1));
  };

  const handleNext = () => {
    if (totalSteps === 0) return;
    setIsPlaying(false);
    setStep(Math.min(totalSteps - 1, safeIndex + 1));
  };

  const handleTogglePlay = () => {
    if (totalSteps === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (safeIndex >= totalSteps - 1) setStep(0);
    setIsPlaying(true);
  };

  const handleScrub = (next: number) => {
    if (totalSteps === 0) return;
    setIsPlaying(false);
    setStep(Math.min(totalSteps - 1, Math.max(0, Math.round(next))));
  };

  const handleSpeedChange = (next: number) => {
    setSpeed(Math.min(4, Math.max(0.25, next)));
  };

  // Keyboard playback: Space = play/pause, arrows = prev/next, Home = reset.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return;
      if (totalSteps === 0) return;

      if (event.key === ' ' || event.code === 'Space') {
        event.preventDefault();
        if (isPlaying) {
          setIsPlaying(false);
        } else {
          if (safeIndex >= totalSteps - 1) setStep(0);
          setIsPlaying(true);
        }
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setIsPlaying(false);
        setStep(Math.min(totalSteps - 1, safeIndex + 1));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setIsPlaying(false);
        setStep(Math.max(0, safeIndex - 1));
      } else if (event.key === 'Home') {
        event.preventDefault();
        setIsPlaying(false);
        setStep(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [totalSteps, isPlaying, safeIndex]);

  // On small screens the sidebar is a collapsible configuration drawer.
  // Closing it through navigation also brings the canvas back into view.
  const closeSidebar = () => {
    setSidebarOpen(false);
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleSidebar = () => {
    if (sidebarOpen) closeSidebar();
    else setSidebarOpen(true);
  };

  const loadPreset = (presetId: PresetId) => {
    const preset = getPreset(presetId);
    closeSidebar();
    setGraph(cloneGraph(preset.graph));
    setActivePreset(preset.id);
    setStartNode(preset.start);
    setTargetNode(preset.target);
    setInputError(null);
    setStep(0);
    setIsPlaying(false);
    setFitSignal((value) => value + 1);
  };

  const handleUsePreset = (presetId: string) => {
    if (isPresetId(presetId)) loadPreset(presetId);
  };

  const handleSelectAlgorithm = (id: AlgorithmId) => {
    closeSidebar();
    setAlgorithmId(id);
    setIsPlaying(false);
  };

  const handleToggleDirected = () => {
    setGraph((previous) => ({ ...previous, directed: !previous.directed }));
    setActivePreset(null);
  };

  const handleToggleWeighted = () => {
    setGraph((previous) => {
      const nextWeighted = !previous.weighted;
      return {
        ...previous,
        weighted: nextWeighted,
        edges: nextWeighted ? previous.edges : previous.edges.map((edge) => ({ ...edge, weight: 1 })),
      };
    });
    setActivePreset(null);
  };

  const handleApplyInput = () => {
    const result = parseGraphInput(inputText, { directed: graph.directed, weighted: graph.weighted });
    if (!result.ok) {
      setInputError(result.error);
      return;
    }
    const nextGraph = result.graph;
    const ids = new Set(nextGraph.nodes.map((node) => node.id));
    const nextStart = ids.has(startNode) ? startNode : nextGraph.nodes[0]?.id ?? '';
    let nextTarget: string | null;
    if (targetNode && ids.has(targetNode)) {
      nextTarget = targetNode;
    } else {
      nextTarget = [...nextGraph.nodes].reverse().find((node) => node.id !== nextStart)?.id ?? null;
    }

    closeSidebar();
    setGraph(nextGraph);
    setActivePreset(null);
    setInputError(null);
    setInputText(serializeGraphInput(nextGraph));
    setStartNode(nextStart);
    setTargetNode(nextTarget);
    setStep(0);
    setIsPlaying(false);
    setFitSignal((value) => value + 1);
  };

  const handleMoveNode = (id: string, x: number, y: number) => {
    setGraph((previous) => ({
      ...previous,
      nodes: previous.nodes.map((node) => (node.id === id ? { ...node, x, y } : node)),
    }));
  };

  const handleAddNode = (x: number, y: number) => {
    setGraph((previous) => {
      if (previous.nodes.length >= MAX_NODES) return previous;
      const label = nextNodeLabel(previous.nodes);
      return { ...previous, nodes: [...previous.nodes, { id: label, label, x, y }] };
    });
    setActivePreset(null);
  };

  const handleAddEdge = (from: string, to: string, weight: number) => {
    setGraph((previous) => {
      if (previous.edges.length >= MAX_EDGES) return previous;
      if (!previous.nodes.some((node) => node.id === from) || !previous.nodes.some((node) => node.id === to)) {
        return previous;
      }
      return {
        ...previous,
        edges: [...previous.edges, { id: nextEdgeId(previous.edges), from, to, weight }],
      };
    });
    setActivePreset(null);
  };

  const handleDeleteNode = (id: string) => {
    const remaining = graph.nodes.filter((node) => node.id !== id);
    setGraph((previous) => ({
      ...previous,
      nodes: previous.nodes.filter((node) => node.id !== id),
      edges: previous.edges.filter((edge) => edge.from !== id && edge.to !== id),
    }));
    if (remaining.length === 0) {
      setStartNode('');
      setTargetNode(null);
    } else {
      if (startNode === id) setStartNode(remaining[0].id);
      if (targetNode === id) setTargetNode(null);
    }
    setActivePreset(null);
  };

  const handleDeleteEdge = (id: string) => {
    setGraph((previous) => ({ ...previous, edges: previous.edges.filter((edge) => edge.id !== id) }));
    setActivePreset(null);
  };

  const explanation =
    issue?.message ??
    frame?.message ??
    'No steps to show. Adjust the graph or choose another algorithm.';

  const nodeCount = graph.nodes.length;
  const edgeCount = graph.edges.length;

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#08090c] text-zinc-200 lg:h-screen lg:flex-row lg:overflow-hidden">
      <Sidebar
        open={sidebarOpen}
        onToggleOpen={handleToggleSidebar}
        algorithmId={algorithmId}
        onSelectAlgorithm={handleSelectAlgorithm}
        activePreset={activePreset}
        onSelectPreset={loadPreset}
        graph={graph}
        startNode={startNode}
        targetNode={targetNode}
        onStartChange={setStartNode}
        onTargetChange={setTargetNode}
        onToggleDirected={handleToggleDirected}
        onToggleWeighted={handleToggleWeighted}
        inputText={inputText}
        onInputTextChange={(value) => {
          setInputText(value);
          if (inputError) setInputError(null);
        }}
        onApplyInput={handleApplyInput}
        inputError={inputError}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#0b0c10] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <CategoryIcon size={15} className="shrink-0 text-cyan-300" />
            <h1 className="truncate text-[13px] font-semibold tracking-tight text-zinc-100">{meta.name}</h1>
            <span className="hidden shrink-0 rounded-md border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 sm:inline">
              {meta.category}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] text-zinc-500">
            <span>
              {nodeCount} node{nodeCount === 1 ? '' : 's'}
            </span>
            <span className="text-zinc-700">·</span>
            <span>
              {edgeCount} edge{edgeCount === 1 ? '' : 's'}
            </span>
            <span className="hidden text-zinc-700 sm:inline">·</span>
            <span className="hidden sm:inline">{graph.directed ? 'directed' : 'undirected'}</span>
            <span className="hidden text-zinc-700 md:inline">·</span>
            <span className="hidden md:inline">{graph.weighted ? 'weighted' : 'unweighted'}</span>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col pb-[172px] lg:flex-row lg:pb-0">
          <main className="relative h-[56vh] min-h-[460px] w-full shrink-0 lg:h-auto lg:min-h-0 lg:flex-1">
            <GraphCanvas
              graph={graph}
              frame={frame}
              startNode={startNode}
              targetNode={targetNode}
              fitSignal={fitSignal}
              onMoveNode={handleMoveNode}
              onAddNode={handleAddNode}
              onAddEdge={handleAddEdge}
              onDeleteNode={handleDeleteNode}
              onDeleteEdge={handleDeleteEdge}
            />
          </main>

          <RightPanel
            meta={meta}
            frame={frame}
            stepIndex={safeIndex}
            totalSteps={totalSteps}
            issue={issue}
            onUsePreset={handleUsePreset}
            solvedProblems={solvedProblems}
            onToggleSolved={handleToggleProblemSolved}
          />
        </div>

        <div className="fixed inset-x-0 bottom-0 z-40 lg:static lg:z-auto">
          <BottomBar
            message={explanation}
            issue={issue}
            currentStep={safeIndex}
            totalSteps={totalSteps}
            isPlaying={isPlaying}
            speed={speed}
            onReset={handleReset}
            onPrev={handlePrev}
            onTogglePlay={handleTogglePlay}
            onNext={handleNext}
            onSpeedChange={handleSpeedChange}
            onScrub={handleScrub}
          />
        </div>
      </div>
    </div>
  );
}
