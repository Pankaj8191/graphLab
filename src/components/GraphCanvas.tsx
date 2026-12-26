import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Maximize2, MousePointer2, Network, Plus, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import type { EdgeVisualState, GraphIR, GraphNode, NodeVisualState, TraceFrame } from '../engine/types';
import { MAX_ABS_WEIGHT, MAX_EDGES, MAX_NODES } from '../engine/types';
import {
  EDGE_STYLES,
  NODE_RADIUS,
  NODE_STYLES,
  buildEdgeGeometries,
  type EdgeGeometry,
} from './graphGeometry';

interface GraphCanvasProps {
  graph: GraphIR;
  frame: TraceFrame | null;
  startNode: string;
  targetNode: string | null;
  fitSignal: number;
  onMoveNode: (id: string, x: number, y: number) => void;
  onAddNode: (x: number, y: number) => void;
  onAddEdge: (from: string, to: string, weight: number) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
}

type Mode = 'select' | 'add-node' | 'add-edge' | 'delete';

interface View {
  x: number;
  y: number;
  k: number;
}

type Interaction =
  | {
      kind: 'pan';
      pointerId: number;
      startX: number;
      startY: number;
      origin: View;
      moved: boolean;
    }
  | {
      kind: 'drag';
      pointerId: number;
      nodeId: string;
      startX: number;
      startY: number;
      origin: { x: number; y: number };
      moved: boolean;
    };

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.8;

