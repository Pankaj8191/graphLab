import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { displayDist, INF, labelOf } from '../types';
import { buildAdjacency, codeLines, orderFromStart, TraceBuilder } from '../trace';

export const primCode = `vector<int> prim(int n, const vector<vector<pair<int,int>>>& adj, int start) {
    const int INF = 1e9;
    vector<int> key(n, INF), parent(n, -1);
    vector<char> used(n, false);
    priority_queue<pair<int,int>, vector<pair<int,int>>, greater<>> pq;
    vector<int> roots = {start};
    for (int i = 0; i < n; ++i)
        if (i != start) roots.push_back(i);
    for (int s : roots) {                       // roots handle components
        if (used[s]) continue;                  // already in the forest
        key[s] = 0;                             // new tree root
        parent[s] = -1;
        pq.push({0, s});                        // (key, vertex)
        while (!pq.empty()) {
            auto [d, v] = pq.top(); pq.pop();   // lightest candidate
            if (used[v]) continue;              // stale heap entry
            used[v] = true;                     // add v to the tree
            for (auto [to, w] : adj[v]) {       // scan incident edges
                if (!used[to] && w < key[to]) { // cheaper connection?
                    key[to] = w;                // update key
                    parent[to] = v;             // remember parent
                    pq.push({key[to], to});     // push new key
                }
            }
        }
    }
    return parent;
}`;

const L = codeLines(primCode);

interface HeapEntry {
  key: number;
  nodeId: string;
}

