// Pure maths around the models: no DOM, no ONNX, so it is unit-testable.
import type { Certainty, Match } from '../types.ts';

export interface Labels {
  dim: number;
  scale: number;
  ids: string[];
  gateCar: number;
  gateOther: string[];
}
/** Fractions of image width/height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Reading {
  matches: Match[];
  isCar: boolean;
  /** What it looks like instead, when it is not a car. */
  looksLike?: string;
}

const LOGIT_SCALE = 100; // CLIP's trained temperature

export function classify(embed: Float32Array, matrix: Int8Array, labels: Labels, top = 6): Reading {
  const { dim, scale, ids, gateCar, gateOther } = labels;
  const sim = (row: number) => {
    let s = 0;
    for (let i = 0; i < dim; i++) s += embed[i]! * matrix[row * dim + i]!;
    return s * scale;
  };
  const scores = ids.map((_, i) => sim(i));
  const best = Math.max(...scores);
  const exp = scores.map((s) => Math.exp(LOGIT_SCALE * (s - best)));
  const total = exp.reduce((a, b) => a + b, 0);
  const matches = exp
    .map((e, i) => ({ id: ids[i]!, p: e / total }))
    .sort((a, b) => b.p - a.p)
    .slice(0, top);
  const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => sim(from + i));
  const car = Math.max(...range(ids.length, gateCar));
  const others = range(ids.length + gateCar, gateOther.length);
  const other = Math.max(...others);
  return car > other ? { matches, isCar: true } : { matches, isCar: false, looksLike: gateOther[others.indexOf(other)] };
}

/** Thresholds come from the measured reliability table in assets/models/MODEL_CARD.md. */
export const certainty = (p: number): Certainty => (p >= 0.8 ? 'strong' : p >= 0.6 ? 'likely' : 'unsure');

/** Letterbox used for the plate detector: fit inside a square, centred, grey padding. */
export function letterbox(w: number, h: number, size: number) {
  const r = Math.min(size / w, size / h);
  return { r, dx: (size - w * r) / 2, dy: (size - h * r) / 2 };
}

/** Plate model rows: [batch, x1, y1, x2, y2, class, score] in letterboxed pixels, NMS already applied. */
export function decodePlates(out: Float32Array, w: number, h: number, size: number, min = 0.2): Box[] {
  const { r, dx, dy } = letterbox(w, h, size);
  const boxes: Box[] = [];
  for (let i = 0; i + 7 <= out.length; i += 7) {
    if (out[i + 6]! < min) continue;
    const x1 = (out[i + 1]! - dx) / r / w, y1 = (out[i + 2]! - dy) / r / h;
    const x2 = (out[i + 3]! - dx) / r / w, y2 = (out[i + 4]! - dy) / r / h;
    boxes.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
  }
  return boxes;
}

const iou = (a: Box, b: Box) => {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return (ix * iy) / (a.w * a.h + b.w * b.h - ix * iy);
};

/** UltraFace: scores [n,2] (background, face) and boxes [n,4] already in 0..1. */
export function decodeFaces(scores: Float32Array, boxes: Float32Array, min = 0.6): Box[] {
  const found: { s: number; b: Box }[] = [];
  for (let i = 0; i < scores.length / 2; i++) {
    const s = scores[i * 2 + 1]!;
    if (s < min) continue;
    const [x1, y1, x2, y2] = boxes.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
    found.push({ s, b: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } });
  }
  found.sort((a, b) => b.s - a.s);
  const keep: Box[] = [];
  for (const { b } of found) if (keep.every((k) => iou(k, b) < 0.4)) keep.push(b);
  return keep;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Mean of the (2r+1) square around each pixel, edges repeated. Two running sums, so cost does not depend on r. */
