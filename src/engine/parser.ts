import type { GraphEdge, GraphIR, GraphNode } from './types';
import { MAX_ABS_WEIGHT, MAX_EDGES, MAX_NODES, MIN_NODES } from './types';

export interface ParseOptions {
  directed: boolean;
  weighted: boolean;
}

export type ParseResult =
  | { ok: true; graph: GraphIR; indexing: '0-based' | '1-based' }
  | { ok: false; error: string };

function parseInteger(token: string): number | null {
  if (!/^[+-]?\d+$/.test(token)) return null;
  const value = Number(token);
  return Number.isSafeInteger(value) ? value : null;
}

function autoLayout(labels: string[]): GraphNode[] {
  const n = labels.length;
  const cx = 450;
  const cy = 290;
  if (n === 1) return [{ id: labels[0], label: labels[0], x: cx, y: cy }];
  if (n === 2) {
    return [
      { id: labels[0], label: labels[0], x: 310, y: cy },
      { id: labels[1], label: labels[1], x: 590, y: cy },
    ];
  }
  const rx = Math.min(300, 150 + n * 14);
  const ry = Math.min(205, 105 + n * 10);
  return labels.map((label, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / n;
    return {
      id: label,
      label,
      x: Math.round(cx + rx * Math.cos(angle)),
      y: Math.round(cy + ry * Math.sin(angle)),
    };
  });
}

/**
 * Parse competitive-programming input:
 *   n m
 *   u v [w]
 * ...
 * Indexing is 0-based when any endpoint is 0, otherwise 1-based.
 */
export function parseGraphInput(text: string, options: ParseOptions): ParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/(#|\/\/).*$/, '').trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { ok: false, error: 'Input is empty. Start with a line "n m", then add m lines "u v" or "u v w".' };
  }

  const header = lines[0].split(/\s+/);
  if (header.length !== 2) {
    return { ok: false, error: `First line must be "n m" (node count and edge count). Found: "${lines[0]}".` };
  }
  const n = parseInteger(header[0]);
  const m = parseInteger(header[1]);
  if (n === null || m === null) {
    return { ok: false, error: 'n and m must be integers. Example: "5 6" means 5 nodes and 6 edges.' };
  }
  if (n < MIN_NODES || n > MAX_NODES) {
    return { ok: false, error: `Node count n must be between ${MIN_NODES} and ${MAX_NODES} for this visualizer. Found n = ${n}.` };
  }
  if (m < 0 || m > MAX_EDGES) {
    return { ok: false, error: `Edge count m must be between 0 and ${MAX_EDGES} for this visualizer. Found m = ${m}.` };
  }

  const edgeLines = lines.slice(1);
  if (edgeLines.length < m) {
    return { ok: false, error: `The first line says m = ${m}, but only ${edgeLines.length} edge line${edgeLines.length === 1 ? '' : 's'} followed.` };
  }
  if (edgeLines.length > m) {
    return { ok: false, error: `The first line says m = ${m}, but ${edgeLines.length} edge lines followed. Remove the extra line${edgeLines.length - m === 1 ? '' : 's'} or update m.` };
  }

  const rawEdges: Array<{ u: number; v: number; weight: number; hasWeight: boolean }> = [];
  let anyWeight = false;
  for (let index = 0; index < edgeLines.length; index += 1) {
    const line = edgeLines[index];
    const tokens = line.split(/\s+/);
    if (tokens.length < 2 || tokens.length > 3) {
      return { ok: false, error: `Edge line ${index + 2}: expected "u v" or "u v w", found "${line}".` };
    }
    const u = parseInteger(tokens[0]);
    const v = parseInteger(tokens[1]);
    if (u === null || v === null) {
      return { ok: false, error: `Edge line ${index + 2}: node numbers u and v must be integers. Found "${line}".` };
    }
    let weight = 1;
    let hasWeight = false;
    if (tokens.length === 3) {
      const parsedWeight = parseInteger(tokens[2]);
      if (parsedWeight === null) {
        return { ok: false, error: `Edge line ${index + 2}: weight w must be an integer. Found "${tokens[2]}".` };
      }
      if (Math.abs(parsedWeight) > MAX_ABS_WEIGHT) {
        return { ok: false, error: `Edge line ${index + 2}: weight ${parsedWeight} is outside the supported range ±${MAX_ABS_WEIGHT}.` };
      }
      weight = parsedWeight === 0 ? 0 : parsedWeight;
      hasWeight = true;
      anyWeight = true;
    }
    rawEdges.push({ u, v, weight, hasWeight });
  }

  const zeroBased = rawEdges.some((edge) => edge.u === 0 || edge.v === 0);
  const indexing = zeroBased ? '0-based' : '1-based';
  const low = zeroBased ? 0 : 1;
  const high = zeroBased ? n - 1 : n;
  for (let index = 0; index < rawEdges.length; index += 1) {
    const edge = rawEdges[index];
    for (const endpoint of [edge.u, edge.v]) {
      if (endpoint < low || endpoint > high) {
        const range = low === 0 ? `0..${high}` : `1..${high}`;
        const hint = low === 0
          ? `This input is treated as 0-indexed because one endpoint is 0.`
          : `This input is treated as 1-indexed because no edge uses node 0. Add an edge with node 0 for 0-indexing.`;
        return {
          ok: false,
          error: `Edge line ${index + 2}: node ${endpoint} is outside the ${indexing} range ${range} for n = ${n}. ${hint}`,
        };
      }
    }
  }

  const labels = Array.from({ length: n }, (_, index) => String(zeroBased ? index : index + 1));
  const nodes = autoLayout(labels);
  const edges: GraphEdge[] = rawEdges.map((edge, index) => ({
    id: `e${index + 1}`,
    from: String(edge.u),
    to: String(edge.v),
    weight: edge.hasWeight ? edge.weight : 1,
  }));

  return {
    ok: true,
    indexing,
    graph: {
      nodes,
      edges,
      directed: options.directed,
      weighted: options.weighted || anyWeight,
    },
  };
}

