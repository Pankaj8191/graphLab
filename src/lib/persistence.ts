import { isAlgorithmId } from '../engine/algorithms';
import { cloneGraph, isPresetId, getPreset, type PresetId } from '../engine/presets';
import type { AlgorithmId, GraphEdge, GraphIR, GraphNode } from '../engine/types';
import { MAX_ABS_WEIGHT, MAX_EDGES, MAX_NODES } from '../engine/types';

export interface PersistedState {
  graph: GraphIR;
  algorithmId: AlgorithmId;
  startNode: string;
  targetNode: string | null;
  speed: number;
  presetId: PresetId | null;
}

const STORAGE_KEY = 'graphlab.phase1.state.v1';
const DEFAULT_ALGORITHM: AlgorithmId = 'bfs';

export function createDefaultState(): PersistedState {
  const preset = getPreset('weighted');
  return {
    graph: cloneGraph(preset.graph),
    algorithmId: DEFAULT_ALGORITHM,
    startNode: preset.start,
    targetNode: preset.target,
    speed: 1,
    presetId: preset.id,
  };
}

function sanitizeGraph(raw: unknown): GraphIR | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (
    !Array.isArray(value.nodes) ||
    !Array.isArray(value.edges) ||
    typeof value.directed !== 'boolean' ||
    typeof value.weighted !== 'boolean'
  ) {
    return null;
  }
  if (value.nodes.length > MAX_NODES || value.edges.length > MAX_EDGES) return null;

  const nodes: GraphNode[] = [];
  const ids = new Set<string>();
  const labels = new Set<string>();
  for (const item of value.nodes) {
    if (!item || typeof item !== 'object') return null;
    const node = item as Record<string, unknown>;
    if (
      typeof node.id !== 'string' ||
      typeof node.label !== 'string' ||
      typeof node.x !== 'number' ||
      !Number.isFinite(node.x) ||
      typeof node.y !== 'number' ||
      !Number.isFinite(node.y)
    ) {
      return null;
    }
    if (ids.has(node.id) || labels.has(node.label)) return null;
    ids.add(node.id);
    labels.add(node.label);
    nodes.push({ id: node.id, label: node.label, x: node.x, y: node.y });
  }

  const edges: GraphEdge[] = [];
  const edgeIds = new Set<string>();
  for (const item of value.edges) {
    if (!item || typeof item !== 'object') return null;
    const edge = item as Record<string, unknown>;
    if (
      typeof edge.id !== 'string' ||
      typeof edge.from !== 'string' ||
      typeof edge.to !== 'string' ||
      typeof edge.weight !== 'number' ||
      !Number.isFinite(edge.weight) ||
      Math.abs(edge.weight) > MAX_ABS_WEIGHT
    ) {
      return null;
    }
    if (!ids.has(edge.from) || !ids.has(edge.to) || edgeIds.has(edge.id)) return null;
    edgeIds.add(edge.id);
    edges.push({ id: edge.id, from: edge.from, to: edge.to, weight: edge.weight });
  }

  return { nodes, edges, directed: value.directed, weighted: value.weighted };
}

function sanitizeState(raw: unknown): PersistedState | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const graph = sanitizeGraph(value.graph);
  if (!graph) return null;
  const fallback = createDefaultState();

  const algorithmId = isAlgorithmId(value.algorithmId) ? value.algorithmId : fallback.algorithmId;
  const nodeIds = new Set(graph.nodes.map((node) => node.id));
  const startNode =
    typeof value.startNode === 'string' && nodeIds.has(value.startNode)
      ? value.startNode
      : graph.nodes[0]?.id ?? '';
  const targetNode =
    typeof value.targetNode === 'string' && nodeIds.has(value.targetNode) ? value.targetNode : null;
  const speed =
    typeof value.speed === 'number' && Number.isFinite(value.speed)
      ? Math.min(4, Math.max(0.25, value.speed))
      : 1;
  const presetId = isPresetId(value.presetId) ? value.presetId : null;

  return { graph, algorithmId, startNode, targetNode, speed, presetId };
}

function readFromHash(): PersistedState | null {
  try {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const encoded = params.get('s');
    if (!encoded) return null;
    return sanitizeState(JSON.parse(encoded));
  } catch {
    return null;
  }
}

function readFromStorage(): PersistedState | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    return sanitizeState(JSON.parse(stored));
  } catch {
    return null;
  }
}

export function loadInitialState(): PersistedState {
  return readFromHash() ?? readFromStorage() ?? createDefaultState();
}

/** Persists the state to localStorage and mirrors it into the URL hash. */
export function savePersistedState(state: PersistedState): void {
  const payload = JSON.stringify(state);
  try {
    window.localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    // Storage can be unavailable (private mode or embedded preview). The URL hash still works.
  }
  try {
    const params = new URLSearchParams();
    params.set('s', payload);
    window.history.replaceState(null, '', `#${params.toString()}`);
  } catch {
    // Ignore restricted-history environments.
  }
}
