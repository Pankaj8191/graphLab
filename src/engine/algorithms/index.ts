import type {
  AlgorithmCategory,
  AlgorithmFn,
  AlgorithmId,
  GraphIR,
  TraceFrame,
} from '../types';
import { labelOf } from '../types';
import { bfs, bfsCode } from './bfs';
import { dfs, dfsCode } from './dfs';
import { zeroOneBfs, zeroOneBfsCode } from './zeroOneBfs';
import { topologicalSort, topologicalSortCode } from './topologicalSort';
import { dsu, dsuCode } from './dsu';
import { kruskal, kruskalCode } from './kruskal';
import { prim, primCode } from './prim';
import { dijkstra, dijkstraCode } from './dijkstra';
import { bellmanFord, bellmanFordCode } from './bellmanFord';
import { floydWarshall, floydWarshallCode } from './floydWarshall';

export interface AlgorithmMeta {
  id: AlgorithmId;
  name: string;
  category: AlgorithmCategory;
  usesEnd: boolean;
  blurb: string;
  time: string;
  space: string;
  invariant: string;
  caution: string;
  code: string;
}

export interface AlgorithmEntry {
  meta: AlgorithmMeta;
  run: AlgorithmFn;
}

export interface ValidationIssue {
  message: string;
  presetId?: string;
  actionLabel?: string;
}

export const CATEGORY_ORDER: AlgorithmCategory[] = [
  'Traversal',
  'Shortest Paths',
  'Minimum Spanning Tree',
  'Ordering & Sets',
];

export const CATEGORY_BLURBS: Record<AlgorithmCategory, string> = {
  Traversal: 'Visit every node in a structured order.',
  'Shortest Paths': 'Find cheapest routes between nodes.',
  'Minimum Spanning Tree': 'Connect all nodes with minimum total weight.',
  'Ordering & Sets': 'Order dependencies or maintain components.',
};

