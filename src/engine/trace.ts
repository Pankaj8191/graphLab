import type {
  AuxState,
  EdgeVisualState,
  GraphIR,
  NodeVisualState,
  TraceFrame,
} from './types';

/** Builds an immutable trace frame list while an algorithm mutates its working state. */
export class TraceBuilder {
  readonly nodeStates: Record<string, NodeVisualState> = {};
  readonly edgeStates: Record<string, EdgeVisualState> = {};
  readonly nodeValues: Record<string, string> = {};
  readonly frames: TraceFrame[] = [];

  constructor(readonly graph: GraphIR) {
    for (const node of graph.nodes) this.nodeStates[node.id] = 'unvisited';
    for (const edge of graph.edges) this.edgeStates[edge.id] = 'default';
  }

  setNode(id: string, state: NodeVisualState): void {
    if (id in this.nodeStates) this.nodeStates[id] = state;
  }

  setAllNodes(state: NodeVisualState): void {
    for (const node of this.graph.nodes) this.nodeStates[node.id] = state;
  }

  setEdge(id: string, state: EdgeVisualState): void {
    if (id in this.edgeStates) this.edgeStates[id] = state;
  }

  setValue(id: string, value: string | undefined): void {
    if (value === undefined) delete this.nodeValues[id];
    else this.nodeValues[id] = value;
  }

  add(line: number, message: string, auxState: AuxState): void {
    this.frames.push({
      stepIndex: this.frames.length,
      line,
      message,
      nodeStates: { ...this.nodeStates },
      edgeStates: { ...this.edgeStates },
      auxState,
      nodeValues: { ...this.nodeValues },
    });
  }
}

/** Returns a function that resolves the first C++ line containing `needle` (one-based). */
export function codeLines(code: string): (needle: string) => number {
  const lines = code.split('\n');
  return (needle: string) => {
    const index = lines.findIndex((line) => line.includes(needle));
    if (index === -1) {
      throw new Error(`Reference code line not found: ${needle}`);
    }
    return index + 1;
  };
}

export function orderFromStart(graph: GraphIR, startId: string): string[] {
  const ids = graph.nodes.map((n) => n.id);
  return [startId, ...ids.filter((id) => id !== startId)].filter((id) => ids.includes(id));
}

export interface AdjEntry {
  to: string;
  weight: number;
  edgeId: string;
}

/** Weighted adjacency list. Undirected edges appear in both directions. */
export function buildAdjacency(graph: GraphIR): Map<string, AdjEntry[]> {
  const adj = new Map<string, AdjEntry[]>();
  for (const node of graph.nodes) adj.set(node.id, []);
  for (const edge of graph.edges) {
    adj.get(edge.from)?.push({ to: edge.to, weight: edge.weight, edgeId: edge.id });
    if (!graph.directed) {
      adj.get(edge.to)?.push({ to: edge.from, weight: edge.weight, edgeId: edge.id });
    }
  }
  return adj;
}

/** Unweighted adjacency list, used by BFS, DFS, and topological sort. */
export function buildNeighborList(graph: GraphIR): Map<string, AdjEntry[]> {
  return buildAdjacency(graph);
}

/** Resets temporary highlight states back to `default` (or `relaxed` for kept tree edges). */
export function clearTransientEdges(
  builder: TraceBuilder,
  keep: (edgeId: string) => boolean = () => false,
): void {
  for (const edge of builder.graph.edges) {
    const state = builder.edgeStates[edge.id];
    if (state === 'considered' || state === 'rejected') {
      builder.edgeStates[edge.id] = keep(edge.id) ? 'relaxed' : 'default';
    }
  }
}

export function sortedHeap<T extends { key: number; nodeId: string; order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.key - b.key || a.order - b.order);
}
