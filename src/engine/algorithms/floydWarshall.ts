import type { AlgorithmFn, AuxState, AuxStat, Tone } from '../types';
import { displayDist, INF } from '../types';
import { codeLines, TraceBuilder } from '../trace';

export const floydWarshallCode = `void floydWarshall(int n, const vector<Edge>& edges, bool directed) {
    const long long INF = (1LL << 60);
    vector<vector<long long>> d(n, vector<long long>(n, INF));
    for (int i = 0; i < n; ++i) d[i][i] = 0;      // empty path
    for (const Edge& e : edges) {
        d[e.u][e.v] = min(d[e.u][e.v], (long long)e.w);
        if (!directed) d[e.v][e.u] = min(d[e.v][e.u], (long long)e.w);
    }
    for (int k = 0; k < n; ++k) {                 // allowed intermediate: 0..k
        for (int i = 0; i < n; ++i) {             // start vertex
            for (int j = 0; j < n; ++j) {         // end vertex
                if (d[i][k] == INF || d[k][j] == INF) continue; // route via k unavailable
                if (d[i][k] + d[k][j] < d[i][j])    // route through k shorter?
                    d[i][j] = d[i][k] + d[k][j];    // update distance
            }
        }
    }
    for (int i = 0; i < n; ++i)                   // negative cycle check
        if (d[i][i] < 0) return;                  // negative cycle exists
    // All pairs processed: d[i][j] is now the shortest distance from i to j.
}`;

const L = codeLines(floydWarshallCode);