function boxBlur(src: Float32Array, n: number, r: number): Float32Array {
  const pass = (a: Float32Array, step: number, line: number) => {
    const out = new Float32Array(a.length);
    for (let l = 0; l < n; l++) {
      const at = (i: number) => a[l * line + Math.min(n - 1, Math.max(0, i)) * step]!;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) {
        out[l * line + i * step] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
    return out;
  };
  return pass(pass(src, 1, n), n, 1);
}

/**
 * Soft car probabilities to a crisp 0..255 silhouette. A guided filter snaps the blurry edge to edges in the photo.
 * `light` is the photo's brightness, 0..1. Null when there is no car to outline.
 */
export function refineOutline(p: Float32Array, light: Float32Array, n: number): Uint8Array | null {
  const peak = p.reduce((m, v) => Math.max(m, v), 0);
  if (peak < 0.3) return null;
  const r = 10, eps = 2e-3;
  const rough = p.map((v) => clamp01((v / peak - 0.25) / 0.3));
  const mI = boxBlur(light, n, r), mP = boxBlur(rough, n, r);
  const mIP = boxBlur(light.map((v, i) => v * rough[i]!), n, r), mII = boxBlur(light.map((v) => v * v), n, r);
  const a = mI.map((m, i) => (mIP[i]! - m * mP[i]!) / (mII[i]! - m * m + eps));
  const b = mP.map((m, i) => m - a[i]! * mI[i]!);
  const mA = boxBlur(a, n, r), mB = boxBlur(b, n, r);
  return keepLargest(Uint8Array.from(p, (_, i) => clamp01((mA[i]! * light[i]! + mB[i]! - 0.35) / 0.3) * 255), n);
}

/** Clears everything but the biggest solid patch: one car, no stray specks. Edits the mask in place. */
export function keepLargest(mask: Uint8Array, n: number): Uint8Array {
  const patch = new Int32Array(n * n);
  const stack: number[] = [];
  let count = 0, best = 0, bestSize = 0;
  for (let start = 0; start < patch.length; start++) {
    if (patch[start] || mask[start]! < 8) continue;
    let size = 0;
    patch[start] = ++count;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!, x = i % n;
      size++;
      for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) {
        if (j < 0 || j >= patch.length || patch[j] || mask[j]! < 8) continue;
        patch[j] = count;
        stack.push(j);
      }
    }
    if (size > bestSize) [best, bestSize] = [count, size];
  }
  for (let i = 0; i < mask.length; i++) if (patch[i] !== best) mask[i] = 0;
  return mask;
}

/** Where each pixel of the rough line samples the silhouette, and how hard the pen presses. Fixed, so it never jitters. */
function pen(n: number) {
  const from = new Int32Array(n * n), weight = new Float32Array(n * n);
  const wobble = (a: number, b: number) => Math.sin(a * 0.21 + Math.sin(b * 0.13) * 2) + 0.6 * Math.sin(a * 0.53 + b * 0.37);
  const near = (v: number) => Math.min(n - 1, Math.max(0, Math.round(v)));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      from[y * n + x] = near(y + 1.5 * wobble(x + 40, y)) * n + near(x + 1.5 * wobble(y, x));
      weight[y * n + x] = 0.75 + (0.25 * wobble(x + y, x - y)) / 1.6;
    }
  }
  return { n, from, weight };
}
let lastPen: ReturnType<typeof pen> | null = null;

/** An uneven, hand-drawn looking line along the silhouette's edge, as 0..255 opacity. */
export function roughEdge(mask: Uint8Array, n: number): Uint8Array {
  const { from, weight } = (lastPen = lastPen?.n === n ? lastPen : pen(n));
  const soft = boxBlur(Float32Array.from(mask, (v) => v / 255), n, 2);
  return mask.map((_, i) => {
    const v = soft[from[i]!]!;
    return clamp01((4 * v * (1 - v) - 0.25) * 2) * weight[i]! * 255;
  });
}

/** Grow a box so blur covers the edges, clamped to the image. */
export function pad(b: Box, by: number): Box {
  const x = Math.max(0, b.x - b.w * by), y = Math.max(0, b.y - b.h * by);
  return { x, y, w: Math.min(1, b.x + b.w * (1 + by)) - x, h: Math.min(1, b.y + b.h * (1 + by)) - y };
}
