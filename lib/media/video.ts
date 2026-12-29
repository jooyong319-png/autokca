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
  settings?: {
    height: number;
    plays: number;
    background: string;
    edit?: VideoEdit;
  };
};
export type VideoReply =
  | { kind: 'ready'; meta: VideoMeta }
  | { kind: 'progress'; percent: number; attempt?: number }
  | { kind: 'done'; blob: Blob; meta: VideoMeta; attempt?: number }
  | {
      kind: 'error';
      code:
        'invalid' | 'unsupported' | 'noFit' | 'audioError' | 'heavy' | 'failed';
    };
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

export type CropBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};
export type VideoEdit = {
  mode: 'compress' | 'trim' | 'crop';
  crop?: CropBox;
  ratio?: number;
  start: number;
  end: number;
  target: number;
  height: number;
  audio: boolean;
  bitrate: number;
};
const audioBitrate = 96000;
export const minimumClipSeconds = 0.05;
export function validClip(start: number, end: number) {
  return end - start >= minimumClipSeconds - 1e-8;
}
export function initialTarget(meta: VideoMeta, bytes: number) {
  // Keep a valid starting budget for long, low-bitrate inputs.
  const minimumBytes =
    (meta.seconds * ((meta.audio ? audioBitrate : 0) + 32000)) / 8 + 2048;
  return Math.max(
    0.01,
    Math.ceil(minimumBytes / 920) / 1000,
    Math.min(10, Math.floor((bytes * 0.8) / 1000) / 1000),
  );
}
export function plan(
  meta: VideoMeta,
  edit: VideoEdit,
  mobile: boolean,
  originalBytes: number,
) {
  const maxHeight = limits(mobile).height;
  const seconds = meta.seconds;
  const maxBytes = Math.floor(edit.target * 1e6 + 1e-8);
  const audioRate = edit.audio && meta.audio ? audioBitrate : 0;
  // Leave room for sample tables, codec configuration and bitrate variation.
  const budget = Math.min(
    maxBytes,
    Math.max(
      originalBytes,
      Math.ceil((seconds * (audioRate + 128000)) / 8 + 4096),
    ),
  );
  const available = Math.floor(
    ((budget * 0.92 - 2048) * 8) / seconds - audioRate,
  );
  const rate = Math.min(available, edit.bitrate ? edit.bitrate * 1000 : 12e6);
  const auto =
    rate < 260000
      ? 240
      : rate < 550000
        ? 360
        : rate < 1100000
          ? 480
          : rate < 2600000
            ? 720
            : 1080;
  const height = Math.min(edit.height || auto, maxHeight);
  const estimate = Math.ceil(
    ((Math.max(0, rate) + audioRate) * seconds) / 8 + 2048,
  );
  return { maxBytes, rate, height, estimate, audioRate };
}

export function editSize(meta: VideoMeta, edit: VideoEdit, height: number) {
  const box = edit.mode === 'crop' && edit.crop;
  return dimensions(
    box ? { ...meta, w: box.width, h: box.height } : meta,
    height,
  );
}
