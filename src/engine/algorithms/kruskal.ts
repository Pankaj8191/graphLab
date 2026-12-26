import type { AlgorithmFn, AuxState, AuxTableRow, GraphEdge, Tone } from '../types';
import { labelOf } from '../types';
import { codeLines, TraceBuilder } from '../trace';

export const kruskalCode = `struct DSU {
    vector<int> parent, sz;

    DSU(int n) : parent(n), sz(n, 1) {
        iota(parent.begin(), parent.end(), 0);
    }

    int find(int v) {
        if (v == parent[v]) return v;
        return parent[v] = find(parent[v]);          // path compression
    }

    bool unite(int a, int b) {
        a = find(a);
        b = find(b);
        if (a == b) return false;
        if (sz[a] < sz[b]) swap(a, b);               // union by size
        parent[b] = a;
        sz[a] += sz[b];
        return true;
    }
};

struct Edge { int u, v, w; };

vector<Edge> kruskal(int n, vector<Edge> edges) {
    sort(edges.begin(), edges.end(), [](const Edge& a, const Edge& b) {
        return a.w < b.w;                            // lightest edge first
    });
    DSU dsu(n);
    vector<Edge> mst;
    for (auto &e : edges) {                          // consider edges in order
        if ((int)mst.size() == n - 1) break;         // spanning tree complete
        if (dsu.unite(e.u, e.v)) {                   // different components?
            mst.push_back(e);                        // take this edge
        }
    }
    return mst;
}`;

const L = codeLines(kruskalCode);

