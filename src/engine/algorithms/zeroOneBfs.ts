import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { displayDist, INF, labelOf } from '../types';
import { buildAdjacency, codeLines, orderFromStart, TraceBuilder } from '../trace';

export const zeroOneBfsCode = `vector<int> buildPath(const vector<int>& parent, int start, int target) {
    vector<int> path;
    for (int cur = target; cur != -1; cur = parent[cur]) path.push_back(cur);
    reverse(path.begin(), path.end());
    if (path.empty() || path[0] != start) return {};
    return path;
}

vector<int> zeroOneBfs(int n, const vector<vector<pair<int,int>>>& adj, int start, int target) {
    const int INF = 1e9;
    vector<int> dist(n, INF), parent(n, -1);
    vector<char> done(n, false);
    deque<int> dq;
    vector<int> order = {start};
    for (int i = 0; i < n; ++i)
        if (i != start) order.push_back(i);
    for (int s : order) {                         // one tree per component
        if (done[s]) continue;                    // already settled
        dist[s] = 0;                              // new component root
        parent[s] = -1;
        dq.push_back(s);                          // root starts at the back
        while (!dq.empty()) {
            int v = dq.front(); dq.pop_front();   // take from the front
            if (done[v]) continue;                // stale duplicate entry
            done[v] = true;                       // settle v
            for (auto [to, w] : adj[v]) {         // scan outgoing edges
                if (dist[v] + w < dist[to]) {     // can we relax?
                    dist[to] = dist[v] + w;       // improve distance
                    parent[to] = v;               // update parent
                    if (w == 0) dq.push_front(to); // weight 0: front
                    else dq.push_back(to);        // weight 1: back
                }
            }
        }
    }
    return buildPath(parent, start, target);
}`;

const L = codeLines(zeroOneBfsCode);

