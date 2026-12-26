import type { AlgorithmFn, AuxState, AuxTableRow, Tone } from '../types';
import { labelOf } from '../types';
import { codeLines, TraceBuilder } from '../trace';

export const dsuCode = `struct DSU {
    vector<int> parent, sz;

    DSU(int n) : parent(n), sz(n, 1) {
        iota(parent.begin(), parent.end(), 0);   // every node is its own root
    }

    int find(int v) {
        if (v == parent[v]) return v;            // v is a root
        return parent[v] = find(parent[v]);      // path compression
    }

    bool unite(int a, int b) {
        a = find(a);                             // root of a
        b = find(b);                             // root of b
        if (a == b) return false;                // already in the same set
        if (sz[a] < sz[b]) swap(a, b);           // a = larger set
        parent[b] = a;                           // attach smaller root under larger
        sz[a] += sz[b];                          // update set size
        return true;
    }
};

void runDSU(int n, const vector<pair<int,int>>& edges) {
    DSU dsu(n);
    for (auto [u, v] : edges) dsu.unite(u, v);
}`;

const L = codeLines(dsuCode);

interface FindInfo {
  side: 'u' | 'v';
  trail: string[];
  current: string;
  root?: string;
  compressed: Set<string>;
  finished: boolean;
}

export const dsu: AlgorithmFn = (graph) => {
  if (graph.nodes.length === 0) return [];
  const b = new TraceBuilder(graph);
  const parent: Record<string, string> = {};
  const size: Record<string, number> = {};
  for (const node of graph.nodes) {
    parent[node.id] = node.id;
    size[node.id] = 1;
  }
  let processed = 0;
  let unions = 0;
  let skipped = 0;
  let findInfos: FindInfo[] = [];
  let trailNodes: string[] = [];
  let activeId: string | undefined;
  let tableNote: string | undefined;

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

  const aux = (note?: string): AuxState => {
    const rows: AuxTableRow[] = graph.nodes.map((n) => {
      const isActive = n.id === activeId;
      const onTrail = trailNodes.includes(n.id);
      let tone: Tone | undefined;
      if (isActive) tone = 'active';
      else if (onTrail) tone = 'info';
      return {
        cells: [n.label, labelOf(graph, parent[n.id]), size[n.id], labelOf(graph, rootOf(n.id))],
        tone,
        active: isActive,
      };
    });
    return {
      lists: findInfos.map((info) => ({
        title: `find(${info.side})`,
        kind: 'chips' as const,
        items: info.trail.map((id) => {
          let tone: Tone = 'info';
          if (info.current === id) tone = 'active';
          else if (info.root === id) tone = 'good';
          else if (info.compressed.has(id)) tone = 'good';
          return { value: labelOf(graph, id), tone };
        }),
        note: info.finished
          ? `returned root ${labelOf(graph, info.root as string)}`
          : 'start → root · following parent[]',
      })),
      tables: [
        {
          title: 'parent[] / size[]',
          columns: ['node', 'parent', 'size', 'root'],
          rows,
          note: note ?? tableNote,
        },
      ],
      stats: [
        { label: 'Edges processed', value: `${processed} / ${graph.edges.length}`, tone: 'neutral' },
        { label: 'Unions', value: String(unions), tone: 'good' },
        { label: 'Skipped', value: String(skipped), tone: 'warn' },
        { label: 'Components', value: String(componentCount()), tone: 'info' },
      ],
    };
  };

  refreshValues();
  resetNodesToBase();
  b.add(
    L('DSU(int n) : parent(n), sz(n, 1)'),
    `Initialize ${graph.nodes.length} singleton set${graph.nodes.length === 1 ? '' : 's'}: every node is its own root with size 1.`,
    aux('parent[v] = v and size[v] = 1 for every node.'),
  );

  const traceFind = (x: string, side: 'u' | 'v'): string => {
    const info: FindInfo = {
      side,
      trail: [x],
      current: x,
      compressed: new Set<string>(),
      finished: false,
    };
    findInfos.push(info);
    resetNodesToBase();
    const trail: string[] = [x];
    let cur = x;

    // Descend from x to its root, showing each parent hop.
    while (true) {
      info.trail = [...trail];
      info.current = cur;
      trailNodes = [...trail];
      activeId = cur;
      resetNodesToBase();
      for (const id of trail) b.setNode(id, id === cur ? 'active' : 'frontier');
      const curLabel = labelOf(graph, cur);
      const p = parent[cur];
      b.add(
        L('if (v == parent[v]) return v;'),
        p === cur
          ? `find(${side}): ${curLabel} is a root because parent[${curLabel}] = ${curLabel}. Return ${curLabel}.`
          : `find(${side}): ${curLabel} is not a root. Follow parent[${curLabel}] = ${labelOf(graph, p)}.`,
        aux(),
      );
      if (p === cur) break;
      cur = p;
      trail.push(cur);
    }

    const root = cur;
    info.root = root;
    info.current = '';
    // Unwind the recursion and point every node on the trail straight to the root.
    for (let i = trail.length - 2; i >= 0; i -= 1) {
      const nodeId = trail[i];
      parent[nodeId] = root;
      info.compressed.add(nodeId);
      info.trail = [...trail];
      trailNodes = [...trail];
      activeId = nodeId;
      resetNodesToBase();
      b.setNode(root, 'frontier');
      for (const id of info.compressed) b.setNode(id, 'visited');
      b.setNode(nodeId, 'active');
      refreshValues();
      b.add(
        L('return parent[v] = find(parent[v]);'),
        `Path compression: set parent[${labelOf(graph, nodeId)}] = ${labelOf(graph, root)}, so ${labelOf(graph, nodeId)} points straight to root ${labelOf(graph, root)}.`,
        aux(),
      );
    }

    info.finished = true;
    info.trail = [...trail];
    info.current = root;
    trailNodes = [...trail];
    activeId = root;
    resetNodesToBase();
    b.setNode(root, 'active');
    for (const id of info.compressed) b.setNode(id, 'visited');
    return root;
  };

  for (const edge of graph.edges) {
    const u = edge.from;
    const v = edge.to;
    const uLabel = labelOf(graph, u);
    const vLabel = labelOf(graph, v);
    const edgeLabel = edge.weight === 1 ? `${uLabel} – ${vLabel}` : `${uLabel} – ${vLabel} (weight ${edge.weight})`;

    findInfos = [];
    trailNodes = [];
    activeId = undefined;
    resetNodesToBase();
    b.setEdge(edge.id, 'considered');
    b.add(
      L('for (auto [u, v] : edges) dsu.unite(u, v);'),
      `Process edge ${edgeLabel}. Call unite(${uLabel}, ${vLabel}): first find the root of ${uLabel}.`,
      aux('unite() first finds both roots, then decides whether a merge is needed.'),
    );

    const rootU = traceFind(u, 'u');

    // Between the two finds, keep the first find path visible as data but reset the canvas highlight.
    resetNodesToBase();
    trailNodes = [];
    activeId = undefined;
    b.add(
      L('b = find(b);'),
      `find(${uLabel}) = ${labelOf(graph, rootU)}. Now find the root of ${vLabel}.`,
      aux('Parent and size arrays are unchanged so far.'),
    );

    const rootV = traceFind(v, 'v');

    resetNodesToBase();
    trailNodes = [];
    activeId = undefined;

    if (rootU === rootV) {
      skipped += 1;
      b.setEdge(edge.id, 'cycle');
      b.setNode(rootU, 'negative');
      activeId = rootU;
      tableNote = undefined;
      b.add(
        L('if (a == b) return false;'),
        `find(${uLabel}) = find(${vLabel}) = ${labelOf(graph, rootU)}. Both nodes are already in the same set; edge ${uLabel} – ${vLabel} would create a cycle, so skip it.`,
        aux('Same root: no union. The edge is marked as a cycle edge.'),
      );
    } else {
      b.add(
        L('if (a == b) return false;'),
        `find(${uLabel}) = ${labelOf(graph, rootU)} and find(${vLabel}) = ${labelOf(graph, rootV)}. The roots differ, so a union will merge the two sets.`,
        aux('Different roots: the edge connects two different components.'),
      );

      let a = rootU;
      let c = rootV;
      if (size[a] < size[c]) {
        const swap = a;
        a = c;
        c = swap;
      }
      b.setEdge(edge.id, 'considered');
      b.setNode(a, 'active');
      b.setNode(c, 'frontier');
      activeId = a;
      b.add(
        L('if (sz[a] < sz[b]) swap(a, b);'),
        `Union by size: root ${labelOf(graph, c)} (size ${size[c]}) attaches under root ${labelOf(graph, a)} (size ${size[a]}), so the smaller tree moves.`,
        aux('The larger set keeps its root, which keeps the tree shallow.'),
      );

      parent[c] = a;
      size[a] += size[c];
      refreshValues();
      resetNodesToBase();
      activeId = a;
      b.setEdge(edge.id, 'tree');
      b.add(
        L('parent[b] = a;'),
        `Set parent[${labelOf(graph, c)}] = ${labelOf(graph, a)} and size[${labelOf(graph, a)}] = ${size[a]}. Edge ${uLabel} – ${vLabel} merges two sets.`,
        aux('path compression + union by size keep operations almost constant time.'),
      );
      unions += 1;
    }
    processed += 1;
  }

  findInfos = [];
  trailNodes = [];
  activeId = undefined;
  resetNodesToBase();
  b.add(
    L('for (auto [u, v] : edges) dsu.unite(u, v);'),
    graph.edges.length === 0
      ? `No edges to process. The DSU still has ${componentCount()} singleton component${componentCount() === 1 ? '' : 's'}.`
      : `All ${graph.edges.length} edges processed: ${unions} union${unions === 1 ? '' : 's'}, ${skipped} skipped. The DSU has ${componentCount()} component${componentCount() === 1 ? '' : 's'}.`,
    aux('Roots are shown as rX in the badges; →X means the node belongs to the set rooted at X.'),
  );
  return b.frames;
};