/** Serializes the current graph into the same "n m" text format as the input box. */
export function serializeGraphInput(graph: GraphIR): string {
  const labelById: Record<string, string> = {};
  for (const node of graph.nodes) labelById[node.id] = node.label;
  const lines = [`${graph.nodes.length} ${graph.edges.length}`];
  for (const edge of graph.edges) {
    const from = labelById[edge.from] ?? edge.from;
    const to = labelById[edge.to] ?? edge.to;
    lines.push(graph.weighted ? `${from} ${to} ${edge.weight}` : `${from} ${to}`);
  }
  return lines.join('\n');
}

/** Stable structural fingerprint. Node coordinates are deliberately excluded. */
export function graphStructureKey(graph: GraphIR): string {
  return JSON.stringify({
    d: graph.directed,
    w: graph.weighted,
    n: graph.nodes.map((node) => [node.id, node.label]),
    e: graph.edges.map((edge) => [edge.id, edge.from, edge.to, edge.weight]),
  });
}

export function nextEdgeId(edges: GraphEdge[]): string {
  let max = 0;
  for (const edge of edges) {
    const match = /^e(\d+)$/.exec(edge.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  const existing = new Set(edges.map((edge) => edge.id));
  let candidate = `e${max + 1}`;
  let bump = max + 2;
  while (existing.has(candidate)) {
    candidate = `e${bump}`;
    bump += 1;
  }
  return candidate;
}

export function nextNodeLabel(nodes: GraphNode[]): string {
  const used = new Set(nodes.map((node) => node.label));
  const numeric = nodes
    .map((node) => Number(node.label))
    .filter((value) => Number.isInteger(value) && value >= 0);
  let candidate = numeric.length > 0 ? Math.max(...numeric) + 1 : 0;
  while (used.has(String(candidate))) candidate += 1;
  return String(candidate);
}
