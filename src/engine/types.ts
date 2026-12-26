export const MIN_NODES = 1;
export const MAX_NODES = 16;
export const MAX_EDGES = 64;
export const MAX_ABS_WEIGHT = 1_000_000_000;

export interface GraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  weight: number;
}

export interface GraphIR {
  nodes: GraphNode[];
  edges: GraphEdge[];
  directed: boolean;
  weighted: boolean;
}

export type NodeVisualState =
  | 'unvisited'
  | 'frontier'
  | 'active'
  | 'visited'
  | 'path'
  | 'negative';

export type EdgeVisualState =
  | 'default'
  | 'considered'
  | 'rejected'
  | 'tree'
  | 'relaxed'
  | 'mst'
  | 'path'
  | 'cycle'
  | 'negative';

export type Tone = 'neutral' | 'info' | 'active' | 'good' | 'warn' | 'bad';

export interface AuxListItem {
  value: string;
  tone?: Tone;
  sub?: string;
}

export interface AuxList {
  title: string;
  kind: 'queue' | 'deque' | 'stack' | 'heap' | 'sorted' | 'chips';
  items: AuxListItem[];
  note?: string;
  emptyText?: string;
}

export interface AuxTableRow {
  cells: Array<string | number>;
  tone?: Tone;
  active?: boolean;
}

export interface AuxTable {
  title: string;
  columns: string[];
  rows: AuxTableRow[];
  note?: string;
}

export interface AuxMatrix {
  title: string;
  rowLabels: string[];
  colLabels: string[];
  values: Array<Array<string | number>>;
  highlightRows?: number[];
  highlightCols?: number[];
  highlightCells?: Array<[number, number]>;
  cellTones?: Record<string, Tone>;
  note?: string;
}

export interface AuxStat {
  label: string;
  value: string;
  tone?: Tone;
}

export interface AuxState {
  lists?: AuxList[];
  tables?: AuxTable[];
  matrices?: AuxMatrix[];
  stats?: AuxStat[];
  note?: string;
}

/**
 * One immutable snapshot of an algorithm run. `stepIndex` is zero-based and
 * `line` is the one-based line in the algorithm's C++ reference implementation.
 */
export interface TraceFrame {
  stepIndex: number;
  line: number;
  message: string;
  nodeStates: Record<string, NodeVisualState>;
  edgeStates: Record<string, EdgeVisualState>;
  auxState: AuxState;
  nodeValues?: Record<string, string>;
}

export type AlgorithmId =
  | 'bfs'
  | 'dfs'
  | 'zero-one-bfs'
  | 'topological-sort'
  | 'dsu'
  | 'kruskal'
  | 'prim'
  | 'dijkstra'
  | 'bellman-ford'
  | 'floyd-warshall';

export type AlgorithmCategory =
  | 'Traversal'
  | 'Shortest Paths'
  | 'Minimum Spanning Tree'
  | 'Ordering & Sets';

export type AlgorithmFn = (graph: GraphIR, startNode: string, endNode?: string) => TraceFrame[];

export const INF = 2 ** 60;

export function labelOf(graph: GraphIR, id: string): string {
  return graph.nodes.find((n) => n.id === id)?.label ?? id;
}

export function displayDist(value: number): string {
  return value >= INF / 2 ? '∞' : String(value);
}
