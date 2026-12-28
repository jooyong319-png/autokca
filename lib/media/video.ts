export type VideoMeta = {
  w: number;
  h: number;
  seconds: number;
  audio: number;
  codec: string;
  count: number;
};
export type VideoJob = {
  file: File;
  gif: boolean;
  mobile: boolean;
  settings?: { height: number; plays: number; background: string };
};
export type VideoReply =
  | { kind: 'ready'; meta: VideoMeta }
  | { kind: 'progress'; percent: number }
  | { kind: 'done'; blob: Blob; meta: VideoMeta }
  | { kind: 'error'; code: 'invalid' | 'unsupported' | 'heavy' | 'failed' };
export function limits(mobile: boolean) {
  return mobile
    ? { mb: 50, seconds: 60, height: 720 }
    : { mb: 200, seconds: 300, height: 1080 };
}
export function dimensions(meta: VideoMeta, height: number) {
  const scale = Math.min(
    1,
    height / Math.min(meta.w, meta.h),
    Math.round((height * 16) / 9) / Math.max(meta.w, meta.h),
  );
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(meta.w), height: even(meta.h) };
}
