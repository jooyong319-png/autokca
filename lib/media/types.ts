export type Meta = {
  w: number;
  h: number;
  count: number;
  seconds: number;
  loop: number;
};
export type Settings = {
  start: number;
  end: number;
  width: number;
  fps: number;
  colors: number;
  repeat: number;
  target: number;
};
export type Job = {
  kind: 'video' | 'resize' | 'compress';
  file: File;
  meta: Meta;
  options: Settings;
};
export type Result = {
  blob: Blob;
  w: number;
  h: number;
  count: number;
  seconds: number;
  colors: number;
};
export type Reply =
  | { type: 'meta'; meta: Meta }
  | { type: 'error'; key: string }
  | { type: 'frame'; time: number; w: number; h: number }
  | { type: 'progress'; attempt: number; percent: number }
  | { type: 'done'; result: Result };
