import { GifReader } from 'omggif';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type { Meta } from './types';
export function check(ok: unknown, key = 'invalid'): asserts ok {
  if (!ok) throw Error(key);
}
export async function read(file: File) {
  const gif = new GifReader(new Uint8Array(await file.arrayBuffer()));
  const { width: w, height: h } = gif,
    count = gif.numFrames();
  check(w && h && count);
  check(
    w * h <= 8000000 && count <= 500 && w * h * count <= 300000000,
    'heavy',
  );
  let ticks = 0;
  for (let i = 0; i < count; i++) {
    const f = gif.frameInfo(i);
    check(
      f.width &&
        f.height &&
        f.x + f.width <= w &&
        f.y + f.height <= h &&
        f.data_offset + f.data_length <= file.size,
    );
    ticks += f.delay || 10;
  }
  return {
    gif,
    meta: {
      w,
      h,
      count,
      seconds: ticks / 100,
      loop: gif.loopCount() ?? -1,
    } satisfies Meta,
  };
}
// Composite partial rectangles before resizing. Disposal 3 restores the pre-frame canvas.
export function compositor(gif: GifReader, w: number, h: number) {
  const { width: W, height: H } = gif;
  const pixels = new Uint8ClampedArray(W * H * 4);
  const ctx =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })
      : null;
  const src = ctx ? new OffscreenCanvas(W, H) : null;
  return (i: number, emit: boolean) => {
    const f = gif.frameInfo(i);
    const saved = f.disposal === 3 ? pixels.slice() : null;
    gif.decodeAndBlitFrameRGBA(i, pixels);
    let rgba: Uint8ClampedArray | undefined;
    if (emit) {
      if (w === W && h === H) rgba = pixels.slice();
      else if (ctx && src) {
        src.getContext('2d')!.putImageData(new ImageData(pixels, W, H), 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(src, 0, 0, w, h);
        rgba = ctx.getImageData(0, 0, w, h).data;
      } else {
        rgba = new Uint8ClampedArray(w * h * 4);
        const input = new Uint32Array(pixels.buffer),
          dest = new Uint32Array(rgba.buffer);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            dest[y * w + x] =
              input[Math.floor((y * H) / h) * W + Math.floor((x * W) / w)];
      }
    }
    if (saved) pixels.set(saved);
    if (f.disposal === 2)
      for (let row = f.y; row < f.y + f.height; row++) {
        const offset = 4 * (row * W + f.x);
        pixels.fill(0, offset, offset + 4 * f.width);
      }
    return rgba;
  };
}

export function writeFrame(
  encoder: ReturnType<typeof GIFEncoder>,
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  delay: number,
  repeat: number,
  colors = 256,
) {
  // Reserve a dedicated transparent index so opaque black never disappears.
  const palette = quantize(rgba, colors - 1, { format: 'rgb444' });
  const indexed = applyPalette(rgba, palette, 'rgb444');
  const transparentIndex = palette.length;
  palette.push([0, 0, 0]);
  let transparent = false;
  for (let j = 0; j < indexed.length; j++)
    if (rgba[4 * j + 3] < 128) {
      indexed[j] = transparentIndex;
      transparent = true;
    }
  check(delay <= 65535);
  encoder.writeFrame(indexed, w, h, {
    palette,
    delay: delay * 10,
    repeat,
    dispose: 2,
    transparent,
    transparentIndex,
  });
}
