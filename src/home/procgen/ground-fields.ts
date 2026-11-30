/**
 * Fields derived from a height grid, used only to colour the ground (never to move it):
 * where rain water gathers, and where the ground is hollow or humped. Pure; safe in a Worker.
 */
export interface GroundFields {
  width: number; height: number;
  /** Metres. */
  elevation: Float32Array;
  /** 0 dry … 1 where run-off collects (gullies, hollows, banks). */
  flow: Float32Array;
  /** 0 hollow … 0.5 level … 1 hump. */
  convexity: Float32Array;
}

export function groundFields(heightAt: (x: number, z: number) => number, min: [number, number], max: [number, number], cell = 1): GroundFields {
  const width = Math.round((max[0] - min[0]) / cell) + 1, height = Math.round((max[1] - min[1]) / cell) + 1, n = width * height;
  const elevation = new Float32Array(n);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) elevation[j * width + i] = heightAt(min[0] + i * cell, min[1] + j * cell);

  // Run-off: every cell starts with one unit of rain and hands its total to its lowest neighbour, highest cells first.
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => elevation[b] - elevation[a] || a - b);
  const acc = new Float32Array(n).fill(1);
  for (let k = 0; k < n; k++) {
    const c = order[k], i = c % width, j = (c / width) | 0;
    let low = -1, drop = 1e-4;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const x = i + di, y = j + dj;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const d = (elevation[c] - elevation[y * width + x]) / Math.hypot(di, dj);
      if (d > drop) { drop = d; low = y * width + x; }
    }
    if (low >= 0) acc[low] += acc[c];
  }
  const raw = new Float32Array(n), flow = new Float32Array(n), convexity = new Float32Array(n);
  for (let i = 0; i < n; i++) raw[i] = Math.min(1, Math.log2(acc[i]) / 6);
  const at = (f: Float32Array, i: number, j: number) => f[Math.min(height - 1, Math.max(0, j)) * width + Math.min(width - 1, Math.max(0, i))];
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    // Soften the one-cell-wide run-off lines into damp bands.
    let s = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += at(raw, i + di, j + dj) * (di || dj ? 1 : 4);
    flow[j * width + i] = s / 12;
    let ring = 0;
    for (const [di, dj] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) ring += at(elevation, i + di, j + dj);
    convexity[j * width + i] = Math.min(1, Math.max(0, 0.5 + (elevation[j * width + i] - ring / 8) * 1.6 / cell));
  }
  return {width, height, elevation, flow, convexity};
}