export const ALGORITHMS: AlgorithmEntry[] = [
  {
    run: bfs,
    meta: {
      id: 'bfs',
      name: 'Breadth-First Search',
      category: 'Traversal',
      usesEnd: true,
      code: bfsCode,
      blurb:
        'Explore the graph layer by layer. A FIFO queue guarantees that nodes leave in nondecreasing distance from the start, so the first time a node is discovered is along a path with the fewest edges.',
      time: 'O(V + E)',
      space: 'O(V)',
      invariant:
        'When a node leaves the queue, its dist is the fewest-edge distance from its BFS root. All nodes at distance d leave the queue before any node at distance d + 1, and parent[] always points one layer closer to the root.',
      caution:
        'Works on directed and undirected graphs. Edge weights are ignored. If a component is not reached from the start, BFS starts a fresh tree at the next unvisited node.',
    },
  },
  {
    run: dfs,
    meta: {
      id: 'dfs',
      name: 'Depth-First Search',
      category: 'Traversal',
      usesEnd: false,
      code: dfsCode,
      blurb:
        'Go as deep as possible before backtracking. The recursion stack shows the current path from the root; each node receives an entry time tin and an exit time tout.',
      time: 'O(V + E)',
      space: 'O(V)',
      invariant:
        'While a node is active it stays on the recursion stack. tin[v] is recorded on entry and tout[v] on exit, so every descendant of v has its whole interval [tin, tout] nested inside the interval of v.',
      caution:
        'Tree edges form the DFS forest. Edges to the parent or to an already visited node are skipped and never followed again.',
    },
  },
  {
    run: zeroOneBfs,
    meta: {
      id: 'zero-one-bfs',
      name: '0-1 BFS',
      category: 'Traversal',
      usesEnd: true,
      code: zeroOneBfsCode,
      blurb:
        'Shortest paths when every edge weighs 0 or 1. A deque replaces the heap: a 0-edge improvement pushes to the front, a 1-edge improvement pushes to the back.',
      time: 'O(V + E)',
      space: 'O(V)',
      invariant:
        'The deque holds unsettled nodes in nondecreasing distance order, with at most two consecutive distance values. The front is therefore always the closest unsettled node, so settling it is final.',
      caution:
        'Every edge weight must be 0 or 1; other weights show a validation message. Stale duplicate copies in the deque are skipped when they reach the front.',
    },
  },
  {
    run: dijkstra,
    meta: {
      id: 'dijkstra',
      name: "Dijkstra's Shortest Path",
      category: 'Shortest Paths',
      usesEnd: true,
      code: dijkstraCode,
      blurb:
        'Grow a cloud of settled nodes around the source. A min-heap always hands over the unsettled node with the smallest tentative distance, then its outgoing edges are relaxed.',
      time: 'O((V + E) log V)',
      space: 'O(V + E)',
      invariant:
        'When a node is popped from the min-heap, its dist is final. This needs non-negative edge weights: any later route would have to add a non-negative edge to an already larger distance. dist[] for every frontier node is the best route found so far.',
      caution:
        'Negative edge weights are rejected with a validation message; use Bellman-Ford instead. Unreachable nodes keep dist = ∞.',
    },
  },
  {
    run: bellmanFord,
    meta: {
      id: 'bellman-ford',
      name: 'Bellman-Ford',
      category: 'Shortest Paths',
      usesEnd: false,
      code: bellmanFordCode,
      blurb:
        'Relax every arc in a sequence of passes. After i passes, all shortest paths that use at most i edges are known. One more check reveals a reachable negative cycle.',
      time: 'O(V · E)',
      space: 'O(V + E)',
      invariant:
        'After pass i, dist[v] is at most the cost of the cheapest walk from the source to v that uses at most i edges. If any arc can still be relaxed after V − 1 passes, a negative cycle is reachable from the source.',
      caution:
        'For an undirected graph, each edge is treated as two opposite arcs. A negative edge in an undirected graph therefore creates a negative cycle immediately. Red arcs after the final check are evidence of a reachable negative cycle.',
    },
  },
  {
    run: floydWarshall,
    meta: {
      id: 'floyd-warshall',
      name: 'Floyd-Warshall',
      category: 'Shortest Paths',
      usesEnd: true,
      code: floydWarshallCode,
      blurb:
        'All-pairs shortest paths by dynamic programming. Allow intermediate nodes one by one: when k is allowed, every pair (i, j) checks whether the route i → k → j beats its current distance.',
      time: 'O(V³)',
      space: 'O(V²)',
      invariant:
        'Before node k is allowed, d[i][j] is the shortest distance from i to j that uses only intermediate nodes from 0 to k − 1. Allowing k gives the recurrence d[i][j] = min(d[i][j], d[i][k] + d[k][j]).',
      caution:
        'Works with negative edge weights and disconnected graphs. After all passes, any negative value on the diagonal d[v][v] means a negative cycle exists.',
    },
  },
  {
    run: kruskal,
    meta: {
      id: 'kruskal',
      name: "Kruskal's MST",
      category: 'Minimum Spanning Tree',
      usesEnd: false,
      code: kruskalCode,
      blurb:
        'Sort edges by weight and greedily take the lightest edge that does not create a cycle. A disjoint-set structure answers the cycle question almost instantly.',
      time: 'O(E log E)',
      space: 'O(V + E)',
      invariant:
        'At every moment the chosen edges form a forest that can be extended to a minimum spanning tree. The lightest edge joining two different components is always safe to take by the cut property; an edge inside one component is skipped.',
      caution:
        'Needs an undirected graph; negative weights are allowed. A disconnected graph produces a minimum spanning forest, one tree per component.',
    },
  },
  {
    run: prim,
    meta: {
      id: 'prim',
      name: "Prim's MST",
      category: 'Minimum Spanning Tree',
      usesEnd: false,
      code: primCode,
      blurb:
        'Grow one tree at a time. key[v] is the cheapest edge that connects v to the tree built so far; a min-heap gives the cheapest node outside the tree, which is then added.',
      time: 'O((V + E) log V)',
      space: 'O(V + E)',
      invariant:
        'The used nodes always form a tree (or a forest when the graph is disconnected), and key[v] is the weight of the lightest edge crossing from that tree to v. The node with the smallest key is safe to add by the cut property.',
      caution:
        'Needs an undirected graph; negative weights are allowed. After one component is finished, a new tree root is started for every remaining component.',
    },
  },
  {
    run: topologicalSort,
    meta: {
      id: 'topological-sort',
      name: "Topological Sort (Kahn's)",
      category: 'Ordering & Sets',
      usesEnd: false,
      code: topologicalSortCode,
      blurb:
        "Kahn's algorithm repeatedly removes a node with no remaining prerequisites. It is the standard way to order tasks, courses, or build steps that form a DAG.",
      time: 'O(V + E)',
      space: 'O(V)',
      invariant:
        'The queue contains exactly the unprocessed nodes whose remaining in-degree is 0. Appending such a node never violates an edge. If some nodes never reach in-degree 0, they contain a cycle and no topological order exists.',
      caution:
        'Needs a directed graph. If a cycle exists, the trace finishes with a clear cycle message and highlights the cyclic part in red.',
    },
  },
  {
    run: dsu,
    meta: {
      id: 'dsu',
      name: 'Disjoint Set Union',
      category: 'Ordering & Sets',
      usesEnd: false,
      code: dsuCode,
      blurb:
        'Maintain a collection of disjoint sets under merges. Each set is a tree of parent pointers; find walks to the root, path compression flattens the walk, and union by size keeps trees shallow.',
      time: 'O((V + E) · α(V))',
      space: 'O(V)',
      invariant:
        'parent[] is a forest: every root is its own parent, and the root reached from a node identifies its set. Path compression points nodes straight to the root. Union by size attaches the smaller set under the larger root.',
      caution:
        "This visual run calls unite(u, v) for the graph's edges in input order. Direction is ignored. An edge whose endpoints already share a root is skipped and marked as a cycle edge.",
    },
  },
];

