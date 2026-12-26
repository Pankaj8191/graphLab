import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { displayDist, INF, labelOf } from '../types';
import { codeLines, TraceBuilder } from '../trace';

export const bellmanFordCode = `// For undirected graphs, store each edge as two directed arcs.
struct Arc { int u, v; long long w; };

bool bellmanFord(int n, const vector<Arc>& edges, int start) {
    const long long INF = (1LL << 60);
    vector<long long> dist(n, INF);
    vector<int> parent(n, -1);
    dist[start] = 0;
    for (int i = 1; i < n; ++i) {               // at most n - 1 passes
        bool changed = false;
        for (const Arc& e : edges) {            // relax every arc
            if (dist[e.u] == INF) continue;     // source unreachable
            if (dist[e.u] + e.w < dist[e.v]) {  // shorter route found?
                dist[e.v] = dist[e.u] + e.w;    // improve distance
                parent[e.v] = e.u;              // update parent
                changed = true;                 // mark progress
            }
        }
        if (!changed) break;                    // fixed point reached
    }
    for (const Arc& e : edges) {                // negative cycle check
        if (dist[e.u] != INF && dist[e.u] + e.w < dist[e.v]) {
            return true;                        // still relaxable: negative cycle
        }
    }
    return false;                               // no reachable negative cycle
}`;

const L = codeLines(bellmanFordCode);

interface ArcEntry {
  u: string;
  v: string;
  w: number;
  edgeId: string;
}

