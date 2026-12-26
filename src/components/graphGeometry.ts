import type { EdgeVisualState, GraphEdge, GraphIR, NodeVisualState } from '../engine/types';

export const NODE_RADIUS = 22;
export const ARROW_LENGTH = 10;
export const ARROW_HALF = 4.5;
export const PARALLEL_GAP = 28;

export interface Point {
  x: number;
  y: number;
}

export interface EdgeGeometry {
  path: string;
  hitPath: string;
  arrowPoints: string | null;
  label: Point;
}

export interface NodeStyle {
  fill: string;
  stroke: string;
  text: string;
  halo: string;
  haloOpacity: number;
}

export const NODE_STYLES: Record<NodeVisualState, NodeStyle> = {
  unvisited: { fill: '#18181b', stroke: '#71717a', text: '#f4f4f5', halo: '#71717a', haloOpacity: 0 },
  frontier: { fill: '#0c4a6e', stroke: '#38bdf8', text: '#e0f2fe', halo: '#38bdf8', haloOpacity: 0.22 },
  active: { fill: '#0e7490', stroke: '#67e8f9', text: '#ecfeff', halo: '#22d3ee', haloOpacity: 0.35 },
  visited: { fill: '#065f46', stroke: '#34d399', text: '#ecfdf5', halo: '#34d399', haloOpacity: 0.1 },
  path: { fill: '#5b21b6', stroke: '#c4b5fd', text: '#f5f3ff', halo: '#a78bfa', haloOpacity: 0.35 },
  negative: { fill: '#7f1d1d', stroke: '#fb7185', text: '#fff1f2', halo: '#fb7185', haloOpacity: 0.35 },
};

export interface EdgeStyle {
  stroke: string;
  label: string;
  width: number;
  opacity: number;
  dash?: string;
}

export const EDGE_STYLES: Record<EdgeVisualState, EdgeStyle> = {
  default: { stroke: '#52525b', label: '#a1a1aa', width: 1.7, opacity: 0.9 },
  considered: { stroke: '#fbbf24', label: '#fcd34d', width: 2.3, opacity: 1 },
  rejected: { stroke: '#3f3f46', label: '#71717a', width: 1.5, opacity: 0.75, dash: '4 4' },
  tree: { stroke: '#22d3ee', label: '#67e8f9', width: 2.7, opacity: 1 },
  relaxed: { stroke: '#2dd4bf', label: '#5eead4', width: 2.7, opacity: 1 },
  mst: { stroke: '#34d399', label: '#6ee7b7', width: 2.9, opacity: 1 },
  path: { stroke: '#c084fc', label: '#d8b4fe', width: 3.1, opacity: 1 },
  cycle: { stroke: '#fb7185', label: '#fda4af', width: 2.7, opacity: 1 },
  negative: { stroke: '#fb7185', label: '#fda4af', width: 3.1, opacity: 1 },
};

function normalize(dx: number, dy: number): { x: number; y: number; len: number } {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 1, y: 0, len: 0 };
  return { x: dx / len, y: dy / len, len };
}

function arrowTriangle(tip: Point, dir: Point): string {
  const baseX = tip.x - dir.x * ARROW_LENGTH;
  const baseY = tip.y - dir.y * ARROW_LENGTH;
  const perpX = -dir.y;
  const perpY = dir.x;
  const left = { x: baseX + perpX * ARROW_HALF, y: baseY + perpY * ARROW_HALF };
  const right = { x: baseX - perpX * ARROW_HALF, y: baseY - perpY * ARROW_HALF };
  return `${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`;
}

/**
 * Computes curved edge paths, arrowheads, and label positions.
 * Parallel edges are fanned out; self-loops arc above their node.
 */
export function buildEdgeGeometries(graph: GraphIR): Record<string, EdgeGeometry> {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const groups = new Map<string, GraphEdge[]>();
  for (const edge of graph.edges) {
    const key = edge.from === edge.to ? `self:${edge.from}` : [edge.from, edge.to].sort().join('|');
    const list = groups.get(key);
    if (list) list.push(edge);
    else groups.set(key, [edge]);
  }

  const result: Record<string, EdgeGeometry> = {};

  for (const [key, list] of groups) {
    if (key.startsWith('self:')) {
      const node = nodeById.get(list[0].from);
      if (!node) continue;
      list.forEach((edge, index) => {
        const peak = 56 + index * 22;
        const p0: Point = { x: node.x - 13, y: node.y - NODE_RADIUS + 6 };
        const p1: Point = { x: node.x + 13, y: node.y - NODE_RADIUS + 6 };
        const c1: Point = { x: node.x - 38, y: node.y - NODE_RADIUS - peak };
        const c2: Point = { x: node.x + 38, y: node.y - NODE_RADIUS - peak };
        let path = `M ${p0.x} ${p0.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p1.x} ${p1.y}`;
        let arrowPoints: string | null = null;
        if (graph.directed) {
          const approach = normalize(p1.x - c2.x, p1.y - c2.y);
          const base: Point = {
            x: p1.x - approach.x * ARROW_LENGTH,
            y: p1.y - approach.y * ARROW_LENGTH,
          };
          path = `M ${p0.x} ${p0.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${base.x} ${base.y}`;
          arrowPoints = arrowTriangle(p1, approach);
        }
        result[edge.id] = {
          path,
          hitPath: path,
          arrowPoints,
          label: { x: node.x, y: node.y - NODE_RADIUS + 6 - peak * 0.72 },
        };
      });
      continue;
    }

    const count = list.length;
    list.forEach((edge, index) => {
      const a = nodeById.get(edge.from);
      const b = nodeById.get(edge.to);
      if (!a || !b) return;
      const p0: Point = { x: a.x, y: a.y };
      const p1: Point = { x: b.x, y: b.y };
      const delta = normalize(p1.x - p0.x, p1.y - p0.y);
      const perp = { x: -delta.y, y: delta.x };
      const mid: Point = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      const canonicalFrom = [edge.from, edge.to].sort()[0];
      const sign = edge.from === canonicalFrom ? 1 : -1;
      const offset = count > 1 ? (index - (count - 1) / 2) * PARALLEL_GAP * sign : 0;
      const control: Point = {
        x: mid.x + perp.x * offset * 2,
        y: mid.y + perp.y * offset * 2,
      };

      const startDir = normalize(control.x - p0.x, control.y - p0.y);
      const backDir = normalize(control.x - p1.x, control.y - p1.y);
      const start: Point = {
        x: p0.x + startDir.x * NODE_RADIUS,
        y: p0.y + startDir.y * NODE_RADIUS,
      };
      const endBoundary: Point = {
        x: p1.x + backDir.x * NODE_RADIUS,
        y: p1.y + backDir.y * NODE_RADIUS,
      };

      let lineEnd = endBoundary;
      let arrowPoints: string | null = null;
      if (graph.directed) {
        const approach = normalize(p1.x - control.x, p1.y - control.y);
        lineEnd = {
          x: endBoundary.x - approach.x * ARROW_LENGTH,
          y: endBoundary.y - approach.y * ARROW_LENGTH,
        };
        arrowPoints = arrowTriangle(endBoundary, approach);
      }

      result[edge.id] = {
        path: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${lineEnd.x} ${lineEnd.y}`,
        hitPath: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${endBoundary.x} ${endBoundary.y}`,
        arrowPoints,
        label: {
          x: 0.25 * p0.x + 0.5 * control.x + 0.25 * p1.x,
          y: 0.25 * p0.y + 0.5 * control.y + 0.25 * p1.y,
        },
      };
    });
  }

  return result;
}