export const prim: AlgorithmFn = (graph, startNode) => {
  if (graph.nodes.length === 0) return [];
  const start = graph.nodes.some((n) => n.id === startNode) ? startNode : graph.nodes[0].id;
  const b = new TraceBuilder(graph);
  const adj = buildAdjacency(graph);
  const key: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  const parentEdge: Record<string, string | null> = {};
  const used: Record<string, boolean> = {};
  const nodeIndex: Record<string, number> = {};
  graph.nodes.forEach((n, index) => {
    key[n.id] = INF;
    parent[n.id] = null;
    parentEdge[n.id] = null;
    used[n.id] = false;
    nodeIndex[n.id] = index;
  });
  const heap: HeapEntry[] = [];
  let picked = 0;
  let totalWeight = 0;

  const sortedHeap = (): HeapEntry[] =>
    [...heap].sort((a, b) => a.key - b.key || nodeIndex[a.nodeId] - nodeIndex[b.nodeId]);

  const inForest = (): number => graph.nodes.filter((n) => used[n.id]).length;

  const resetTransient = (): void => {
    for (const edge of graph.edges) {
      const state = b.edgeStates[edge.id];
      if (state === 'considered' || state === 'rejected') b.setEdge(edge.id, 'default');
    }
  };

  const aux = (activeId?: string, note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (used[n.id]) tone = 'good';
      else if (key[n.id] < INF / 2) tone = 'info';
      return {
        cells: [
          n.label,
          displayDist(key[n.id]),
          parent[n.id] ? labelOf(graph, parent[n.id] as string) : '–',
          used[n.id] ? 'yes' : 'no',
        ],
        tone,
        active: isActive,
      };
    });
    return {
      lists: [
        {
          title: 'Min-heap (key, vertex)',
          kind: 'heap',
          items: sortedHeap().map((entry, index) => {
            const stale = used[entry.nodeId];
            let tone: Tone = stale ? 'neutral' : index === 0 ? 'active' : 'info';
            if (!stale && sortedHeap()[0] && used[sortedHeap()[0].nodeId]) tone = 'info';
            return {
              value: `(${displayDist(entry.key)}, ${labelOf(graph, entry.nodeId)})`,
              tone,
              sub: stale ? 'stale' : undefined,
            };
          }),
          emptyText: 'empty',
          note: 'smallest key first · stale entries are skipped when popped',
        },
      ],
      tables: [
        {
          title: 'key[] / parent[] / in MST',
          columns: ['node', 'key', 'parent', 'in MST'],
          rows,
          note,
        },
      ],
      stats: [
        { label: 'Tree edges', value: String(picked), tone: 'good' },
        { label: 'Tree weight', value: String(totalWeight), tone: 'active' },
        { label: 'Heap size', value: String(heap.length), tone: 'info' },
        { label: 'In forest', value: `${inForest()} / ${graph.nodes.length}`, tone: 'neutral' },
      ],
    };
  };

  b.add(
    L('vector<int> key(n, INF), parent(n, -1);'),
    'Start Prim. Every key is ∞, every parent is undefined, and the min-heap is empty.',
    aux(undefined, 'key[v] is the cheapest known edge from the current tree to v.'),
  );

  for (const root of orderFromStart(graph, start)) {
    if (used[root]) continue;

    key[root] = 0;
    parent[root] = null;
    parentEdge[root] = null;
    heap.push({ key: 0, nodeId: root });
    b.setNode(root, 'frontier');
    b.setValue(root, 'k0');
    b.add(
      L('key[s] = 0;'),
      root === start
        ? `Start at node ${labelOf(graph, root)}: set key[${labelOf(graph, root)}] = 0 and push (0, ${labelOf(graph, root)}) into the min-heap.`
        : `Node ${labelOf(graph, root)} is still outside the forest. Start a new tree at ${labelOf(graph, root)} with key 0.`,
      aux(undefined, root === start ? undefined : 'The graph is disconnected: each component gets its own tree.'),
    );

    while (heap.length > 0) {
      resetTransient();
      const entries = sortedHeap();
      const next = entries[0];
      const v = next.nodeId;
      const vLabel = labelOf(graph, v);
      const heapPos = heap.findIndex((entry) => entry === next);
      heap.splice(heapPos === -1 ? 0 : heapPos, 1);

      if (used[v]) {
        b.add(
          L('if (used[v]) continue;'),
          `Heap minimum (${displayDist(next.key)}, ${vLabel}) is stale: ${vLabel} is already in the forest. Discard it.`,
          aux(undefined),
        );
        continue;
      }

      used[v] = true;
      if (parentEdge[v]) b.setEdge(parentEdge[v] as string, 'mst');
      if (parent[v] !== null) picked += 1;
      totalWeight += key[v];
      resetTransient();
      if (parentEdge[v]) b.setEdge(parentEdge[v] as string, 'mst');
      b.setNode(v, 'visited');
      b.add(
        L('used[v] = true;'),
        parent[v] === null
          ? `Add ${vLabel} to the forest as a new tree root (key 0).`
          : `Add ${vLabel} to the MST through edge ${labelOf(graph, parent[v] as string)} – ${vLabel} with weight ${displayDist(key[v])}. Tree weight is now ${totalWeight}.`,
        aux(v, parent[v] === null ? 'Root of a new tree.' : 'The lightest crossing edge is safe: cut property.'),
      );

      for (const entry of adj.get(v) ?? []) {
        const to = entry.to;
        const toLabel = labelOf(graph, to);
        const w = entry.weight;
        const wasMst = b.edgeStates[entry.edgeId] === 'mst';
        resetTransient();
        if (!wasMst) b.setEdge(entry.edgeId, 'considered');

        if (wasMst) {
          b.add(
            L('if (!used[to] && w < key[to])'),
            `Edge ${vLabel} – ${toLabel} is already in the MST. Ignore it.`,
            aux(v),
          );
          continue;
        }

        if (used[to]) {
          b.setEdge(entry.edgeId, 'rejected');
          b.add(
            L('if (!used[to] && w < key[to])'),
            `Edge ${vLabel} – ${toLabel} (weight ${w}): ${toLabel} is already in the forest, so this edge cannot improve the MST.`,
            aux(v),
          );
          continue;
        }

        const improves = w < key[to];
        b.add(
          L('if (!used[to] && w < key[to])'),
          improves
            ? `Edge ${vLabel} – ${toLabel} (weight ${w}) is lighter than key[${toLabel}] = ${displayDist(key[to])}. Update ${toLabel}'s key and parent.`
            : `Edge ${vLabel} – ${toLabel} (weight ${w}) is not lighter than key[${toLabel}] = ${displayDist(key[to])}. Keep the existing candidate.`,
          aux(v),
        );
        if (!improves) {
          b.setEdge(entry.edgeId, 'rejected');
          continue;
        }

        const oldParentEdge = parentEdge[to];
        key[to] = w;
        parent[to] = v;
        parentEdge[to] = entry.edgeId;
        if (oldParentEdge && oldParentEdge !== entry.edgeId) {
          const oldState = b.edgeStates[oldParentEdge];
          if (oldState !== 'mst') b.setEdge(oldParentEdge, 'default');
        }
        b.setEdge(entry.edgeId, 'relaxed');
        if (!used[to]) b.setNode(to, 'frontier');
        heap.push({ key: w, nodeId: to });
        b.setValue(to, `k${w}`);
        b.add(
          L('pq.push({key[to], to});'),
          `Set key[${toLabel}] = ${w} and parent[${toLabel}] = ${vLabel}. Push (${w}, ${toLabel}) into the min-heap.`,
          aux(v),
        );
      }
    }
  }

  resetTransient();
  for (const edge of graph.edges) {
    if (b.edgeStates[edge.id] === 'relaxed') b.setEdge(edge.id, 'default');
  }
  const components = graph.nodes.length - picked;
  b.add(
    L('return parent;'),
    components <= 1
      ? `Prim complete: a minimum spanning tree with ${picked} edge${picked === 1 ? '' : 's'} and total weight ${totalWeight}.`
      : `Prim complete: a minimum spanning forest with ${picked} edge${picked === 1 ? '' : 's'} across ${components} connected components. Total weight ${totalWeight}.`,
    aux(
      undefined,
      components <= 1
        ? 'Every node is in the tree and every chosen edge was the cheapest way to reach a new node.'
        : 'Each connected component has its own minimum spanning tree.',
    ),
  );
  return b.frames;
};