export const kruskal: AlgorithmFn = (graph) => {
  if (graph.nodes.length === 0) return [];
  const b = new TraceBuilder(graph);
  const parent: Record<string, string> = {};
  const size: Record<string, number> = {};
  for (const node of graph.nodes) {
    parent[node.id] = node.id;
    size[node.id] = 1;
  }
  const sorted: Array<{ edge: GraphEdge; order: number }> = graph.edges
    .map((edge, order) => ({ edge, order }))
    .sort((a, b2) => a.edge.weight - b2.edge.weight || a.order - b2.order);

  const rootOf = (id: string): string => {
    let cur = id;
    while (parent[cur] !== cur) cur = parent[cur];
    return cur;
  };

  const componentCount = (): number => graph.nodes.filter((n) => parent[n.id] === n.id).length;

  const refreshValues = (): void => {
    for (const node of graph.nodes) {
      const root = rootOf(node.id);
      b.setValue(node.id, parent[node.id] === node.id ? `r${node.label}` : `→${labelOf(graph, root)}`);
    }
  };

  const resetNodesToBase = (): void => {
    for (const node of graph.nodes) {
      b.setNode(node.id, parent[node.id] === node.id ? 'unvisited' : 'visited');
    }
  };

  const selected = new Set<string>();
  const skipped = new Set<string>();
  let accepted = 0;
  let processed = 0;
  let totalWeight = 0;
  let currentId: string | undefined;
  let activeRoots: string[] = [];
  let tableNote: string | undefined;

  const edgeName = (edge: GraphEdge): string =>
    `${labelOf(graph, edge.from)} – ${labelOf(graph, edge.to)} (weight ${edge.weight})`;

  const aux = (note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = activeRoots.includes(n.id);
      return {
        cells: [n.label, labelOf(graph, parent[n.id]), size[n.id], labelOf(graph, rootOf(n.id))],
        tone: isActive ? ('active' as Tone) : undefined,
        active: isActive,
      };
    });
    return {
      lists: [
        {
          title: 'Sorted edge list',
          kind: 'sorted',
          items: sorted.map(({ edge }) => {
            const isSelected = selected.has(edge.id);
            const isSkipped = skipped.has(edge.id);
            const isCurrent = edge.id === currentId;
            let tone: Tone = 'neutral';
            if (isCurrent) tone = 'active';
            else if (isSelected) tone = 'good';
            else if (isSkipped) tone = 'bad';
            return {
              value: `${labelOf(graph, edge.from)} – ${labelOf(graph, edge.to)} (${edge.weight})`,
              tone,
              sub: isSelected ? 'in MST' : isSkipped ? 'skip' : isCurrent ? 'now' : 'later',
            };
          }),
          emptyText: 'no edges',
          note: 'lightest → heaviest',
        },
      ],
      tables: [
        {
          title: 'DSU state',
          columns: ['node', 'parent', 'size', 'root'],
          rows,
          note: note ?? tableNote,
        },
      ],
      stats: [
        { label: 'MST edges', value: `${accepted} / ${Math.max(graph.nodes.length - 1, 0)}`, tone: 'good' },
        { label: 'Total weight', value: String(totalWeight), tone: 'active' },
        { label: 'Considered', value: `${processed} / ${sorted.length}`, tone: 'neutral' },
        { label: 'Components', value: String(componentCount()), tone: 'info' },
      ],
    };
  };

  refreshValues();
  resetNodesToBase();
  b.add(
    L('sort(edges.begin(), edges.end()'),
    sorted.length === 0
      ? 'There are no edges to sort. Kruskal will start with an empty forest.'
      : `Sort the ${sorted.length} edges by weight from lightest to heaviest: ${sorted
          .map(({ edge }) => `${labelOf(graph, edge.from)}–${labelOf(graph, edge.to)} (${edge.weight})`)
          .join(', ')}.`,
    aux('Kruskal greedily takes the lightest edge that connects two different components.'),
  );

  for (const { edge } of sorted) {
    if (accepted === graph.nodes.length - 1) {
      b.add(
        L('if ((int)mst.size() == n - 1) break;'),
        `The spanning tree already has ${accepted} edge${accepted === 1 ? '' : 's'} (n − 1). Stop: the remaining heavier edges cannot improve it.`,
        aux('A tree on n nodes has exactly n − 1 edges.'),
      );
      break;
    }

    const u = edge.from;
    const v = edge.to;
    const uLabel = labelOf(graph, u);
    const vLabel = labelOf(graph, v);
    const ru = rootOf(u);
    const rv = rootOf(v);
    currentId = edge.id;
    activeRoots = [];
    tableNote = undefined;
    resetNodesToBase();
    b.setEdge(edge.id, 'considered');
    b.add(
      L('for (auto &e : edges)'),
      `Consider edge ${edgeName(edge)}. Ask the DSU whether ${uLabel} and ${vLabel} are already connected.`,
      aux('unite() finds both roots. Equal roots mean a cycle; different roots mean a merge.'),
    );

    b.setNode(u, 'active');
    b.setNode(v, 'active');
    activeRoots = [ru, rv];
    if (ru === rv) {
      skipped.add(edge.id);
      processed += 1;
      b.setEdge(edge.id, 'rejected');
      tableNote = undefined;
      b.add(
        L('if (dsu.unite(e.u, e.v))'),
        edge.from === edge.to
          ? `Self-loop ${uLabel} – ${vLabel} cannot belong to a spanning tree. unite() returns false; skip it.`
          : `${uLabel} and ${vLabel} already have the same root ${labelOf(graph, ru)}. Adding this edge would create a cycle, so unite() returns false and Kruskal skips it.`,
        aux(`Both endpoints are in the component rooted at ${labelOf(graph, ru)}.`),
      );
    } else {
      let a = ru;
      let c = rv;
      if (size[a] < size[c]) {
        const swap = a;
        a = c;
        c = swap;
      }
      parent[c] = a;
      size[a] += size[c];
      refreshValues();
      resetNodesToBase();
      b.setNode(a, 'active');
      b.setNode(c, 'active');
      activeRoots = [a, c];
      b.setEdge(edge.id, 'considered');
      processed += 1;
      b.add(
        L('if (dsu.unite(e.u, e.v))'),
        `The roots differ (${labelOf(graph, ru)} and ${labelOf(graph, rv)}). unite() merges the two components and returns true.`,
        aux(`Union by size: smaller root ${labelOf(graph, c)} attaches under larger root ${labelOf(graph, a)}.`),
      );

      selected.add(edge.id);
      accepted += 1;
      totalWeight += edge.weight;
      b.setEdge(edge.id, 'mst');
      resetNodesToBase();
      activeRoots = [];
      tableNote = undefined;
      b.add(
        L('mst.push_back(e);'),
        `Add edge ${uLabel} – ${vLabel} (weight ${edge.weight}) to the MST. It now has ${accepted} edge${accepted === 1 ? '' : 's'} and total weight ${totalWeight}.`,
        aux('This edge is safe: it connects two components with the lightest available edge.'),
      );
    }
  }

  currentId = undefined;
  activeRoots = [];
  resetNodesToBase();
  const components = componentCount();
  const isConnectedTree = accepted === graph.nodes.length - 1;
  b.add(
    L('return mst;'),
    isConnectedTree
      ? `Kruskal complete: a minimum spanning tree with ${accepted} edge${accepted === 1 ? '' : 's'} and total weight ${totalWeight}.`
      : `Kruskal complete: a minimum spanning forest with ${accepted} edge${accepted === 1 ? '' : 's'}, total weight ${totalWeight}, and ${components} connected components. The graph is disconnected.`,
    aux(
      isConnectedTree
        ? 'Every node is connected and the cheapest edges were chosen without creating a cycle.'
        : 'Each connected component gets its own minimum spanning tree.',
    ),
  );
  return b.frames;
};