export const zeroOneBfs: AlgorithmFn = (graph, startNode, endNode) => {
  if (graph.nodes.length === 0) return [];
  const start = graph.nodes.some((n) => n.id === startNode) ? startNode : graph.nodes[0].id;
  const target = endNode && graph.nodes.some((n) => n.id === endNode) ? endNode : undefined;
  const b = new TraceBuilder(graph);
  const adj = buildAdjacency(graph);
  const dist: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  const parentEdge: Record<string, string | null> = {};
  const done: Record<string, boolean> = {};
  for (const node of graph.nodes) {
    dist[node.id] = INF;
    parent[node.id] = null;
    parentEdge[node.id] = null;
    done[node.id] = false;
  }
  const deque: string[] = [];
  let settled = 0;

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

  const refreshTreeEdges = (): void => {
    for (const edge of graph.edges) {
      if (b.edgeStates[edge.id] === 'relaxed' && !isParentEdge(edge.id)) {
        b.setEdge(edge.id, 'default');
      }
    }
  };

  const aux = (activeId?: string, pathList?: string[], note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      const inDeque = deque.includes(n.id);
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (done[n.id]) tone = 'good';
      else if (inDeque) tone = 'info';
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
      title: 'Deque',
      kind: 'deque',
      items: deque.map((id, index) => ({
        value: labelOf(graph, id),
        tone: done[id] ? ('neutral' as Tone) : index === 0 ? ('active' as Tone) : ('info' as Tone),
        sub: done[id] ? 'stale' : undefined,
      })),
      emptyText: 'empty',
      note: 'front → back · weight 0 goes to the front, weight 1 to the back',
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
        { label: 'Deque size', value: String(deque.length), tone: 'info' },
        { label: 'Source', value: labelOf(graph, start), tone: 'neutral' },
      ],
    };
  };

  b.add(
    L('vector<int> dist(n, INF), parent(n, -1);'),
    'Start 0-1 BFS. Every distance is ∞ and the deque is empty.',
    aux(),
  );

  for (const root of orderFromStart(graph, start)) {
    if (done[root]) continue;
    dist[root] = 0;
    parent[root] = null;
    parentEdge[root] = null;
    deque.push(root);
    b.setNode(root, 'frontier');
    b.setValue(root, 'd0');
    b.add(
      L('dist[s] = 0;'),
      root === start
        ? `Start at node ${labelOf(graph, root)}: set dist[${labelOf(graph, root)}] = 0 and push it to the back of the deque.`
        : `Node ${labelOf(graph, root)} was not reached. Start a new tree at ${labelOf(graph, root)} with distance 0.`,
      aux(undefined, undefined, root === start ? undefined : 'New component root.'),
    );

    while (deque.length > 0) {
      resetTransient();
      const v = deque.shift() as string;
      const vLabel = labelOf(graph, v);
      if (done[v]) {
        b.add(
          L('if (done[v]) continue;'),
          `The deque front is ${vLabel}, but ${vLabel} is already settled (a stale copy). Skip it.`,
          aux(undefined),
        );
        continue;
      }

      b.setNode(v, 'active');
      b.add(
        L('int v = dq.front(); dq.pop_front();'),
        `Take ${vLabel} from the front of the deque (dist = ${displayDist(dist[v])}).`,
        aux(v),
      );

      done[v] = true;
      settled += 1;
      b.setNode(v, 'visited');
      b.add(
        L('done[v] = true;'),
        `Settle ${vLabel} at distance ${displayDist(dist[v])}. Its distance is final.`,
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
            ? `Inspect edge ${vLabel} – ${toLabel} (weight ${w}): dist[${vLabel}] + ${w} = ${candidate} < dist[${toLabel}] = ${displayDist(dist[to])}. Relax it.`
            : `Inspect edge ${vLabel} – ${toLabel} (weight ${w}): ${candidate} is not smaller than dist[${toLabel}] = ${displayDist(dist[to])}. Keep it.`,
          aux(v),
        );
        if (!improves) continue;

        const old = dist[to];
        dist[to] = candidate;
        parent[to] = v;
        parentEdge[to] = entry.edgeId;
        refreshTreeEdges();
        b.setEdge(entry.edgeId, 'relaxed');
        if (!done[to]) {
          b.setNode(to, 'frontier');
          if (w === 0) deque.unshift(to);
          else deque.push(to);
        }
        b.setValue(to, `d${candidate}`);
        b.add(
          w === 0 ? L('if (w == 0) dq.push_front(to);') : L('else dq.push_back(to);'),
          `Relax ${vLabel} – ${toLabel}: dist[${toLabel}] drops from ${displayDist(old)} to ${candidate}. ` +
            (w === 0
              ? `Weight 0 puts ${toLabel} at the front of the deque.`
              : `Weight 1 puts ${toLabel} at the back of the deque.`),
          aux(v),
        );
      }
    }
  }

  if (!target) {
    resetTransient();
    b.add(
      L('return buildPath(parent, start, target);'),
      `0-1 BFS complete. Every component was processed: ${settled} of ${graph.nodes.length} nodes settled.`,
      aux(undefined, undefined, 'No target selected. Choose a target to reconstruct a path.'),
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
  const reachesStart = chain.length > 0 && chain[chain.length - 1] === start;
  resetTransient();

  if (!reachesStart) {
    const why =
      dist[target] >= INF / 2
        ? `Target ${labelOf(graph, target)} is not reachable from ${labelOf(graph, start)}.`
        : `Target ${labelOf(graph, target)} belongs to a different component tree, so no path exists from ${labelOf(graph, start)}.`;
    b.add(L('if (path.empty() || path[0] != start) return {};'), why, aux(undefined));
    return b.frames;
  }

  const path = chain.slice().reverse();
  b.setNode(target, 'path');
  b.add(
    L('vector<int> path;'),
    `Start at target ${labelOf(graph, target)} and follow parent[] backwards.`,
    aux(undefined, [target]),
  );
  cur = target;
  while (cur !== start && cur !== null) {
    const fromId = cur;
    const p = parent[cur] as string;
    const pe = parentEdge[cur];
    if (pe) b.setEdge(pe, 'path');
    b.setNode(p, 'path');
    cur = p;
    b.add(
      L('for (int cur = target; cur != -1; cur = parent[cur])'),
      `Move from ${labelOf(graph, fromId)} to its parent ${labelOf(graph, p)}.`,
      aux(undefined, chain.slice(0, chain.indexOf(p) + 1)),
    );
  }
  for (const id of path) b.setNode(id, 'path');
  b.add(
    L('return path;'),
    `Minimum-cost path found: ${path.map((id) => labelOf(graph, id)).join(' → ')}. Total cost = ${displayDist(dist[target])}.`,
    aux(undefined, path, '0-1 BFS handles weights 0 and 1 in linear time.'),
  );
  return b.frames;
};
