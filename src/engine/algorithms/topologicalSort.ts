import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { labelOf } from '../types';
import { buildNeighborList, codeLines, TraceBuilder } from '../trace';

export const topologicalSortCode = `vector<int> topoSort(int n, const vector<vector<int>>& adj) {
    vector<int> indeg(n, 0), order;
    for (int v = 0; v < n; ++v)             // count incoming edges
        for (int to : adj[v]) indeg[to]++;
    queue<int> q;
    for (int v = 0; v < n; ++v)             // seeds: in-degree 0
        if (indeg[v] == 0) q.push(v);
    while (!q.empty()) {
        int v = q.front(); q.pop();         // take next vertex
        order.push_back(v);                 // append to topological order
        for (int to : adj[v]) {             // remove outgoing edges
            if (--indeg[to] == 0) q.push(to); // becomes a source
        }
    }
    if ((int)order.size() != n) return {};  // cycle detected
    return order;
}`;

const L = codeLines(topologicalSortCode);

export const topologicalSort: AlgorithmFn = (graph) => {
  if (graph.nodes.length === 0) return [];
  const b = new TraceBuilder(graph);
  const adj = buildNeighborList(graph);
  const indeg: Record<string, number> = {};
  for (const node of graph.nodes) indeg[node.id] = 0;
  for (const edge of graph.edges) indeg[edge.to] += 1;

  const queue: string[] = [];
  const order: string[] = [];
  const processed = new Set<string>();

  const aux = (activeId?: string, cycleNodes?: Set<string>, note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      const inQueue = queue.includes(n.id);
      const isDone = processed.has(n.id);
      const isCycle = cycleNodes?.has(n.id) ?? false;
      let tone: Tone | undefined;
      if (isCycle) tone = 'bad';
      else if (isActive) tone = 'active';
      else if (isDone) tone = 'good';
      else if (inQueue) tone = 'info';
      return {
        cells: [n.label, indeg[n.id]],
        tone,
        active: isActive,
      };
    });
    return {
      lists: [
        {
          title: 'Topological order',
          kind: 'chips',
          items: order.map((id, index) => ({
            value: labelOf(graph, id),
            sub: `#${index + 1}`,
            tone: 'good' as Tone,
          })),
          emptyText: 'not built yet',
          note: 'first → last',
        },
        {
          title: 'Queue',
          kind: 'queue',
          items: queue.map((id, index) => ({
            value: labelOf(graph, id),
            tone: index === 0 ? ('active' as Tone) : ('info' as Tone),
          })),
          emptyText: 'empty',
          note: 'front → back · nodes with in-degree 0',
        },
      ],
      tables: [
        {
          title: 'in-degree[]',
          columns: ['node', 'in-degree'],
          rows,
          note,
        },
      ],
      stats: [
        { label: 'Ordered', value: `${processed.size} / ${graph.nodes.length}`, tone: 'good' },
        { label: 'In queue', value: String(queue.length), tone: 'info' },
        { label: 'Edges', value: String(graph.edges.length), tone: 'neutral' },
      ],
    };
  };

  b.add(
    L('vector<int> indeg(n, 0), order;'),
    'Compute the in-degree of every node by counting incoming edges.',
    aux(undefined, undefined, 'In-degree = number of edges that point into a node.'),
  );

  for (const node of graph.nodes) {
    if (indeg[node.id] === 0) {
      queue.push(node.id);
      b.setNode(node.id, 'frontier');
    }
  }
  b.add(
    L('if (indeg[v] == 0) q.push(v);'),
    queue.length > 0
      ? `Enqueue every node with in-degree 0: ${queue.map((id) => labelOf(graph, id)).join(', ')}. These nodes have no prerequisites.`
      : 'No node has in-degree 0. The graph has a cycle, so the queue starts empty.',
    aux(),
  );

  let activeId: string | undefined;
  while (queue.length > 0) {
    for (const edge of graph.edges) {
      if (b.edgeStates[edge.id] === 'considered') b.setEdge(edge.id, 'rejected');
    }

    const v = queue.shift() as string;
    const vLabel = labelOf(graph, v);
    activeId = v;
    b.setNode(v, 'active');
    b.add(
      L('int v = q.front(); q.pop();'),
      `Dequeue ${vLabel}. It has in-degree 0, so every prerequisite is already in the order.`,
      aux(v),
    );

    order.push(v);
    processed.add(v);
    b.setNode(v, 'visited');
    b.add(
      L('order.push_back(v);'),
      `Append ${vLabel} to the topological order at position ${order.length}.`,
      aux(v),
    );

    for (const entry of adj.get(v) ?? []) {
      const to = entry.to;
      const toLabel = labelOf(graph, to);
      const oldIndeg = indeg[to];
      indeg[to] -= 1;
      b.setEdge(entry.edgeId, 'considered');
      const becameZero = indeg[to] === 0;
      if (becameZero) {
        queue.push(to);
        if (!processed.has(to)) b.setNode(to, 'frontier');
      }
      b.add(
        L('if (--indeg[to] == 0) q.push(to);'),
        `Remove edge ${vLabel} → ${toLabel}. in-degree[${toLabel}] drops from ${oldIndeg} to ${indeg[to]}.` +
          (becameZero
            ? ` ${toLabel} now has no remaining prerequisites and enters the queue.`
            : ''),
        aux(v),
      );
    }
  }

  for (const edge of graph.edges) {
    if (b.edgeStates[edge.id] === 'considered') b.setEdge(edge.id, 'rejected');
  }

  if (processed.size !== graph.nodes.length) {
    const cycleNodes = new Set(graph.nodes.filter((n) => !processed.has(n.id)).map((n) => n.id));
    for (const id of cycleNodes) b.setNode(id, 'negative');
    for (const edge of graph.edges) {
      if (cycleNodes.has(edge.from) && cycleNodes.has(edge.to)) b.setEdge(edge.id, 'cycle');
    }
    b.add(
      L('if ((int)order.size() != n) return {};'),
      `Cycle detected: only ${processed.size} of ${graph.nodes.length} nodes were ordered. The remaining nodes form a cycle, so no topological order exists.`,
      aux(activeId, cycleNodes, 'Red nodes and edges belong to the unprocessed cyclic part.'),
    );
    return b.frames;
  }

  b.add(
    L('return order;'),
    `Topological order complete: ${order.map((id) => labelOf(graph, id)).join(' → ')}. Every directed edge points forward in this order.`,
    aux(activeId, undefined, 'All in-degrees are 0 and every node is in the order.'),
  );
  return b.frames;
};
