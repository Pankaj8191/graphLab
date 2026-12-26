import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { labelOf } from '../types';
import { buildNeighborList, clearTransientEdges, codeLines, orderFromStart, TraceBuilder } from '../trace';

export const dfsCode = `vector<int> tin(n, -1), tout(n, -1), parent(n, -1);
int timer = 0;
vector<int> st; // recursion stack (for visualisation)

void dfs(int v, int p) {
    parent[v] = p;
    tin[v] = timer++;               // entry timestamp
    st.push_back(v);                // push onto recursion stack
    for (int to : adj[v]) {         // scan neighbours of v
        if (to == p) continue;      // skip parent edge
        if (tin[to] != -1) continue;// already visited (back edge)
        dfs(to, v);                 // tree edge: recurse
    }
    st.pop_back();                  // pop from recursion stack
    tout[v] = timer++;              // exit timestamp
}

void dfsAll(int start) {
    vector<int> order = {start};
    for (int i = 0; i < n; ++i)
        if (i != start) order.push_back(i);
    for (int s : order)             // roots handle components
        if (tin[s] == -1) dfs(s, -1);
}`;

const L = codeLines(dfsCode);

export const dfs: AlgorithmFn = (graph, startNode) => {
  if (graph.nodes.length === 0) return [];
  const start = graph.nodes.some((n) => n.id === startNode) ? startNode : graph.nodes[0].id;
  const b = new TraceBuilder(graph);
  const adj = buildNeighborList(graph);
  const tin: Record<string, number> = {};
  const tout: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  for (const node of graph.nodes) {
    tin[node.id] = -1;
    tout[node.id] = -1;
    parent[node.id] = null;
  }
  const stack: string[] = [];
  let timer = 0;
  let finished = 0;

  const aux = (activeId?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const inStack = stack.includes(n.id);
      const isActive = n.id === activeId;
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (inStack) tone = 'info';
      else if (tin[n.id] !== -1) tone = 'neutral';
      return {
        cells: [
          n.label,
          tin[n.id] === -1 ? '–' : tin[n.id],
          tout[n.id] === -1 ? '–' : tout[n.id],
          parent[n.id] ? labelOf(graph, parent[n.id] as string) : '–',
        ],
        tone,
        active: isActive,
      };
    });
    return {
      lists: [
        {
          title: 'Recursion stack',
          kind: 'stack',
          items: stack.map((id, index) => ({
            value: labelOf(graph, id),
            tone: index === stack.length - 1 ? ('active' as Tone) : ('info' as Tone),
          })),
          emptyText: 'empty',
          note: 'bottom → top · top is the active call',
        },
      ],
      tables: [
        {
          title: 'tin[] / tout[]',
          columns: ['node', 'tin', 'tout', 'parent'],
          rows,
          note: 'timer increments on entry and again on exit.',
        },
      ],
      stats: [
        { label: 'Finished', value: `${finished} / ${graph.nodes.length}`, tone: 'good' },
        { label: 'Depth', value: String(stack.length), tone: 'info' },
        { label: 'Timer', value: String(timer), tone: 'neutral' },
      ],
    };
  };

  b.add(
    L('vector<int> tin(n, -1), tout(n, -1), parent(n, -1);'),
    'Start DFS. Every node is unvisited, and the recursion stack is empty.',
    aux(),
  );

  const enter = (v: string, p: string | null, newTree: boolean): void => {
    const vLabel = labelOf(graph, v);
    parent[v] = p;
    tin[v] = timer++;
    if (stack.length > 0) b.setNode(stack[stack.length - 1], 'frontier');
    stack.push(v);
    b.setNode(v, 'active');
    b.setValue(v, `${tin[v]}/–`);

    let entryMessage: string;
    if (newTree) {
      entryMessage =
        v === start
          ? `Enter start node ${vLabel}: set tin[${vLabel}] = ${tin[v]} and push it onto the recursion stack.`
          : `Start a new DFS tree at ${vLabel}: set tin[${vLabel}] = ${tin[v]} and push it onto the recursion stack.`;
    } else {
      entryMessage = `Enter ${vLabel} from ${labelOf(graph, p as string)}: set tin[${vLabel}] = ${tin[v]}. Recursion depth is ${stack.length}.`;
    }
    b.add(L('tin[v] = timer++;'), entryMessage, aux(v));

    for (const entry of adj.get(v) ?? []) {
      const to = entry.to;
      const toLabel = labelOf(graph, to);
      const wasTree = b.edgeStates[entry.edgeId] === 'tree';
      clearTransientEdges(b, (id) => b.edgeStates[id] === 'tree');
      // clearTransientEdges keeps tree edges untouched; only considered/rejected reset.

      if (to === p) {
        b.setEdge(entry.edgeId, wasTree ? 'tree' : 'rejected');
        b.add(
          L('if (to == p) continue;'),
          `Skip edge ${vLabel} – ${toLabel}: it leads back to the parent of ${vLabel}.`,
          aux(v),
        );
        continue;
      }

      if (tin[to] !== -1) {
        b.setEdge(entry.edgeId, wasTree ? 'tree' : 'rejected');
        const kind = tout[to] === -1 ? 'is still on the recursion stack (a back edge)' : 'is already finished';
        b.add(
          L('if (tin[to] != -1) continue;'),
          `${toLabel} ${kind}. Skip edge ${vLabel} – ${toLabel}.`,
          aux(v),
        );
        continue;
      }

      // Tree edge: recurse.
      clearTransientEdges(b, (id) => b.edgeStates[id] === 'tree');
      b.setEdge(entry.edgeId, 'tree');
      b.setNode(to, 'frontier');
      b.add(
        L('dfs(to, v);'),
        `Edge ${vLabel} – ${toLabel} is a tree edge. Call dfs(${toLabel}, ${vLabel}).`,
        aux(v),
      );
      enter(to, v, false);
      // On return, the caller is the active stack frame again.
      b.setNode(v, 'active');
    }

    clearTransientEdges(b, (id) => b.edgeStates[id] === 'tree');
    stack.pop();
    tout[v] = timer++;
    b.setNode(v, 'visited');
    b.setValue(v, `${tin[v]}/${tout[v]}`);
    finished += 1;
    if (stack.length > 0) b.setNode(stack[stack.length - 1], 'active');
    b.add(
      L('tout[v] = timer++;'),
      `Exit ${vLabel}: set tout[${vLabel}] = ${tout[v]} and pop it from the recursion stack.`,
      aux(stack.length > 0 ? stack[stack.length - 1] : undefined),
    );
  };

  for (const root of orderFromStart(graph, start)) {
    if (tin[root] !== -1) continue;
    enter(root, null, true);
  }

  b.add(
    L('for (int s : order)'),
    `DFS complete. The DFS forest covers every component; ${finished} of ${graph.nodes.length} nodes finished.`,
    aux(),
  );
  return b.frames;
};
