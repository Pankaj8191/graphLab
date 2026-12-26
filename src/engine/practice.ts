import type { AlgorithmId } from './types';

export type PracticeDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface PracticeProblem {
  /** Stable key used for saved progress. */
  id: string;
  number: number;
  title: string;
  difficulty: PracticeDifficulty;
  url: string;
  hint: string;
}

/** Curated free LeetCode problems for each algorithm. */
export const PRACTICE_PROBLEMS: Record<AlgorithmId, PracticeProblem[]> = {
  bfs: [
    {
      id: 'binary-tree-level-order-traversal',
      number: 102,
      title: 'Binary Tree Level Order Traversal',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/binary-tree-level-order-traversal/',
      hint: 'Standard queue-based level-by-level traversal.',
    },
    {
      id: 'rotting-oranges',
      number: 994,
      title: 'Rotting Oranges',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/rotting-oranges/',
      hint: 'Multi-source BFS on a grid to find minimum elapsed time.',
    },
    {
      id: 'shortest-path-in-binary-matrix',
      number: 1091,
      title: 'Shortest Path in Binary Matrix',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/shortest-path-in-binary-matrix/',
      hint: 'Shortest path in an unweighted 8-directional grid.',
    },
    {
      id: 'word-ladder',
      number: 127,
      title: 'Word Ladder',
      difficulty: 'Hard',
      url: 'https://leetcode.com/problems/word-ladder/',
      hint: 'Shortest transformation sequence modeled as an unweighted graph.',
    },
  ],
  dfs: [
    {
      id: 'number-of-islands',
      number: 200,
      title: 'Number of Islands',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/number-of-islands/',
      hint: 'Count connected components using flood-fill DFS.',
    },
    {
      id: 'clone-graph',
      number: 133,
      title: 'Clone Graph',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/clone-graph/',
      hint: 'Traverse and deep-copy all nodes and edges using a visited map.',
    },
    {
      id: 'pacific-atlantic-water-flow',
      number: 417,
      title: 'Pacific Atlantic Water Flow',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/pacific-atlantic-water-flow/',
      hint: 'Reverse DFS from both ocean borders to find reachable cells.',
    },
    {
      id: 'all-paths-from-source-to-target',
      number: 797,
      title: 'All Paths From Source to Target',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/all-paths-from-source-to-target/',
      hint: 'Backtracking DFS on a DAG to enumerate every path.',
    },
  ],
  'zero-one-bfs': [
    {
      id: 'minimum-cost-to-make-at-least-one-valid-path-in-a-grid',
      number: 1368,
      title: 'Minimum Cost to Make at Least One Valid Path in a Grid',
      difficulty: 'Hard',
      url: 'https://leetcode.com/problems/minimum-cost-to-make-at-least-one-valid-path-in-a-grid/',
      hint: 'Free move = weight 0 (push front), sign change = weight 1 (push back).',
    },
    {
      id: 'minimum-obstacle-removal-to-reach-corner',
      number: 2290,
      title: 'Minimum Obstacle Removal to Reach Corner',
      difficulty: 'Hard',
      url: 'https://leetcode.com/problems/minimum-obstacle-removal-to-reach-corner/',
      hint: 'Empty cell = weight 0, obstacle = weight 1 using a deque.',
    },
    {
      id: 'minimum-sideway-jumps',
      number: 1824,
      title: 'Minimum Sideway Jumps',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/minimum-sideway-jumps/',
      hint: 'Same lane = weight 0, lane switch = weight 1 (also solvable via DP).',
    },
  ],
  dijkstra: [
    {
      id: 'network-delay-time',
      number: 743,
      title: 'Network Delay Time',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/network-delay-time/',
      hint: 'Classic single-source shortest path with non-negative weights.',
    },
    {
      id: 'path-with-minimum-effort',
      number: 1631,
      title: 'Path With Minimum Effort',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/path-with-minimum-effort/',
      hint: 'Modified Dijkstra minimizing the maximum edge difference along a path.',
    },
    {
      id: 'path-with-maximum-probability',
      number: 1514,
      title: 'Path with Maximum Probability',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/path-with-maximum-probability/',
      hint: 'Max-heap variant multiplying edge probabilities.',
    },
    {
      id: 'number-of-ways-to-arrive-at-destination',
      number: 1976,
      title: 'Number of Ways to Arrive at Destination',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/number-of-ways-to-arrive-at-destination/',
      hint: 'Track shortest-path counts alongside distances.',
    },
  ],
  'bellman-ford': [
    {
      id: 'cheapest-flights-within-k-stops',
      number: 787,
      title: 'Cheapest Flights Within K Stops',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/cheapest-flights-within-k-stops/',
      hint: 'Run exactly K+1 relaxation rounds to enforce the stop limit.',
    },
    {
      id: 'network-delay-time',
      number: 743,
      title: 'Network Delay Time',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/network-delay-time/',
      hint: 'Good baseline to practice relaxing all edges V-1 times.',
    },
  ],
  'floyd-warshall': [
    {
      id: 'find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance',
      number: 1334,
      title: 'Find the City With the Smallest Number of Neighbors at a Threshold Distance',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance/',
      hint: 'Direct all-pairs shortest path lookup.',
    },
    {
      id: 'course-schedule-iv',
      number: 1462,
      title: 'Course Schedule IV',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/course-schedule-iv/',
      hint: 'Transitive closure (boolean reachability) via triple loop.',
    },
    {
      id: 'minimum-cost-to-convert-string-i',
      number: 2976,
      title: 'Minimum Cost to Convert String I',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/minimum-cost-to-convert-string-i/',
      hint: 'All-pairs shortest path on a tiny 26-node character graph.',
    },
  ],
  kruskal: [
    {
      id: 'min-cost-to-connect-all-points',
      number: 1584,
      title: 'Min Cost to Connect All Points',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/min-cost-to-connect-all-points/',
      hint: 'Sort Manhattan-distance edges and unite with DSU.',
    },
    {
      id: 'find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree',
      number: 1489,
      title: 'Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree',
      difficulty: 'Hard',
      url: 'https://leetcode.com/problems/find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree/',
      hint: "Run Kruskal's while forcing/excluding individual edges.",
    },
  ],
  prim: [
    {
      id: 'min-cost-to-connect-all-points',
      number: 1584,
      title: 'Min Cost to Connect All Points',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/min-cost-to-connect-all-points/',
      hint: 'Grow the MST greedily from node 0 using a min-heap.',
    },
    {
      id: 'path-with-maximum-probability',
      number: 1514,
      title: 'Path with Maximum Probability',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/path-with-maximum-probability/',
      hint: 'Great practice for heap-based greedy expansion.',
    },
  ],
  'topological-sort': [
    {
      id: 'course-schedule',
      number: 207,
      title: 'Course Schedule',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/course-schedule/',
      hint: 'Cycle detection in a directed graph via in-degree count.',
    },
    {
      id: 'course-schedule-ii',
      number: 210,
      title: 'Course Schedule II',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/course-schedule-ii/',
      hint: 'Return one valid topological ordering of tasks.',
    },
    {
      id: 'find-eventual-safe-states',
      number: 802,
      title: 'Find Eventual Safe States',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/find-eventual-safe-states/',
      hint: "Reverse edges and peel off terminal nodes with Kahn's.",
    },
    {
      id: 'largest-color-value-in-a-directed-graph',
      number: 1857,
      title: 'Largest Color Value in a Directed Graph',
      difficulty: 'Hard',
      url: 'https://leetcode.com/problems/largest-color-value-in-a-directed-graph/',
      hint: 'Combine topological ordering with DP across nodes.',
    },
  ],
  dsu: [
    {
      id: 'number-of-provinces',
      number: 547,
      title: 'Number of Provinces',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/number-of-provinces/',
      hint: 'Count remaining disjoint components after all unions.',
    },
    {
      id: 'redundant-connection',
      number: 684,
      title: 'Redundant Connection',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/redundant-connection/',
      hint: 'First edge whose endpoints already share a root creates a cycle.',
    },
    {
      id: 'accounts-merge',
      number: 721,
      title: 'Accounts Merge',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/accounts-merge/',
      hint: 'Group connected emails into unified components.',
    },
    {
      id: 'satisfiability-of-equality-equations',
      number: 990,
      title: 'Satisfiability of Equality Equations',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/satisfiability-of-equality-equations/',
      hint: 'Union all "==" pairs first, then check "!=" pairs for conflicts.',
    },
  ],
};

export const PRACTICE_PROBLEM_IDS: ReadonlySet<string> = new Set(
  Object.values(PRACTICE_PROBLEMS).flatMap((problems) => problems.map((problem) => problem.id)),
);

export function getPracticeProblems(algorithmId: AlgorithmId): PracticeProblem[] {
  return PRACTICE_PROBLEMS[algorithmId];
}
