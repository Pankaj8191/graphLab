import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { displayDist, INF, labelOf } from '../types';
import { buildAdjacency, codeLines, TraceBuilder } from '../trace';

export const dijkstraCode = `vector<int> buildPath(const vector<int>& parent, int start, int target) {
    vector<int> path;
    for (int v = target; v != -1; v = parent[v]) path.push_back(v);
    reverse(path.begin(), path.end());
    return path;
}

vector<long long> dijkstra(int n, const vector<vector<pair<int,int>>>& adj, int start) {
    const long long INF = (1LL << 60);
    vector<long long> dist(n, INF);
    vector<int> parent(n, -1);
    vector<char> done(n, false);
    priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<>> pq;
    dist[start] = 0;                            // source distance
    pq.push({0, start});                        // (distance, vertex)
    while (!pq.empty()) {
        auto [d, v] = pq.top(); pq.pop();       // closest unsettled node
        if (done[v]) continue;                  // stale heap entry
        done[v] = true;                         // settle v
        for (auto [to, w] : adj[v]) {           // relax outgoing edges
            if (dist[v] + w < dist[to]) {       // shorter route found?
                dist[to] = dist[v] + w;         // improve distance
                parent[to] = v;                 // update parent
                pq.push({dist[to], to});        // push new pair
            }
        }
    }
    return dist;
}`;

const L = codeLines(dijkstraCode);

interface HeapEntry {
  key: number;
  nodeId: string;
}

