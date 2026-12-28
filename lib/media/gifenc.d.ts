declare module 'gifenc' {
  type Palette = number[][];
  export function GIFEncoder(): {
    writeFrame(
      pixels: Uint8Array,
      w: number,
      h: number,
      o: {
        palette: Palette;
        delay: number;
        repeat: number;
        dispose: number;
        transparent: boolean;
        transparentIndex: number;
      },
    ): void;
    finish(): void;
    bytesView(): Uint8Array;
  };
  export function quantize(
    a: Uint8ClampedArray,
    n: number,
    options: { format: 'rgb444' },
  ): Palette;
  export function applyPalette(
    a: Uint8ClampedArray,
    p: Palette,
    format: 'rgb444',
  ): Uint8Array;
}
