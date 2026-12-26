import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { displayDist, INF, labelOf } from '../types';
import {
  buildNeighborList,
  clearTransientEdges,
  codeLines,
  orderFromStart,
  TraceBuilder,
} from '../trace';

export const bfsCode = `vector<int> buildPath(const vector<int>& parent, int start, int target) {
    vector<int> path;
    for (int cur = target; cur != -1; cur = parent[cur]) path.push_back(cur);
    reverse(path.begin(), path.end());
    if (path.empty() || path[0] != start) return {};
    return path;
}

vector<int> bfs(int n, const vector<vector<int>>& adj, int start, int target) {
    const int INF = 1e9;
    vector<int> dist(n, INF), parent(n, -1);
    queue<int> q;
    vector<int> roots = {start};
    for (int i = 0; i < n; ++i)
        if (i != start) roots.push_back(i);   // start first, then every component
    for (int s : roots) {                     // one BFS tree per component
        if (dist[s] != INF) continue;         // already reached from start
        dist[s] = 0;                          // new tree root
        parent[s] = -1;                       // root has no parent
        q.push(s);                            // enqueue root
        while (!q.empty()) {
            int v = q.front(); q.pop();       // dequeue front
            for (int to : adj[v]) {           // scan neighbours (weights ignored)
                if (dist[to] != INF) continue;// already discovered
                dist[to] = dist[v] + 1;       // BFS layer distance
                parent[to] = v;               // record BFS tree parent
                q.push(to);                   // enqueue newly found node
            }
        }
    }
    return buildPath(parent, start, target);  // follow parent[] back to start
}`;

const L = codeLines(bfsCode);

