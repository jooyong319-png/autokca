import { GifReader } from 'omggif';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type { Job, Meta, Reply } from './types';
const send = (message: Reply) => self.postMessage(message);
function check(ok: unknown, key = 'invalid'): asserts ok {
  if (!ok) throw Error(key);
}
async function read(file: File) {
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
function compositor(gif: GifReader, w: number, h: number) {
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
let receive: ((a: Uint8ClampedArray) => void) | undefined;
function frame(time: number, w: number, h: number) {
  return new Promise<Uint8ClampedArray>((resolve) => {
    receive = resolve;
    send({ type: 'frame', time, w, h });
  });
}
async function run({ file, meta, options: o, kind }: Job) {
  const gif = kind === 'video' ? null : (await read(file)).gif;
  const max = o.target ? Math.floor(o.target * 1000000) : 64000000;
  const tries = o.target ? 6 : 1;
  const total = gif
    ? Math.round(meta.seconds * 100)
    : Math.round((o.end - o.start) * 100);
  for (let attempt = 0; attempt < tries; attempt++) {
    // Reduce palette first, then trade spatial or temporal resolution for size.
    const scale = [1, 1, 0.85, 0.7, 0.5, 0.32][attempt];
    const w = Math.max(1, Math.round(o.width * scale)),
      h = Math.max(1, Math.round((w * meta.h) / meta.w));
    const colors = Math.max(16, o.colors >> Math.min(3, attempt));
    const skip =
      kind === 'compress'
        ? Math.min(
            Math.max(1, Math.floor(meta.count / 2)),
            1 + Math.floor((attempt + 1) / 3),
          )
        : 1;
    const frames = gif
      ? meta.count
      : Math.max(
          1,
          Math.round(
            ((total * o.fps) / 100) * 0.85 ** Math.max(0, attempt - 1),
          ),
        );
    if (
      o.target &&
      attempt + 1 < tries &&
      (w * h > 4000000 || w * h * Math.ceil(frames / skip) > 240000000)
    )
      continue;
    check(
      w * h <= 4000000 && w * h * Math.ceil(frames / skip) <= 240000000,
      'heavy',
    );
    const draw = gif ? compositor(gif, w, h) : null;
    const encoder = GIFEncoder();
    let count = 0,
      prev = 0,
      over = false;
    for (let i = 0; i < frames; i++) {
      send({
        type: 'progress',
        attempt: attempt + 1,
        percent: Math.round((i / frames) * 100),
      });
      const emit = i % skip === 0;
      const rgba = gif
        ? draw!(i, emit)
        : await frame(o.start + (i * total) / (frames * 100), w, h);
      if (!rgba) continue;
      let delay = 0;
      if (gif) {
        for (let j = i; j < Math.min(i + skip, frames); j++)
          delay += gif.frameInfo(j).delay || 10;
      } else {
        const end = Math.round(((i + 1) * total) / frames);
        delay = end - prev;
        prev = end;
      }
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
        repeat: o.repeat,
        dispose: 2,
        transparent,
        transparentIndex,
      });
      count++;
      if (encoder.bytesView().length + 1 > max) {
        over = true;
        break;
      }
    }
    if (over) continue;
    encoder.finish();
    const blob = new Blob([encoder.bytesView()], { type: 'image/gif' });
    if (blob.size <= max) {
      send({
        type: 'done',
        result: { blob, w, h, count, seconds: total / 100, colors },
      });
      return;
    }
  }
  throw Error('noFit');
}
self.onmessage = async ({ data }) => {
  try {
    if (data.pixels) {
      receive?.(data.pixels);
      receive = undefined;
      return;
    }
    if (data.inspect) {
      send({ type: 'meta', meta: (await read(data.inspect)).meta });
      return;
    }
    await run(data);
  } catch (e) {
    send({ type: 'error', key: (e as Error).message });
  }
};
