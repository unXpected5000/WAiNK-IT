import { useSyncExternalStore } from 'react';
import type { Box, Reading } from '../lib/ml/decode.ts';
import type { FromWorker, ToWorker } from '../lib/ml/protocol.ts';
import { maskUrl, modelInputs, outlineInput } from './photo.ts';

export type EngineState =
  | { status: 'loading'; loaded: number; total: number }
  | { status: 'ready' }
  | { status: 'failed'; message: string };

let state: EngineState = { status: 'loading', loaded: 0, total: 0 };
let worker: Worker | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const tracing = new Map<number, (url: string | null) => void>();
const waiting = new Map<number, { ok(r: { reading: Reading; hide: Box[] }): void; no(e: Error): void }>();

function set(next: EngineState) {
  state = next;
  listeners.forEach((l) => l());
}

export function startEngine() {
  worker?.terminate();
  waiting.forEach((w) => w.no(new Error('Scanner restarted')));
  waiting.clear();
  tracing.forEach((done) => done(null));
  tracing.clear();
  set({ status: 'loading', loaded: 0, total: 0 });
  const base = new URL('./', document.baseURI).href;
  const w = new Worker(`${base}ml-worker.js`);
  worker = w;
  w.onerror = (e) => set({ status: 'failed', message: e.message || 'The scanner could not start in this browser' });
  w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (data.type === 'progress') set({ status: 'loading', loaded: data.loaded, total: data.total });
    else if (data.type === 'ready') set({ status: 'ready' });
    else if (data.type === 'load-error') set({ status: 'failed', message: data.message });
    else if (data.type === 'outline') {
      tracing.get(data.id)?.(data.mask && maskUrl(data.mask));
      tracing.delete(data.id);
    } else {
      const job = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.type === 'result') job?.ok(data);
      else job?.no(new Error(data.message));
    }
  };
  w.postMessage({ type: 'load', base } satisfies ToWorker);
}

export function useEngine(): EngineState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Finds the car's silhouette in a live frame, as a CSS mask image. */
export function outline(photo: HTMLCanvasElement): Promise<string | null> {
  const w = worker;
  if (!w) return Promise.resolve(null);
  const input = outlineInput(photo);
  const id = nextId++;
  return new Promise((done) => {
    tracing.set(id, done);
    w.postMessage({ type: 'outline', id, outline: input } satisfies ToWorker, [input.buffer]);
  });
}

export function recognise(photo: HTMLCanvasElement, onOutline: (url: string | null) => void): Promise<{ reading: Reading; hide: Box[] }> {
  const input = modelInputs(photo);
  const id = nextId++;
  return new Promise((ok, no) => {
    if (!worker) return no(new Error('Scanner is not running'));
    waiting.set(id, { ok, no });
    tracing.set(id, onOutline);
    worker.postMessage({ type: 'scan', id, ...input } satisfies ToWorker, [input.outline.buffer, input.classifier.buffer, input.plates.buffer, input.faces.buffer]);
  });
}