export const bfs: AlgorithmFn = (graph, startNode, endNode) => {
  if (graph.nodes.length === 0) return [];
  const start = graph.nodes.some((n) => n.id === startNode) ? startNode : graph.nodes[0].id;
  const target = endNode && graph.nodes.some((n) => n.id === endNode) ? endNode : undefined;
  const b = new TraceBuilder(graph);
  const adj = buildNeighborList(graph);
  const dist: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  const parentEdge: Record<string, string | null> = {};
  for (const node of graph.nodes) {
    dist[node.id] = INF;
    parent[node.id] = null;
    parentEdge[node.id] = null;
  }

  const queue: string[] = [];
  let finishedCount = 0;

  const aux = (activeId?: string, pathList?: string[], note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      const isPath = pathList?.includes(n.id) ?? false;
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (isPath) tone = 'good';
      else if (queue.includes(n.id)) tone = 'info';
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
    if (pathList) {
      lists.push({
        title: 'Shortest path',
        kind: 'chips',
        items: pathList.map((id) => ({ value: labelOf(graph, id), tone: 'good' as Tone })),
        note: 'source → target',
      });
    }
    lists.push({
      title: 'Queue',
      kind: 'queue',
      items: queue.map((id, index) => ({
        value: labelOf(graph, id),
        tone: index === 0 ? ('active' as Tone) : ('info' as Tone),
      })),
      emptyText: 'empty',
      note: 'front → back',
    });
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
        { label: 'Finished', value: `${finishedCount} / ${graph.nodes.length}`, tone: 'good' },
        { label: 'In queue', value: String(queue.length), tone: 'info' },
        { label: 'Source', value: labelOf(graph, start), tone: 'neutral' },
      ],
    };
  };

  b.add(
    L('vector<int> dist(n, INF), parent(n, -1);'),
    'Start BFS. All nodes are unvisited and the queue is empty.',
    aux(undefined, undefined, 'Weights are ignored: every edge has cost 1.'),
  );

  const roots = orderFromStart(graph, start);
  for (const root of roots) {
    if (dist[root] < INF / 2) continue;

    dist[root] = 0;
    parent[root] = null;
    parentEdge[root] = null;
    queue.push(root);
    b.setNode(root, 'frontier');
    b.setValue(root, 'd0');
    b.add(
      L('dist[s] = 0;'),
      root === start
        ? `Start at node ${labelOf(graph, root)}: set dist[${labelOf(graph, root)}] = 0 and enqueue it.`
        : `Node ${labelOf(graph, root)} was not reached from ${labelOf(graph, start)}. Start a new BFS tree at ${labelOf(graph, root)} with distance 0.`,
      aux(undefined, undefined, root === start ? undefined : 'A new tree root starts its own component.'),
    );

    while (queue.length > 0) {
      clearTransientEdges(b);
      const v = queue.shift() as string;
      const vLabel = labelOf(graph, v);
      b.setNode(v, 'active');
      b.add(L('int v = q.front(); q.pop();'), `Dequeue ${vLabel} (distance ${displayDist(dist[v])}).`, aux(v));

      for (const entry of adj.get(v) ?? []) {
        const to = entry.to;
        const toLabel = labelOf(graph, to);
        const wasTree = b.edgeStates[entry.edgeId] === 'tree';
        clearTransientEdges(b);
        b.setEdge(entry.edgeId, wasTree ? 'tree' : 'considered');
        b.add(
          L('for (int to : adj[v])'),
          `Inspect edge ${vLabel} – ${toLabel}. BFS ignores its weight.`,
          aux(v),
        );

        if (dist[to] < INF / 2) {
          b.setEdge(entry.edgeId, wasTree ? 'tree' : 'rejected');
          b.add(
            L('if (dist[to] != INF) continue;'),
            `${toLabel} is already discovered (dist = ${displayDist(dist[to])}). Skip this edge.`,
            aux(v),
          );
          continue;
        }

        dist[to] = dist[v] + 1;
        parent[to] = v;
        parentEdge[to] = entry.edgeId;
        queue.push(to);
        b.setEdge(entry.edgeId, 'tree');
        b.setNode(to, 'frontier');
        b.setValue(to, `d${dist[to]}`);
        b.add(
          L('dist[to] = dist[v] + 1;'),
          `Discover ${toLabel} via ${vLabel}: dist[${toLabel}] = ${dist[to]}, parent[${toLabel}] = ${vLabel}. Enqueue ${toLabel}.`,
          aux(v),
        );
      }

      b.setNode(v, 'visited');
      finishedCount += 1;
      clearTransientEdges(b);
      b.add(
        L('for (int to : adj[v])'),
        `Finish ${vLabel}. All its neighbours are scanned; move to the next node in the queue.`,
        aux(undefined),
      );
    }
  }

  if (!target) {
    b.add(
      L('return buildPath(parent, start, target);'),
      `BFS complete. Every component was traversed: ${finishedCount} of ${graph.nodes.length} nodes finished.`,
      aux(undefined, undefined, 'No target selected. Choose a target to reconstruct a path.'),
    );
    return b.frames;
  }

  // Reconstruct shortest path from start to target (or explain why there is none).
  const chain: string[] = [];
  let cur: string | null = target;
  while (cur !== null) {
    chain.push(cur);
    if (cur === start) break;
    cur = parent[cur];
  }
  const reachesStart = chain[chain.length - 1] === start;

  if (!reachesStart) {
    const why =
      dist[target] >= INF / 2
        ? `Target ${labelOf(graph, target)} is not reachable from ${labelOf(graph, start)}.`
        : `Target ${labelOf(graph, target)} belongs to a different BFS tree, so no path exists from ${labelOf(graph, start)}.`;
    b.add(L('if (path.empty() || path[0] != start) return {};'), why, aux(undefined));
    return b.frames;
  }

  const path = chain.slice().reverse();
  b.setNode(target, 'path');
  b.add(
    L('vector<int> path;'),
    `Reconstruct the shortest path: start at target ${labelOf(graph, target)} and follow parent[] backwards.`,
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
      `Move from ${labelOf(graph, fromId)} to its parent ${labelOf(graph, p)} via edge ${labelOf(graph, p)} – ${labelOf(graph, fromId)}.`,
      aux(undefined, chain.slice(0, chain.indexOf(p) + 1)),
    );
  }

  for (const id of path) b.setNode(id, 'path');
  b.add(
    L('return path;'),
    `Shortest path found: ${path.map((id) => labelOf(graph, id)).join(' → ')}. It uses ${path.length - 1} edge${path.length - 1 === 1 ? '' : 's'}.`,
    aux(undefined, path, 'BFS finds a path with the fewest edges.'),
  );
  return b.frames;
};