export const ALGORITHM_IDS: AlgorithmId[] = ALGORITHMS.map((entry) => entry.meta.id);

export function isAlgorithmId(value: unknown): value is AlgorithmId {
  return typeof value === 'string' && (ALGORITHM_IDS as string[]).includes(value);
}

export function getAlgorithm(id: AlgorithmId): AlgorithmEntry {
  return ALGORITHMS.find((entry) => entry.meta.id === id) ?? ALGORITHMS[0];
}

export function runAlgorithm(
  id: AlgorithmId,
  graph: GraphIR,
  startNode: string,
  endNode?: string,
): TraceFrame[] {
  return getAlgorithm(id).run(graph, startNode, endNode);
}

/**
 * Structural rules checked before a trace starts. Topological cycles are not
 * listed here: Kahn's algorithm detects them inside the trace.
 */
export function validateAlgorithm(id: AlgorithmId, graph: GraphIR): ValidationIssue | null {
  if (graph.nodes.length === 0) {
    return {
      message: 'The graph has no nodes. Add a node on the canvas or load a preset to run an algorithm.',
      presetId: 'weighted',
      actionLabel: 'Load weighted preset',
    };
  }

  if (id === 'zero-one-bfs') {
    const bad = graph.edges.find((edge) => edge.weight !== 0 && edge.weight !== 1);
    if (bad) {
      return {
        message: `0-1 BFS needs every edge weight to be 0 or 1. Edge ${labelOf(graph, bad.from)} – ${labelOf(graph, bad.to)} has weight ${bad.weight}.`,
        presetId: 'zero-one',
        actionLabel: 'Load 0-1 graph preset',
      };
    }
  }

  if (id === 'dijkstra') {
    const negative = graph.edges.find((edge) => edge.weight < 0);
    if (negative) {
      return {
        message: `Dijkstra's algorithm needs non-negative edge weights. Edge ${labelOf(graph, negative.from)} → ${labelOf(graph, negative.to)} has weight ${negative.weight}. Choose Bellman-Ford for negative weights.`,
      };
    }
  }

  if (id === 'kruskal' || id === 'prim') {
    if (graph.directed) {
      return {
        message: `${getAlgorithm(id).meta.name} needs an undirected graph, but the current graph is directed. Turn off Directed, or load the weighted preset.`,
        presetId: 'weighted',
        actionLabel: 'Load undirected preset',
      };
    }
  }

  if (id === 'topological-sort' && !graph.directed) {
    return {
      message:
        "Topological sort (Kahn's algorithm) needs a directed graph, but the current graph is undirected. Turn on Directed, or load the DAG preset.",
      presetId: 'dag',
      actionLabel: 'Load DAG preset',
    };
  }

  return null;
}
