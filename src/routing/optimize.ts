/**
 * Open-path ordering for a day's stops: fixed start (accommodation), optional
 * fixed end (same or next accommodation), all other stops free to reorder.
 * Uses nearest-neighbor for an initial tour, then 2-opt local search to remove
 * crossings/backtracking. Durations matrix is indexed the same way as `points`
 * passed to the matrix-fetching functions (index 0 = start, last = end when fixed).
 */

export interface OptimizeInput {
  /** durations[i][j] = travel time (seconds) from point i to point j */
  durations: number[][];
  /** index of the fixed start point within durations */
  startIndex: number;
  /** index of the fixed end point within durations, or null if end is free */
  endIndex: number | null;
  /** indices of points that must be visited, in between start and end */
  visitIndices: number[];
}

export interface OptimizeResult {
  /** full order of indices, e.g. [start, ...visit order..., end?] */
  order: number[];
  totalSeconds: number;
}

function tourLength(order: number[], durations: number[][]): number {
  let total = 0;
  for (let i = 0; i < order.length - 1; i++) {
    total += durations[order[i]][order[i + 1]];
  }
  return total;
}

function nearestNeighborOrder(input: OptimizeInput): number[] {
  const { durations, startIndex, endIndex, visitIndices } = input;
  const remaining = new Set(visitIndices);
  const order: number[] = [startIndex];
  let current = startIndex;

  while (remaining.size > 0) {
    let best: number | null = null;
    let bestDist = Infinity;
    for (const candidate of remaining) {
      const d = durations[current][candidate];
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    if (best === null) break;
    order.push(best);
    remaining.delete(best);
    current = best;
  }

  if (endIndex !== null) {
    order.push(endIndex);
  }
  return order;
}

/**
 * 2-opt over the "free" segment of the order only — the fixed start (index 0
 * of `order`) and fixed end (last index, if present) are never moved.
 */
function twoOptImprove(
  order: number[],
  durations: number[][],
  hasFixedEnd: boolean
): number[] {
  const lastFreeIdx = hasFixedEnd ? order.length - 2 : order.length - 1;
  let improved = true;
  const result = [...order];

  while (improved) {
    improved = false;
    for (let i = 1; i < lastFreeIdx; i++) {
      for (let k = i + 1; k <= lastFreeIdx; k++) {
        const a = result[i - 1];
        const b = result[i];
        const c = result[k];
        const d = result[k + 1] ?? null;

        const currentCost =
          durations[a][b] + (d !== null ? durations[c][d] : 0);
        const newCost = durations[a][c] + (d !== null ? durations[b][d] : 0);

        if (newCost < currentCost - 1e-6) {
          const segment = result.slice(i, k + 1).reverse();
          result.splice(i, segment.length, ...segment);
          improved = true;
        }
      }
    }
  }

  return result;
}

export function optimizeDayRoute(input: OptimizeInput): OptimizeResult {
  if (input.visitIndices.length === 0) {
    const order =
      input.endIndex !== null
        ? [input.startIndex, input.endIndex]
        : [input.startIndex];
    return { order, totalSeconds: tourLength(order, input.durations) };
  }

  const initial = nearestNeighborOrder(input);
  const improved = twoOptImprove(initial, input.durations, input.endIndex !== null);
  return { order: improved, totalSeconds: tourLength(improved, input.durations) };
}