export const floydWarshall: AlgorithmFn = (graph, startNode, endNode) => {
  if (graph.nodes.length === 0) return [];
  const n = graph.nodes.length;
  const b = new TraceBuilder(graph);
  const labels = graph.nodes.map((node) => node.label);
  const indexOf: Record<string, number> = {};
  graph.nodes.forEach((node, index) => {
    indexOf[node.id] = index;
  });
  const startIdx = indexOf[startNode] ?? 0;
  const targetIdx = endNode && endNode in indexOf ? indexOf[endNode] : undefined;

  const matrix: number[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => INF));
  for (let i = 0; i < n; i += 1) matrix[i][i] = 0;
  for (const edge of graph.edges) {
    const u = indexOf[edge.from];
    const v = indexOf[edge.to];
    if (edge.weight < matrix[u][v]) matrix[u][v] = edge.weight;
    if (!graph.directed && edge.weight < matrix[v][u]) matrix[v][u] = edge.weight;
  }

  let updates = 0;
  let auxK: number | null | undefined = undefined; // undefined = init, null = finished
  let cycleStatus: 'unknown' | 'found' | 'none' = 'unknown';

  const stats = (): AuxStat[] => {
    const result: AuxStat[] = [
      {
        label: 'k',
        value: auxK === undefined ? '–' : auxK === null ? 'done' : String(auxK),
        tone: 'info',
      },
      { label: 'Updates', value: String(updates), tone: 'good' },
      {
        label: 'Negative cycle',
        value: cycleStatus === 'found' ? 'yes' : cycleStatus === 'none' ? 'no' : 'not checked yet',
        tone: cycleStatus === 'found' ? 'bad' : cycleStatus === 'none' ? 'good' : 'neutral',
      },
    ];
    if (targetIdx !== undefined) {
      const value = matrix[startIdx][targetIdx];
      result.push({
        label: `${labels[startIdx]} → ${labels[targetIdx]}`,
        value: displayDist(value),
        tone: value >= INF / 2 ? 'neutral' : 'active',
      });
    }
    return result;
  };

  const aux = (
    cells: Array<[number, number]>,
    cellTones: Record<string, Tone>,
    rows: number[] | undefined,
    cols: number[] | undefined,
    note: string,
  ): AuxState => ({
    matrices: [
      {
        title: 'd[i][j] — shortest distance from i to j',
        rowLabels: labels,
        colLabels: labels,
        values: matrix.map((row) => row.map((value) => displayDist(value))),
        highlightRows: rows,
        highlightCols: cols,
        highlightCells: cells,
        cellTones,
        note,
      },
    ],
    stats: stats(),
  });

  const setNodesForTriple = (k: number, i: number, j: number): void => {
    b.setAllNodes('unvisited');
    b.setNode(graph.nodes[k].id, 'active');
    if (i !== k) b.setNode(graph.nodes[i].id, 'frontier');
    if (j !== k && j !== i) b.setNode(graph.nodes[j].id, 'frontier');
  };

  // Initial matrix frame.
  const initCells: Array<[number, number]> = [];
  const initTones: Record<string, Tone> = {};
  for (let i = 0; i < n; i += 1) {
    initCells.push([i, i]);
    initTones[`${i},${i}`] = 'good';
  }
  b.setAllNodes('unvisited');
  b.add(
    L('for (int i = 0; i < n; ++i) d[i][i] = 0;'),
    `Build the ${n} × ${n} distance matrix: d[i][i] = 0, and every edge gives a direct route with its weight (the minimum wins if parallel edges exist).`,
    aux(initCells, initTones, undefined, undefined, 'Rows are start nodes i; columns are end nodes j. ∞ means no route is known yet.'),
  );

  for (let k = 0; k < n; k += 1) {
    auxK = k;
    const kLabel = labels[k];
    const allowed = labels.slice(0, k + 1).join(', ');
    b.setAllNodes('unvisited');
    b.setNode(graph.nodes[k].id, 'active');
    b.add(
      L('for (int k = 0; k < n; ++k)'),
      `Allow node ${kLabel} as an intermediate stop. Routes may now pass through intermediate nodes from {${allowed}}.`,
      aux(
        [[k, k]],
        { [`${k},${k}`]: 'active' },
        [k],
        [k],
        `Row ${kLabel} and column ${kLabel} hold d[i][${kLabel}] and d[${kLabel}][j]: the two legs of every detour through ${kLabel}.`,
      ),
    );

    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        setNodesForTriple(k, i, j);
        const iLabel = labels[i];
        const jLabel = labels[j];
        const dik = matrix[i][k];
        const dkj = matrix[k][j];
        const dij = matrix[i][j];
        const cells: Array<[number, number]> = [
          [i, k],
          [k, j],
          [i, j],
        ];
        const tones: Record<string, Tone> = {};
        tones[`${i},${k}`] = 'info';
        tones[`${k},${j}`] = 'warn';

        if (dik >= INF / 2 || dkj >= INF / 2) {
          tones[`${i},${j}`] = 'active';
          b.add(
            L('if (d[i][k] == INF || d[k][j] == INF) continue;'),
            `k = ${kLabel}: the detour ${iLabel} → ${kLabel} → ${jLabel} is unavailable because d[${iLabel}][${kLabel}] or d[${kLabel}][${jLabel}] is ∞.`,
            aux(cells, tones, undefined, undefined, 'At least one leg through the intermediate node is missing.'),
          );
          continue;
        }

        const through = dik + dkj;
        if (through < dij) {
          matrix[i][j] = through;
          updates += 1;
          tones[`${i},${j}`] = 'good';
          b.add(
            L('d[i][j] = d[i][k] + d[k][j];'),
            `k = ${kLabel}: d[${iLabel}][${kLabel}] + d[${kLabel}][${jLabel}] = ${dik} + ${dkj} = ${through} < d[${iLabel}][${jLabel}] = ${displayDist(dij)}. Update d[${iLabel}][${jLabel}] to ${through}.`,
            aux(cells, tones, undefined, undefined, 'Blue = d[i][k], amber = d[k][j], green = improved d[i][j].'),
          );
        } else {
          tones[`${i},${j}`] = 'active';
          b.add(
            L('// route through k shorter?'),
            `k = ${kLabel}: d[${iLabel}][${kLabel}] + d[${kLabel}][${jLabel}] = ${dik} + ${dkj} = ${through} is not smaller than d[${iLabel}][${jLabel}] = ${displayDist(dij)}. Keep d[${iLabel}][${jLabel}].`,
            aux(cells, tones, undefined, undefined, 'Blue = d[i][k], amber = d[k][j], outlined = d[i][j] that stays unchanged.'),
          );
        }
      }
    }
  }

  auxK = null;
  const bad: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (matrix[i][i] < 0) bad.push(i);
  }
  const diagCells: Array<[number, number]> = [];
  const diagTones: Record<string, Tone> = {};
  for (let i = 0; i < n; i += 1) {
    diagCells.push([i, i]);
    diagTones[`${i},${i}`] = matrix[i][i] < 0 ? 'bad' : 'good';
  }

  if (bad.length > 0) {
    cycleStatus = 'found';
    b.setAllNodes('visited');
    for (const i of bad) b.setNode(graph.nodes[i].id, 'negative');
    const evidence = bad.map((i) => `d[${labels[i]}][${labels[i]}] = ${matrix[i][i]}`).join(', ');
    b.add(
      L('if (d[i][i] < 0) return;'),
      `Negative cycle detected: ${evidence}. A route from that node back to itself costs less than 0, so some shortest paths are undefined (they can decrease forever).`,
      aux(
        diagCells,
        diagTones,
        undefined,
        undefined,
        `Negative diagonal entries: ${evidence}. Red diagonal cells mark affected nodes.`,
      ),
    );
    return b.frames;
  }

  cycleStatus = 'none';
  b.setAllNodes('visited');
  let targetMessage = '';
  if (targetIdx !== undefined) {
    const value = matrix[startIdx][targetIdx];
    targetMessage =
      value >= INF / 2
        ? ` Node ${labels[targetIdx]} is not reachable from ${labels[startIdx]}.`
        : ` Shortest distance ${labels[startIdx]} → ${labels[targetIdx]} = ${value}.`;
  }
  b.add(
    L('// All pairs processed'),
    `Floyd–Warshall complete. d[i][j] is the shortest distance from i to j for every pair, and all diagonal entries are non-negative, so there is no negative cycle.${targetMessage}`,
    aux(
      diagCells,
      diagTones,
      undefined,
      undefined,
      'Green diagonal cells confirm d[i][i] ≥ 0: no negative cycle exists.',
    ),
  );
  return b.frames;
};
