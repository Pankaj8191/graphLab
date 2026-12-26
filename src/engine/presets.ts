import type { GraphEdge, GraphIR, GraphNode } from './types';

export type PresetId = 'weighted' | 'zero-one' | 'dag' | 'negative-cycle' | 'disconnected';

export interface GraphPreset {
  id: PresetId;
  name: string;
  description: string;
  start: string;
  target: string | null;
  graph: GraphIR;
}

type EdgeSpec = [from: number, to: number, weight?: number];

function makeNode(label: number, x: number, y: number): GraphNode {
  return { id: String(label), label: String(label), x, y };
}

function makeEdges(specs: EdgeSpec[]): GraphEdge[] {
  return specs.map(([from, to, weight], index) => ({
    id: `e${index + 1}`,
    from: String(from),
    to: String(to),
    weight: weight ?? 1,
  }));
}

function makePreset(
  id: PresetId,
  name: string,
  description: string,
  start: string,
  target: string | null,
  directed: boolean,
  weighted: boolean,
  nodeSpecs: Array<[number, number, number]>,
  edgeSpecs: EdgeSpec[],
): GraphPreset {
  return {
    id,
    name,
    description,
    start,
    target,
    graph: {
      nodes: nodeSpecs.map(([label, x, y]) => makeNode(label, x, y)),
      edges: makeEdges(edgeSpecs),
      directed,
      weighted,
    },
  };
}

export const PRESETS: GraphPreset[] = [
  makePreset(
    'weighted',
    'Weighted graph',
    'A connected, undirected graph with positive weights. Good for Dijkstra, Prim, and Kruskal.',
    '0',
    '7',
    false,
    true,
    [
      [0, 110, 280],
      [1, 270, 150],
      [2, 270, 410],
      [3, 460, 110],
      [4, 470, 280],
      [5, 470, 450],
      [6, 670, 190],
      [7, 700, 390],
    ],
    [
      [0, 1, 4],
      [0, 2, 2],
      [1, 2, 1],
      [1, 3, 5],
      [2, 3, 8],
      [2, 5, 10],
      [3, 4, 2],
      [3, 6, 6],
      [4, 5, 3],
      [4, 6, 1],
      [4, 7, 7],
      [5, 7, 4],
      [6, 7, 2],
    ],
  ),
  makePreset(
    'zero-one',
    '0-1 graph',
    'An undirected graph where every edge weighs 0 or 1. Built for 0-1 BFS.',
    '0',
    '7',
    false,
    true,
    [
      [0, 110, 170],
      [1, 310, 170],
      [2, 510, 170],
      [3, 710, 170],
      [4, 110, 430],
      [5, 310, 430],
      [6, 510, 430],
      [7, 710, 430],
    ],
    [
      [0, 1, 0],
      [1, 2, 1],
      [2, 3, 0],
      [0, 4, 1],
      [1, 5, 0],
      [2, 6, 1],
      [3, 7, 0],
      [4, 5, 1],
      [5, 6, 0],
      [6, 7, 1],
      [1, 6, 0],
    ],
  ),
  makePreset(
    'dag',
    'DAG',
    'A directed acyclic graph with layered edges. Built for topological sort.',
    '0',
    null,
    true,
    false,
    [
      [0, 90, 150],
      [1, 90, 410],
      [2, 290, 90],
      [3, 300, 280],
      [4, 290, 470],
      [5, 520, 180],
      [6, 520, 390],
      [7, 740, 285],
    ],
    [
      [0, 2],
      [0, 3],
      [1, 3],
      [1, 4],
      [2, 5],
      [3, 5],
      [3, 6],
      [4, 6],
      [5, 7],
      [6, 7],
    ],
  ),
  makePreset(
    'negative-cycle',
    'Negative cycle',
    'A directed graph with a reachable negative cycle (1 → 2 → 3 → 1). Built for Bellman-Ford.',
    '0',
    '4',
    true,
    true,
    [
      [0, 110, 285],
      [1, 300, 140],
      [2, 490, 285],
      [3, 300, 430],
      [4, 690, 285],
    ],
    [
      [0, 1, 2],
      [1, 2, -3],
      [2, 3, -1],
      [3, 1, -2],
      [0, 2, 4],
      [2, 4, 3],
      [3, 4, 1],
    ],
  ),
  makePreset(
    'disconnected',
    'Disconnected',
    'Three components plus an isolated node. Tests full component traversal, spanning forests, and unreachable targets.',
    '0',
    '9',
    false,
    true,
    [
      [0, 85, 110],
      [1, 235, 80],
      [2, 150, 260],
      [3, 330, 210],
      [4, 520, 100],
      [5, 720, 110],
      [6, 615, 285],
      [7, 155, 450],
      [8, 350, 465],
      [9, 640, 460],
    ],
    [
      [0, 1, 4],
      [0, 2, 2],
      [1, 2, 1],
      [1, 3, 5],
      [2, 3, 8],
      [4, 5, 3],
      [5, 6, 2],
      [4, 6, 7],
      [7, 8, 6],
    ],
  ),
];

export const DEFAULT_PRESET_ID: PresetId = 'weighted';

export function getPreset(id: PresetId): GraphPreset {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}

export function isPresetId(value: unknown): value is PresetId {
  return typeof value === 'string' && PRESETS.some((preset) => preset.id === value);
}

export function cloneGraph(graph: GraphIR): GraphIR {
  return {
    nodes: graph.nodes.map((node) => ({ ...node })),
    edges: graph.edges.map((edge) => ({ ...edge })),
    directed: graph.directed,
    weighted: graph.weighted,
  };
}
