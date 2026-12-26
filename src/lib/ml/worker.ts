// Runs all three models off the main thread. Photos arrive as pixels and never leave the device.
import * as ort from 'onnxruntime-web/wasm';
import { classify, decodeFaces, decodePlates, pad, type Labels } from './decode.ts';
import { CLASSIFIER_SIZE, FACE_H, FACE_W, PLATE_SIZE, type FromWorker, type Manifest, type ToWorker } from './protocol.ts';

const post = (m: FromWorker) => (self as unknown as { postMessage(m: FromWorker): void }).postMessage(m);

let engine: {
  clip: ort.InferenceSession;
  plates: ort.InferenceSession;
  faces: ort.InferenceSession;
  labels: Labels;
  matrix: Int8Array;
} | null = null;

async function openCache(version: string): Promise<Cache | null> {
  try {
    const name = `models-${version}`;
    for (const key of await caches.keys()) if (key.startsWith('models-') && key !== name) await caches.delete(key);
    return await caches.open(name);
  } catch {
    return null; // private browsing: still works, just downloads each visit
  }
}

async function load(base: string) {
  const manifest = (await (await fetch(`${base}models/manifest.json`)).json()) as Manifest;
  const cache = await openCache(manifest.version);
  const total = Object.values(manifest.files).reduce((a, b) => a + b, 0);
  let loaded = 0;

  const get = async (name: string): Promise<Uint8Array> => {
    const size = manifest.files[name]!;
    const url = `${base}models/${name}?v=${manifest.version}`;
    const hit = await cache?.match(url);
    if (hit) {
      const bytes = new Uint8Array(await hit.arrayBuffer());
      if (bytes.length === size) {
        loaded += size;
        post({ type: 'progress', loaded, total });
        return bytes;
      }
    }
    for (let attempt = 1; ; attempt++) {
      let got = 0;
      try {
        const res = await fetch(url);
        if (!res.ok || !res.body) throw new Error(`${name}: HTTP ${res.status}`);
        const bytes = new Uint8Array(size);
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes.set(value, got);
          got += value.length;
          loaded += value.length;
          post({ type: 'progress', loaded, total });
        }
        if (got !== size) throw new Error(`${name}: download was cut short`);
        await cache?.put(url, new Response(bytes)).catch(() => undefined); // storage full is not fatal
        return bytes;
      } catch (e) {
        loaded -= got;
        if (attempt === 3) throw e;
        await new Promise((r) => setTimeout(r, attempt * 1000));
      }
    }
  };
  const json = async <T>(name: string) => JSON.parse(new TextDecoder().decode(await get(name))) as T;

  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = 1; // GitHub Pages cannot send the headers threads need
  ort.env.wasm.wasmBinary = await get('ort.wasm');
  const labels = await json<Labels>('labels.json');
  const matrix = new Int8Array((await get('labels.bin')).buffer as ArrayBuffer);
  const plates = await ort.InferenceSession.create(await get('plate-yolov9t-256.onnx'));
  const faces = await ort.InferenceSession.create(await get('face-ultraface-320.onnx'), { logSeverityLevel: 3 });

  const { bytes, parts } = await json<{ bytes: number; parts: string[] }>('clip-b16-q4.json');
  let model: Uint8Array | null = new Uint8Array(bytes);
  let at = 0;
  for (const p of parts) {
    const chunk = await get(p);
    model.set(chunk, at);
    at += chunk.length;
  }
  const clip = await ort.InferenceSession.create(model);
  model = null;
  engine = { clip, plates, faces, labels, matrix };
}

async function scan(m: Extract<ToWorker, { type: 'scan' }>) {
  if (!engine) throw new Error('Scanner is not loaded yet');
  const tensor = (d: Float32Array, h: number, w: number) => new ort.Tensor('float32', d, [1, 3, h, w]);
  const embed = await engine.clip.run({ pixel_values: tensor(m.classifier, CLASSIFIER_SIZE, CLASSIFIER_SIZE) });
  const reading = classify(embed.embed!.data as Float32Array, engine.matrix, engine.labels);
  const plates = await engine.plates.run({ images: tensor(m.plates, PLATE_SIZE, PLATE_SIZE) });
  const faces = await engine.faces.run({ input: tensor(m.faces, FACE_H, FACE_W) });
  const hide = [
    ...decodePlates(plates.output0!.data as Float32Array, m.width, m.height, PLATE_SIZE).map((b) => pad(b, 0.15)),
    ...decodeFaces(faces.scores!.data as Float32Array, faces.boxes!.data as Float32Array).map((b) => pad(b, 0.2)),
  ];
  post({ type: 'result', id: m.id, reading, hide });
}

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === 'load') load(m.base).then(() => post({ type: 'ready' }), (err) => post({ type: 'load-error', message: text(err) }));
  else scan(m).catch((err) => post({ type: 'scan-error', id: m.id, message: text(err) }));
};
