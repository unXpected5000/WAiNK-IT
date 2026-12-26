// Canvas work: cropping, model inputs and blurring. Web only; a native build would replace src/platform.
import { letterbox, type Box } from '../lib/ml/decode.ts';
import { roughEdge } from '../lib/ml/decode.ts';
import { CLASSIFIER_SIZE, FACE_H, FACE_W, OUTLINE_SIZE, PLATE_SIZE } from '../lib/ml/protocol.ts';

const MAX_PHOTO = 1024;

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('This browser cannot process photos');
  g.imageSmoothingQuality = 'high';
  return [c, g];
}

/** Resize in halving steps so small targets are averaged rather than aliased. */
function shrink(src: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  let cur = src;
  while (cur.width > w * 2 && cur.height > h * 2) {
    const [c, g] = canvas(cur.width / 2, cur.height / 2);
    g.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
  }
  const [c, g] = canvas(w, h);
  g.drawImage(cur, 0, 0, c.width, c.height);
  return c;
}

function planar(c: HTMLCanvasElement, f: (v: number, channel: number) => number): Float32Array {
  const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  const n = c.width * c.height;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[k * n + i] = f(data[i * 4 + k]!, k);
  return out;
}

/** Crop a region of a video or image into our own canvas, capped at 1024 px. */
export function grab(src: CanvasImageSource, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const s = Math.min(1, MAX_PHOTO / Math.max(w, h));
  const [c, g] = canvas(w * s, h * s);
  g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

const MEAN = [0.48145466, 0.4578275, 0.40821073];
const STD = [0.26862954, 0.26130258, 0.27577711];

const OUT_MEAN = [0.485, 0.456, 0.406];
const OUT_STD = [0.229, 0.224, 0.225];
export const outlineInput = (photo: HTMLCanvasElement) =>
  planar(shrink(photo, OUTLINE_SIZE, OUTLINE_SIZE), (v, k) => (v / 255 - OUT_MEAN[k]!) / OUT_STD[k]!);

export type Outline = { fill: string; edge: string };
/** Mask images CSS can use: the car's area, and a rough line around it. */
export const outlineUrls = (mask: Uint8Array): Outline => ({ fill: maskUrl(mask), edge: maskUrl(roughEdge(mask, OUTLINE_SIZE)) });

function maskUrl(mask: Uint8Array): string {
  const [c, g] = canvas(OUTLINE_SIZE, OUTLINE_SIZE);
  const img = g.createImageData(OUTLINE_SIZE, OUTLINE_SIZE);
  for (let i = 0; i < mask.length; i++) img.data[i * 4 + 3] = mask[i]!;
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

export function modelInputs(photo: HTMLCanvasElement) {
  const { width, height } = photo;
  const s = Math.min(width, height);
  const [square, sg] = canvas(s, s);
  sg.drawImage(photo, (width - s) / 2, (height - s) / 2, s, s, 0, 0, s, s);

  const { r, dx, dy } = letterbox(width, height, PLATE_SIZE);
  const [boxed, bg] = canvas(PLATE_SIZE, PLATE_SIZE);
  bg.fillStyle = 'rgb(114,114,114)';
  bg.fillRect(0, 0, PLATE_SIZE, PLATE_SIZE);
  bg.drawImage(shrink(photo, width * r, height * r), dx, dy);

  return {
    outline: outlineInput(photo),
    classifier: planar(shrink(square, CLASSIFIER_SIZE, CLASSIFIER_SIZE), (v, k) => (v / 255 - MEAN[k]!) / STD[k]!),
    plates: planar(boxed, (v) => v / 255),
    faces: planar(shrink(photo, FACE_W, FACE_H), (v) => (v - 127) / 128),
    width,
    height,
  };
}

/** Destroys the detail in each box: averaged down to a few blocks, so it cannot be un-blurred. */
export function hide(photo: HTMLCanvasElement, boxes: Box[]) {
  const g = photo.getContext('2d')!;
  for (const b of boxes) {
    const x = Math.floor(b.x * photo.width), y = Math.floor(b.y * photo.height);
    const w = Math.ceil(b.w * photo.width), h = Math.ceil(b.h * photo.height);
    if (w < 1 || h < 1) continue;
    const [part, pg] = canvas(w, h);
    pg.drawImage(photo, x, y, w, h, 0, 0, w, h);
    const tiny = shrink(part, w >= h ? 4 : 2, w >= h ? 2 : 4);
    g.drawImage(tiny, 0, 0, tiny.width, tiny.height, x, y, w, h);
  }
}

export const toJpeg = (photo: HTMLCanvasElement) => photo.toDataURL('image/jpeg', 0.8);

/** Browsers apply the photo's EXIF rotation when decoding through an <img>. */
export async function fromFile(file: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return grab(img, 0, 0, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}