const MODE_OPTIONS: Array<{
  id: Mode;
  label: string;
  icon: typeof MousePointer2;
  hint: string;
}> = [
  {
    id: 'select',
    label: 'Select',
    icon: MousePointer2,
    hint: 'Drag nodes to move them. Drag empty space to pan. Scroll to zoom.',
  },
  {
    id: 'add-node',
    label: 'Add node',
    icon: Plus,
    hint: 'Click an empty spot on the canvas to place a new node.',
  },
  {
    id: 'add-edge',
    label: 'Add edge',
    icon: Network,
    hint: 'Click a node, then a second node. Click the same node twice for a self-loop.',
  },
  {
    id: 'delete',
    label: 'Delete',
    icon: Trash2,
    hint: 'Click a node or an edge to remove it. Clicking a node also removes its edges.',
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseWeightInput(value: string): number {
  const trimmed = value.trim();
  if (trimmed === '') return 1;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return 1;
  return clamp(Math.trunc(parsed), -MAX_ABS_WEIGHT, MAX_ABS_WEIGHT);
}

function edgeStateStyle(state: EdgeVisualState | undefined) {
  return EDGE_STYLES[state ?? 'default'] ?? EDGE_STYLES.default;
}

const legendNodes: Array<{ label: string; state: NodeVisualState }> = [
  { label: 'Unvisited', state: 'unvisited' },
  { label: 'In queue / heap', state: 'frontier' },
  { label: 'Active', state: 'active' },
  { label: 'Settled', state: 'visited' },
  { label: 'Path', state: 'path' },
  { label: 'Negative', state: 'negative' },
];

export default function GraphCanvas({
  graph,
  frame,
  startNode,
  targetNode,
  fitSignal,
  onMoveNode,
  onAddNode,
  onAddEdge,
  onDeleteNode,
  onDeleteEdge,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const graphRef = useRef(graph);
  graphRef.current = graph;

  const [mode, setMode] = useState<Mode>('select');
  const [edgeSource, setEdgeSource] = useState<string | null>(null);
  const [weightInput, setWeightInput] = useState('1');
  const interactionRef = useRef<Interaction | null>(null);

  const atMaxNodes = graph.nodes.length >= MAX_NODES;
  const atMaxEdges = graph.edges.length >= MAX_EDGES;
  const currentMode = MODE_OPTIONS.find((option) => option.id === mode) ?? MODE_OPTIONS[0];

  const fitView = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const nodes = graphRef.current.nodes;
    if (nodes.length === 0) {
      setView({ x: rect.width / 2 - 450, y: rect.height / 2 - 290, k: 1 });
      return;
    }
    const minX = Math.min(...nodes.map((node) => node.x)) - NODE_RADIUS;
    const maxX = Math.max(...nodes.map((node) => node.x)) + NODE_RADIUS;
    const minY = Math.min(...nodes.map((node) => node.y)) - NODE_RADIUS - 26;
    const maxY = Math.max(...nodes.map((node) => node.y)) + NODE_RADIUS;
    const width = Math.max(maxX - minX, 1);
    const height = Math.max(maxY - minY, 1);
    const padX = rect.width < 560 ? 30 : 54;
    const padY = rect.height < 420 ? 64 : 74;
    const k = clamp(
      Math.min((rect.width - padX * 2) / width, (rect.height - padY * 2) / height),
      0.25,
      1.55,
    );
    setView({
      x: rect.width / 2 - ((minX + maxX) / 2) * k,
      y: rect.height / 2 - ((minY + maxY) / 2) * k,
      k,
    });
  }, []);

  const zoomAt = useCallback((clientX: number, clientY: number, factor: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const current = viewRef.current;
    const nextK = clamp(current.k * factor, MIN_ZOOM, MAX_ZOOM);
    if (nextK === current.k) return;
    const worldX = (mx - current.x) / current.k;
    const worldY = (my - current.y) / current.k;
    setView({ k: nextK, x: mx - worldX * nextK, y: my - worldY * nextK });
  }, []);

  const zoomFromCenter = useCallback(
    (factor: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
    },
    [zoomAt],
  );

  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const current = viewRef.current;
    return {
      x: (clientX - rect.left - current.x) / current.k,
      y: (clientY - rect.top - current.y) / current.k,
    };
  }, []);

  // Fit the graph when a preset or pasted input asks for it, and on first mount.
  useEffect(() => {
    fitView();
  }, [fitSignal, fitView]);

  // Keep the graph framed when the canvas changes size (window resize, panel layout).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    let lastWidth = svg.getBoundingClientRect().width;
    let lastHeight = svg.getBoundingClientRect().height;
    let timer: number | undefined;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      if (Math.abs(rect.width - lastWidth) < 2 && Math.abs(rect.height - lastHeight) < 2) return;
      lastWidth = rect.width;
      lastHeight = rect.height;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fitView(), 90);
    });
    observer.observe(svg);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [fitView]);

  // Wheel zoom needs a non-passive native listener so the page does not scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0014);
      zoomAt(event.clientX, event.clientY, factor);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  useEffect(() => {
    setEdgeSource(null);
  }, [mode]);

  useEffect(() => {
    if (edgeSource && !graph.nodes.some((node) => node.id === edgeSource)) setEdgeSource(null);
  }, [graph.nodes, edgeSource]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEdgeSource(null);
        setMode('select');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const edgeGeometries = useMemo(() => buildEdgeGeometries(graph), [graph.nodes, graph.edges, graph.directed]);

  const releaseCapture = (pointerId: number) => {
    try {
      svgRef.current?.releasePointerCapture(pointerId);
    } catch {
      // The pointer may already be released.
    }
  };

  const handleCanvasPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    try {
      svgRef.current?.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
    interactionRef.current = {
      kind: 'pan',
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: { ...viewRef.current },
      moved: false,
    };
  };

  const handleNodePointerDown = (event: ReactPointerEvent<SVGGElement>, node: GraphNode) => {
    event.stopPropagation();
    if (event.button !== 0) return;

    if (mode === 'select') {
      try {
        svgRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is best-effort.
      }
      interactionRef.current = {
        kind: 'drag',
        pointerId: event.pointerId,
        nodeId: node.id,
        startX: event.clientX,
        startY: event.clientY,
        origin: { x: node.x, y: node.y },
        moved: false,
      };
      return;
    }

    if (mode === 'add-edge') {
      if (graphRef.current.edges.length >= MAX_EDGES) return;
      if (edgeSource === null) {
        setEdgeSource(node.id);
      } else {
        onAddEdge(edgeSource, node.id, parseWeightInput(weightInput));
        setEdgeSource(null);
      }
      return;
    }

    if (mode === 'delete') {
      onDeleteNode(node.id);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    const dx = event.clientX - interaction.startX;
    const dy = event.clientY - interaction.startY;
    if (!interaction.moved && Math.hypot(dx, dy) > 4) interaction.moved = true;
    if (!interaction.moved) return;

    if (interaction.kind === 'pan') {
      setView({
        x: interaction.origin.x + dx,
        y: interaction.origin.y + dy,
        k: interaction.origin.k,
      });
    } else {
      const k = viewRef.current.k;
      onMoveNode(interaction.nodeId, interaction.origin.x + dx / k, interaction.origin.y + dy / k);
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    interactionRef.current = null;
    releaseCapture(event.pointerId);

    if (interaction.kind === 'pan' && !interaction.moved) {
      if (mode === 'add-node') {
        if (graphRef.current.nodes.length >= MAX_NODES) return;
        const point = clientToWorld(event.clientX, event.clientY);
        onAddNode(point.x, point.y);
      } else if (mode === 'add-edge') {
        setEdgeSource(null);
      }
    }
  };

  const handlePointerCancel = (event: ReactPointerEvent<SVGSVGElement>) => {
    const interaction = interactionRef.current;
    if (interaction && interaction.pointerId === event.pointerId) {
      interactionRef.current = null;
      releaseCapture(event.pointerId);
    }
  };

  const edgeEntries = graph.edges
    .map((edge) => ({ edge, geometry: edgeGeometries[edge.id] }))
    .filter((entry): entry is { edge: GraphIR['edges'][number]; geometry: EdgeGeometry } => Boolean(entry.geometry));

  const cursorClass =
    mode === 'select'
      ? 'cursor-grab active:cursor-grabbing'
      : mode === 'add-node' || mode === 'add-edge'
        ? 'cursor-crosshair'
        : 'cursor-default';

  return (
    <div className="relative h-full min-h-[460px] w-full overflow-hidden bg-[#08090c]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(34,211,238,0.065),transparent_58%)]" />

      <svg
        ref={svgRef}
        className={`absolute inset-0 h-full w-full touch-none select-none ${cursorClass}`}
        role="application"
        aria-label="Interactive graph canvas"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <defs>
          <pattern id="graph-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="#27272a" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" fill="url(#graph-dots)" />

        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {edgeEntries.map(({ edge, geometry }) => {
            const style = edgeStateStyle(frame?.edgeStates[edge.id]);
            return (
              <g key={edge.id} pointerEvents="none">
                <path
                  d={geometry.path}
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={style.width}
                  strokeLinecap="round"
                  strokeDasharray={style.dash}
                  opacity={style.opacity}
                />
                {geometry.arrowPoints && (
                  <polygon points={geometry.arrowPoints} fill={style.stroke} opacity={style.opacity} />
                )}
                {graph.weighted && (
                  <text
                    x={geometry.label.x}
                    y={geometry.label.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily='"JetBrains Mono", ui-monospace, monospace'
                    fill={style.label}
                    stroke="#08090c"
                    strokeWidth="5"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {edge.weight}
                  </text>
                )}
                {mode === 'delete' && (
                  <path
                    d={geometry.hitPath}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={18}
                    style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      onDeleteEdge(edge.id);
                    }}
                  />
                )}
              </g>
            );
          })}

          {graph.nodes.map((node) => {
            const state: NodeVisualState = frame?.nodeStates[node.id] ?? 'unvisited';
            const style = NODE_STYLES[state] ?? NODE_STYLES.unvisited;
            const value = frame?.nodeValues?.[node.id];
            const isStart = node.id === startNode;
            const isTarget = node.id === targetNode;
            const isEdgeSource = edgeSource === node.id;
            const badgeWidth = value ? Math.max(28, value.length * 6.4 + 12) : 0;
            const badgeX = node.x + 2;
            const badgeY = node.y - NODE_RADIUS - 24;

            return (
              <g
                key={node.id}
                onPointerDown={(event) => handleNodePointerDown(event, node)}
                style={{
                  cursor:
                    mode === 'delete' || mode === 'add-edge'
                      ? 'pointer'
                      : mode === 'select'
                        ? 'grab'
                        : 'default',
                }}
              >
                {style.haloOpacity > 0 && (
                  <>
                    <circle cx={node.x} cy={node.y} r={NODE_RADIUS + 7} fill={style.halo} opacity={style.haloOpacity * 0.22} />
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={NODE_RADIUS + 5}
                      fill="none"
                      stroke={style.halo}
                      strokeOpacity={style.haloOpacity}
                      strokeWidth={1.5}
                    />
                  </>
                )}

                {isEdgeSource && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={NODE_RADIUS + 6}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    className="animate-soft-pulse"
                  />
                )}

                <circle
                  cx={node.x}
                  cy={node.y}
                  r={NODE_RADIUS}
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth={state === 'unvisited' ? 1.8 : 2.2}
                />
                <text
                  x={node.x}
                  y={node.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="13"
                  fontWeight="600"
                  fontFamily='"JetBrains Mono", ui-monospace, monospace'
                  fill={style.text}
                  pointerEvents="none"
                >
                  {node.label}
                </text>

                {value && (
                  <g pointerEvents="none">
                    <rect
                      x={badgeX}
                      y={badgeY}
                      width={badgeWidth}
                      height={16}
                      rx={8}
                      fill="#0b0c10"
                      stroke={style.stroke}
                      strokeOpacity={0.6}
                      strokeWidth={1}
                    />
                    <text
                      x={badgeX + badgeWidth / 2}
                      y={badgeY + 8}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily='"JetBrains Mono", ui-monospace, monospace'
                      fill={style.text}
                    >
                      {value}
                    </text>
                  </g>
                )}

                {(isStart || isTarget) && (
                  <g pointerEvents="none">
                    {isStart && (
                      <g transform={`translate(${node.x - NODE_RADIUS + 2}, ${node.y + NODE_RADIUS - 7})`}>
                        <rect width={15} height={15} rx={4} fill="#22d3ee" stroke="#083344" strokeWidth={1.4} />
                        <text
                          x={7.5}
                          y={8}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="8.5"
                          fontWeight="700"
                          fontFamily='"JetBrains Mono", ui-monospace, monospace'
                          fill="#083344"
                        >
                          S
                        </text>
                      </g>
                    )}
                    {isTarget && (
                      <g transform={`translate(${node.x + NODE_RADIUS - 16}, ${node.y + NODE_RADIUS - 7})`}>
                        <rect width={15} height={15} rx={4} fill="#e879f9" stroke="#701a75" strokeWidth={1.4} />
                        <text
                          x={7.5}
                          y={8}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="8.5"
                          fontWeight="700"
                          fontFamily='"JetBrains Mono", ui-monospace, monospace'
                          fill="#4a044e"
                        >
                          T
                        </text>
                      </g>
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {graph.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="max-w-xs rounded-2xl border border-dashed border-zinc-700 bg-[#0b0c10]/85 px-5 py-4 text-center backdrop-blur">
            <div className="text-sm font-medium text-zinc-200">The canvas is empty</div>
            <p className="mt-1.5 text-xs leading-5 text-zinc-500">
              Choose <span className="text-cyan-300">Add node</span> and click the canvas, load a preset, or paste
              an edge list in the sidebar.
            </p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-zinc-800/80 bg-[#0c0d11]/90 p-1 shadow-panel backdrop-blur">
            {MODE_OPTIONS.map(({ id, label, icon: Icon }) => {
              const active = mode === id;
              const blocked = (id === 'add-node' && atMaxNodes) || (id === 'add-edge' && atMaxEdges);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  disabled={blocked}
                  title={
                    blocked
                      ? id === 'add-node'
                        ? `Node limit reached (${MAX_NODES})`
                        : `Edge limit reached (${MAX_EDGES})`
                      : label
                  }
                  onClick={() => setMode(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.25)]'
                      : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                  }`}
                >
                  <Icon size={13} strokeWidth={2} />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
            {mode === 'add-edge' && (
              <label className="ml-0.5 flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2 py-1 text-[10.5px] font-medium text-zinc-500">
                w
                <input
                  type="number"
                  step={1}
                  value={weightInput}
                  onChange={(event) => setWeightInput(event.target.value)}
                  onFocus={(event) => event.target.select()}
                  aria-label="Weight for new edges"
                  className="w-14 bg-transparent text-right font-mono text-[11.5px] text-zinc-100 outline-none"
                />
              </label>
            )}
          </div>
          <div className="mt-1.5 hidden max-w-[440px] rounded-md border border-zinc-800/70 bg-[#0b0c10]/80 px-2.5 py-1 text-[10.5px] leading-4 text-zinc-400 backdrop-blur sm:block">
            {mode === 'add-node' && atMaxNodes ? `Node limit reached (${MAX_NODES}). Delete a node to add another.` : null}
            {mode === 'add-edge' && atMaxEdges ? `Edge limit reached (${MAX_EDGES}). Delete an edge to add another.` : null}
            {!(mode === 'add-node' && atMaxNodes) && !(mode === 'add-edge' && atMaxEdges) ? currentMode.hint : null}
          </div>
        </div>

        <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-xl border border-zinc-800/80 bg-[#0c0d11]/90 p-1 shadow-panel backdrop-blur">
          <button
            type="button"
            onClick={() => zoomFromCenter(1 / 1.2)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut size={15} />
          </button>
          <span className="w-11 text-center font-mono text-[10.5px] tabular-nums text-zinc-400">
            {Math.round(view.k * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomFromCenter(1.2)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn size={15} />
          </button>
          <span className="mx-0.5 h-5 w-px bg-zinc-800" />
          <button
            type="button"
            onClick={fitView}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
            title="Fit graph to view"
            aria-label="Fit graph to view"
          >
            <Maximize2 size={13} />
            <span className="hidden sm:inline">Fit</span>
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden max-w-[460px] flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-zinc-800/80 bg-[#0b0c10]/85 px-3 py-2 backdrop-blur md:flex">
        {legendNodes.map(({ label, state }) => (
          <span key={state} className="inline-flex items-center gap-1.5 text-[10px] text-zinc-400">
            <span
              className="h-2.5 w-2.5 rounded-full border"
              style={{ backgroundColor: NODE_STYLES[state].fill, borderColor: NODE_STYLES[state].stroke }}
            />
            {label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-[10px] text-zinc-400">
          <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: EDGE_STYLES.mst.stroke }} />
          Relaxed / MST
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10px] text-zinc-400">
          <span className="w-4 border-t-2 border-dashed" style={{ borderColor: EDGE_STYLES.rejected.stroke }} />
          Skipped
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10px] text-zinc-400">
          <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: EDGE_STYLES.path.stroke }} />
          Shortest path
        </span>
      </div>
    </div>
  );
}