export const bellmanFord: AlgorithmFn = (graph, startNode) => {
  if (graph.nodes.length === 0) return [];
  const start = graph.nodes.some((n) => n.id === startNode) ? startNode : graph.nodes[0].id;
  const b = new TraceBuilder(graph);
  const arcs: ArcEntry[] = [];
  for (const edge of graph.edges) {
    arcs.push({ u: edge.from, v: edge.to, w: edge.weight, edgeId: edge.id });
    if (!graph.directed) arcs.push({ u: edge.to, v: edge.from, w: edge.weight, edgeId: edge.id });
  }
  const dist: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  const parentEdge: Record<string, string | null> = {};
  for (const node of graph.nodes) {
    dist[node.id] = INF;
    parent[node.id] = null;
    parentEdge[node.id] = null;
  }
  let relaxations = 0;
  let passesRun = 0;
  let auxPass = 0;
  let auxChanged: boolean | null = null;
  let auxNegative: 'unknown' | 'found' | 'none' = 'unknown';
  let activeId: string | undefined;

  const isParentEdge = (edgeId: string): boolean =>
    Object.values(parentEdge).some((id) => id === edgeId);

  const syncEdges = (): void => {
    for (const edge of graph.edges) {
      const state = b.edgeStates[edge.id];
      if (state === 'considered' || state === 'rejected' || state === 'relaxed') {
        b.setEdge(edge.id, isParentEdge(edge.id) ? 'relaxed' : 'default');
      }
    }
  };

  const showDiscoveredNodes = (): void => {
    for (const node of graph.nodes) {
      b.setNode(node.id, dist[node.id] < INF / 2 ? 'frontier' : 'unvisited');
    }
  };

  const aux = (
    evidence: ArcEntry[] = [],
    note?: string,
    cycleNodes?: Set<string>,
    finalized = false,
  ): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      const finite = dist[n.id] < INF / 2;
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (cycleNodes?.has(n.id)) tone = 'bad';
      else if (finalized && finite) tone = 'good';
      else if (finite) tone = 'info';
      return {
        cells: [
          n.label,
          displayDist(dist[n.id]),
          parent[n.id] ? labelOf(graph, parent[n.id] as string) : '–',
        ],
        tone,
        active: isActive,
      };
    });
    const lists: NonNullable<AuxState['lists']> = [];
    if (evidence.length > 0) {
      lists.push({
        title: 'Negative cycle evidence',
        kind: 'chips',
        items: evidence.map((arc) => ({
          value: `${labelOf(graph, arc.u)} → ${labelOf(graph, arc.v)} (${arc.w})`,
          tone: 'bad' as Tone,
        })),
        note: 'arcs that can still be relaxed after all passes',
      });
    }
    return {
      lists,
      tables: [
        {
          title: 'dist[] / parent[]',
          columns: ['node', 'dist', 'parent'],
          rows,
          note,
        },
      ],
      stats: [
        { label: 'Pass', value: `${auxPass} / ${Math.max(graph.nodes.length - 1, 0)}`, tone: 'info' },
        { label: 'Relaxations', value: String(relaxations), tone: 'good' },
        { label: 'Changed', value: auxChanged === null ? '–' : auxChanged ? 'yes' : 'no', tone: 'warn' },
        {
          label: 'Negative cycle',
          value: auxNegative === 'found' ? 'detected' : auxNegative === 'none' ? 'none' : 'not checked yet',
          tone: auxNegative === 'found' ? 'bad' : auxNegative === 'none' ? 'good' : 'neutral',
        },
      ],
    };
  };

  b.add(
    L('vector<long long> dist(n, INF);'),
    'Start Bellman-Ford. Every distance is ∞ and every parent is undefined.',
    aux([], 'Each pass relaxes every arc once; after i passes, paths with at most i edges are correct.'),
  );

  dist[start] = 0;
  parent[start] = null;
  parentEdge[start] = null;
  b.setNode(start, 'frontier');
  b.setValue(start, 'd0');
  b.add(
    L('dist[start] = 0;'),
    `Set dist[${labelOf(graph, start)}] = 0. It takes 0 edges to reach the source.`,
    aux(),
  );

  let brokeEarly = false;
  for (let pass = 1; pass < graph.nodes.length; pass += 1) {
    passesRun = pass;
    auxPass = pass;
    auxChanged = false;
    activeId = undefined;
    syncEdges();
    showDiscoveredNodes();
    b.add(
      L('// at most n - 1 passes'),
      `Pass ${pass} of ${graph.nodes.length - 1}: try to relax every arc once.`,
      aux([], 'Paths with at most one more edge can now be discovered.'),
    );

    let changedThisPass = false;
    for (const arc of arcs) {
      syncEdges();
      const uLabel = labelOf(graph, arc.u);
      const vLabel = labelOf(graph, arc.v);
      activeId = arc.u;

      if (dist[arc.u] >= INF / 2) {
        b.setEdge(arc.edgeId, 'rejected');
        b.add(
          L('if (dist[e.u] == INF) continue;'),
          `Arc ${uLabel} → ${vLabel}: dist[${uLabel}] is ∞, so this arc cannot relax anything.`,
          aux(),
        );
        continue;
      }

      b.setEdge(arc.edgeId, 'considered');
      const candidate = dist[arc.u] + arc.w;
      const improves = candidate < dist[arc.v];
      b.add(
        L('// shorter route found?'),
        improves
          ? `Arc ${uLabel} → ${vLabel} (weight ${arc.w}): dist[${uLabel}] + ${arc.w} = ${candidate} < dist[${vLabel}] = ${displayDist(dist[arc.v])}. Relax it.`
          : `Arc ${uLabel} → ${vLabel} (weight ${arc.w}): ${candidate} is not smaller than dist[${vLabel}] = ${displayDist(dist[arc.v])}. No change.`,
        aux(),
      );
      if (!improves) continue;

      const old = dist[arc.v];
      dist[arc.v] = candidate;
      parent[arc.v] = arc.u;
      parentEdge[arc.v] = arc.edgeId;
      relaxations += 1;
      changedThisPass = true;
      auxChanged = true;
      syncEdges();
      b.setNode(arc.v, 'frontier');
      b.setValue(arc.v, `d${candidate}`);
      b.add(
        L('changed = true;'),
        `Set dist[${vLabel}] = ${candidate} (was ${displayDist(old)}) and parent[${vLabel}] = ${uLabel}. Mark changed = true.`,
        aux(),
      );
    }

    if (!changedThisPass) {
      brokeEarly = true;
      activeId = undefined;
      b.add(
        L('if (!changed) break;'),
        `No distance changed in pass ${pass}. The distances have stabilized, so stop early.`,
        aux([], 'Fixed point reached: every arc satisfies dist[u] + w ≥ dist[v].'),
      );
      break;
    }
  }

  // Negative cycle check: any arc that can still be relaxed means a reachable negative cycle.
  const offending: ArcEntry[] = arcs.filter(
    (arc) => dist[arc.u] < INF / 2 && dist[arc.u] + arc.w < dist[arc.v],
  );
  syncEdges();
  showDiscoveredNodes();
  activeId = undefined;
  auxPass = passesRun;

  if (offending.length > 0) {
    const cycleNodes = new Set<string>();
    for (const arc of offending) {
      cycleNodes.add(arc.u);
      cycleNodes.add(arc.v);
      b.setEdge(arc.edgeId, 'negative');
    }
    for (const id of cycleNodes) b.setNode(id, 'negative');
    auxNegative = 'found';
    auxChanged = null;
    b.add(
      L('return true;'),
      `Negative cycle reachable from ${labelOf(graph, start)}: ${offending.length} arc${offending.length === 1 ? '' : 's'} can still be relaxed after ${passesRun} pass${passesRun === 1 ? '' : 'es'}. Shortest paths are undefined because distances can keep decreasing.`,
      aux(offending, 'These distances are not final: the reachable negative cycle keeps reducing them.'),
    );
    return b.frames;
  }

  auxNegative = 'none';
  auxChanged = null;
  for (const node of graph.nodes) {
    if (dist[node.id] < INF / 2) b.setNode(node.id, 'visited');
  }
  b.add(
    L('return false;'),
    `No negative cycle is reachable from ${labelOf(graph, start)}. Shortest distances are final after ${passesRun} pass${passesRun === 1 ? '' : 'es'}${brokeEarly ? ' (stopped early)' : ''}.`,
    aux([], 'Final shortest distances from the source. ∞ means the node is unreachable.', undefined, true),
  );
  return b.frames;
};
