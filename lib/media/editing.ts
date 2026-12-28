export type EditJob = {
  mode: 'maker' | 'inspect' | 'cut' | 'speed' | 'split';
  files: File[];
  width: number;
  ratio: number;
  delays: number[];
  repeat: number;
  target: number;
  first: number;
  last: number;
  format: 'png' | 'jpg';
  index: number;
};
