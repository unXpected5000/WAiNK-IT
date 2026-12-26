import type { Box, Reading } from './decode.ts';

export type ToWorker =
  | { type: 'load'; base: string }
  | { type: 'outline'; id: number; outline: Float32Array }
  | { type: 'scan'; id: number; outline: Float32Array; classifier: Float32Array; plates: Float32Array; faces: Float32Array; width: number; height: number };

export type FromWorker =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'load-error'; message: string }
  | { type: 'outline'; id: number; mask: Uint8Array | null }
  | { type: 'result'; id: number; reading: Reading; hide: Box[] }
  | { type: 'scan-error'; id: number; message: string };

/** Written by scripts/build-web.mjs. */
export interface Manifest {
  version: string;
  files: Record<string, number>;
}

export const PLATE_SIZE = 256;
export const CLASSIFIER_SIZE = 224;
export const OUTLINE_SIZE = 320;
export const FACE_W = 320;
export const FACE_H = 240;