export const dijkstra: AlgorithmFn = (graph, startNode, endNode) => {
  if (graph.nodes.length === 0) return [];
  const start = graph.nodes.some((n) => n.id === startNode) ? startNode : graph.nodes[0].id;
  const target = endNode && graph.nodes.some((n) => n.id === endNode) ? endNode : undefined;
  const b = new TraceBuilder(graph);
  const adj = buildAdjacency(graph);
  const dist: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  const parentEdge: Record<string, string | null> = {};
  const done: Record<string, boolean> = {};
  const nodeIndex: Record<string, number> = {};
  graph.nodes.forEach((n, index) => {
    dist[n.id] = INF;
    parent[n.id] = null;
    parentEdge[n.id] = null;
    done[n.id] = false;
    nodeIndex[n.id] = index;
  });
  const heap: HeapEntry[] = [];
  let settled = 0;

  const sortedHeap = (): HeapEntry[] =>
    [...heap].sort((a, b) => a.key - b.key || nodeIndex[a.nodeId] - nodeIndex[b.nodeId]);

  const isParentEdge = (edgeId: string): boolean =>
    Object.values(parentEdge).some((id) => id === edgeId);

  const resetTransient = (): void => {
    for (const edge of graph.edges) {
      const state = b.edgeStates[edge.id];
      if (state === 'considered' || state === 'rejected') {
        b.setEdge(edge.id, isParentEdge(edge.id) ? 'relaxed' : 'default');
      }
    }
  };

  const aux = (activeId?: string, pathList?: string[], note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      const isPath = pathList?.includes(n.id) ?? false;
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (isPath) tone = 'good';
      else if (done[n.id]) tone = 'good';
      else if (dist[n.id] < INF / 2) tone = 'info';
      return {
        cells: [
          n.label,
          displayDist(dist[n.id]),
          parent[n.id] ? labelOf(graph, parent[n.id] as string) : '–',
          done[n.id] ? 'yes' : 'no',
        ],
        tone,
        active: isActive,
      };
    });
    const sorted = sortedHeap();
    const firstLive = sorted.findIndex((entry) => !done[entry.nodeId]);
    const lists: NonNullable<AuxState['lists']> = [];
    if (pathList) {
      lists.push({
        title: 'Shortest path',
        kind: 'chips',
        items: pathList.map((id) => ({ value: labelOf(graph, id), tone: 'good' as Tone })),
        note: 'source → target',
      });
    }
    lists.push({
      title: 'Min-heap (distance, vertex)',
      kind: 'heap',
      items: sorted.map((entry, index) => {
        const stale = done[entry.nodeId];
        return {
          value: `(${displayDist(entry.key)}, ${labelOf(graph, entry.nodeId)})`,
          tone: stale ? ('neutral' as Tone) : index === firstLive ? ('active' as Tone) : ('info' as Tone),
          sub: stale ? 'stale' : undefined,
        };
      }),
      emptyText: 'empty',
      note: 'smallest tentative distance first',
    });
    return {
      lists,
      tables: [
        {
          title: 'dist[] / parent[] / settled',
          columns: ['node', 'dist', 'parent', 'settled'],
          rows,
          note,
        },
      ],
      stats: [
        { label: 'Settled', value: `${settled} / ${graph.nodes.length}`, tone: 'good' },
        { label: 'Heap size', value: String(heap.length), tone: 'info' },
        { label: 'Source', value: labelOf(graph, start), tone: 'neutral' },
        ...(target
          ? [
              {
                label: 'Target dist',
                value: displayDist(dist[target]),
                tone: (done[target] ? 'good' : 'warn') as Tone,
              },
            ]
          : []),
      ],
    };
  };

  b.add(
    L('vector<long long> dist(n, INF);'),
    'Start Dijkstra. Every distance is ∞, every node is unsettled, and the min-heap is empty.',
    aux(undefined, undefined, 'Weights must be non-negative; then settled distances never change again.'),
  );

  dist[start] = 0;
  parent[start] = null;
  parentEdge[start] = null;
  heap.push({ key: 0, nodeId: start });
  b.setNode(start, 'frontier');
  b.setValue(start, 'd0');
  b.add(
    L('dist[start] = 0;'),
    `Set dist[${labelOf(graph, start)}] = 0 and push (0, ${labelOf(graph, start)}) into the min-heap.`,
    aux(),
  );

  while (heap.length > 0) {
    resetTransient();
    const sorted = sortedHeap();
    const next = sorted[0];
    const v = next.nodeId;
    const vLabel = labelOf(graph, v);
    const heapPos = heap.findIndex((entry) => entry === next);
    heap.splice(heapPos === -1 ? 0 : heapPos, 1);

    if (done[v]) {
      b.add(
        L('if (done[v]) continue;'),
        `Heap entry (${displayDist(next.key)}, ${vLabel}) is stale: ${vLabel} is already settled. Skip it.`,
        aux(),
      );
      continue;
    }

    b.setNode(v, 'active');
    b.add(
      L('auto [d, v] = pq.top(); pq.pop();'),
      `Pop the closest unsettled node: ${vLabel} with tentative distance ${displayDist(dist[v])}.`,
      aux(v),
    );

    done[v] = true;
    settled += 1;
    b.setNode(v, 'visited');
    b.add(
      L('done[v] = true;'),
      `Settle ${vLabel} at distance ${displayDist(dist[v])}. No later path can be shorter.`,
      aux(v),
    );

    for (const entry of adj.get(v) ?? []) {
      const to = entry.to;
      const toLabel = labelOf(graph, to);
      const w = entry.weight;
      const candidate = dist[v] + w;
      const improves = candidate < dist[to];
      resetTransient();
      b.setEdge(entry.edgeId, 'considered');
      b.add(
        L('if (dist[v] + w < dist[to])'),
        improves
          ? `Inspect edge ${vLabel} → ${toLabel} (weight ${w}): dist[${vLabel}] + ${w} = ${candidate} < dist[${toLabel}] = ${displayDist(dist[to])}. A shorter route exists.`
          : `Inspect edge ${vLabel} → ${toLabel} (weight ${w}): ${candidate} is not smaller than dist[${toLabel}] = ${displayDist(dist[to])}. Keep the current distance.`,
        aux(v),
      );
      if (!improves) continue;

      const old = dist[to];
      const oldParentEdge = parentEdge[to];
      dist[to] = candidate;
      parent[to] = v;
      parentEdge[to] = entry.edgeId;
      if (oldParentEdge && oldParentEdge !== entry.edgeId && !isParentEdge(oldParentEdge)) {
        b.setEdge(oldParentEdge, 'default');
      }
      b.setEdge(entry.edgeId, 'relaxed');
      if (!done[to]) {
        b.setNode(to, 'frontier');
        b.setValue(to, `d${candidate}`);
        heap.push({ key: candidate, nodeId: to });
      }
      b.add(
        L('pq.push({dist[to], to});'),
        `Relax ${vLabel} → ${toLabel}: dist[${toLabel}] drops from ${displayDist(old)} to ${candidate}. Set parent[${toLabel}] = ${vLabel} and push (${candidate}, ${toLabel}) into the heap.`,
        aux(v),
      );
    }
  }

  resetTransient();

  if (!target) {
    b.add(
      L('return dist;'),
      `Dijkstra complete. Settled ${settled} of ${graph.nodes.length} nodes reachable from ${labelOf(graph, start)}; unreachable nodes keep dist = ∞.`,
      aux(undefined, undefined, 'No target selected. Choose a target to reconstruct a shortest path.'),
    );
    return b.frames;
  }

  const targetLabel = labelOf(graph, target);
  if (target === start) {
    b.setNode(start, 'path');
    b.add(
      L('return path;'),
      `Source and target are both ${targetLabel}. The shortest path is just ${targetLabel}, with total weight 0.`,
      aux(undefined, [start]),
    );
    return b.frames;
  }

  if (dist[target] >= INF / 2) {
    b.add(
      L('for (int v = target; v != -1; v = parent[v])'),
      `No path from ${labelOf(graph, start)} to ${targetLabel}: dist[${targetLabel}] is still ∞.`,
      aux(undefined, undefined, 'The target is not reachable from the source.'),
    );
    return b.frames;
  }

  const chain: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = target;
  while (cur !== null && !seen.has(cur)) {
    seen.add(cur);
    chain.push(cur);
    if (cur === start) break;
    cur = parent[cur];
  }
  if (chain.length === 0 || chain[chain.length - 1] !== start) {
    b.add(
      L('for (int v = target; v != -1; v = parent[v])'),
      `No valid shortest path from ${labelOf(graph, start)} to ${targetLabel} was found in the parent chain.`,
      aux(undefined, undefined, 'The parent pointers do not reach the source.'),
    );
    return b.frames;
  }
  const path = chain.slice().reverse();

  b.setNode(target, 'path');
  b.add(
    L('vector<int> path;'),
    `Reconstruct the shortest path: start at target ${targetLabel} and follow parent[] backwards.`,
    aux(undefined, [target]),
  );

  cur = target;
  while (cur !== null && cur !== start) {
    const fromId = cur;
    const p = parent[cur] as string;
    const pe = parentEdge[cur];
    if (pe) b.setEdge(pe, 'path');
    b.setNode(p, 'path');
    cur = p;
    b.add(
      L('for (int v = target; v != -1; v = parent[v])'),
      `Move from ${labelOf(graph, fromId)} to its parent ${labelOf(graph, p)}.`,
      aux(undefined, chain.slice(0, chain.indexOf(p) + 1)),
    );
  }

  for (const id of path) b.setNode(id, 'path');
  b.add(
    L('return path;'),
    `Shortest path found: ${path.map((id) => labelOf(graph, id)).join(' → ')}. Total weight = ${displayDist(dist[target])}.`,
    aux(undefined, path, 'Every prefix of this path is also a shortest path.'),
  );
  return b.frames;
};
