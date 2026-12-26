import { createElement, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { grab } from './photo.ts';

export type CameraProblem = 'denied' | 'missing' | 'unsupported' | 'busy';
export interface CameraHandle {
  /** The square the guide shows, as a photo. */
  capture(): HTMLCanvasElement | null;
  /** Hold the picture still while a scan runs. */
  freeze(on: boolean): void;
}
interface Props {
  ref: Ref<CameraHandle>;
  /** Guide square in screen pixels, centred horizontally. */
  guide: { side: number; top: number };
  onReady(): void;
  onProblem(p: CameraProblem): void;
}

const problemFor = (e: unknown): CameraProblem => {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'busy';
};

export function Camera({ ref, guide, onReady, onProblem }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef({ onReady, onProblem });
  cb.current = { onReady, onProblem };

  useImperativeHandle(ref, () => ({
    freeze(on) {
      if (on) video.current?.pause();
      else void video.current?.play().catch(() => undefined);
    },
    capture() {
      const v = video.current;
      if (!v || !v.videoWidth) return null;
      // object-fit: cover, so work out which part of the frame is on screen, then the guide inside it
      const scale = Math.max(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight);
      const side = guide.side / scale;
      const top = v.videoHeight / 2 + (guide.top - v.clientHeight / 2) / scale;
      return grab(v, (v.videoWidth - side) / 2, top, side, side);
    },
  }), [guide.side, guide.top]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let gone = false;
    let starting = false;
    const stop = () => {
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    };
    const start = async () => {
      if (starting || stream) return;
      if (!navigator.mediaDevices?.getUserMedia) return cb.current.onProblem('unsupported');
      starting = true;
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (gone || document.hidden || !video.current) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        s.getVideoTracks()[0]!.onended = () => { stream = null; };
        video.current.srcObject = s;
        await video.current.play();
        cb.current.onReady();
      } catch (e) {
        if (!gone && !document.hidden) cb.current.onProblem(problemFor(e));
      } finally {
        starting = false;
      }
    };
    // Phones suspend the camera in the background; release it and take it back on return.
    const onVisible = () => (document.hidden ? stop() : void start());
    document.addEventListener('visibilitychange', onVisible);
    void start();
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', onVisible);
      stop();
    };
  }, []);

  return createElement('video', {
    ref: video,
    muted: true,
    autoPlay: true,
    playsInline: true,
    'aria-label': 'Live camera view',
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
  });
}
