import { GIFEncoder } from 'gifenc';
import { zipSync } from 'fflate';
import { read, check, compositor, writeFrame } from './frames';
import type { EditJob } from './editing';

function surface(w: number, h: number) {
  const ctx = new OffscreenCanvas(w, h).getContext('2d', {
    willReadFrequently: true,
  });
  check(ctx);
  return ctx;
}
async function run({
  mode,
  files,
  ratio,
  delays,
  width,
  repeat,
  target,
  first,
  last,
  format,
  index,
}: EditJob) {
  const maker = mode === 'maker';
  const source = maker ? null : await read(files[0]);
  const { w, h, count, loop } = source?.meta ?? {
    w: width,
    h: Math.max(1, Math.round(width * ratio)),
    count: files.length,
    loop: repeat,
  };

  const gif = source?.gif;
  if (mode === 'inspect' && gif) {
    const draw = compositor(gif, w, h);
    const k = Math.min(
      1,
      160 / Math.max(w, h),
      Math.sqrt(3000000 / (count * w * h)),
    );
    const thumb = surface(
        Math.max(1, Math.round(w * k)),
        Math.max(1, Math.round(h * k)),
      ),
      full = surface(w, h);
    const frames: Blob[] = [],
      ticks: number[] = [];
    for (let i = 0; i < count; i++) {
      full.putImageData(new ImageData(draw(i, true)!, w, h), 0, 0);
      thumb.clearRect(0, 0, thumb.canvas.width, thumb.canvas.height);
      thumb.drawImage(
        full.canvas,
        0,
        0,
        thumb.canvas.width,
        thumb.canvas.height,
      );
      frames.push(await thumb.canvas.convertToBlob());
      ticks.push(gif.frameInfo(i).delay || 10);
    }
    self.postMessage({ kind: 'inspect', frames, ticks, w, h });
    return;
  }
  if (mode === 'split' && gif) {
    const draw = compositor(gif, w, h),
      ctx = surface(w, h);
    const entries: Record<string, Uint8Array> = {};
    let size = 0;
    for (let i = 0; i < count; i++) {
      const rgba = draw(i, index === -1 || index === i);
      if (!rgba) continue;
      ctx.putImageData(new ImageData(rgba, w, h), 0, 0);
      if (format === 'jpg') {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, w, h);
      }
      const blob = await ctx.canvas.convertToBlob({
        type: format === 'png' ? 'image/png' : 'image/jpeg',
        quality: 0.94,
      });
      if (index !== -1) {
        self.postMessage({ kind: 'single', blob });
        return;
      }
      size += blob.size;
      check(size <= 64000000, 'heavy');
      entries['frame-' + String(i + 1).padStart(3, '0') + '.' + format] =
        new Uint8Array(await blob.arrayBuffer());
      self.postMessage({ progress: Math.round(((i + 1) * 100) / count) });
    }
    self.postMessage({
      kind: 'done',
      blob: new Blob([zipSync(entries, { level: 0 }) as BlobPart], {
        type: 'application/zip',
      }),
      w,
      h,
    });
    return;
  }
  const cap = target ? Math.floor(target * 1e6) : 64000000;
  check(first >= 0 && last < count && first <= last);
  for (const [attempt, scale] of (target
    ? [1, 1, 0.82, 0.65, 0.48, 0.32]
    : [1]
  ).entries()) {
    const W = Math.max(1, Math.round(w * scale)),
      H = Math.max(1, Math.round(h * scale));
    if (W * H > 4000000 || W * H * (last - first + 1) > 240000000) {
      if (target && attempt < 5) continue;
      throw Error('heavy');
    }
    const encoder = GIFEncoder(),
      draw = gif ? compositor(gif, W, H) : null;
    const ctx = maker ? surface(W, H) : null;
    for (let i = 0; i <= last; i++) {
      let pixels = draw?.(i, i >= first);
      if (i < first) continue;
      if (ctx) {
        const pic = await createImageBitmap(files[i]);
        try {
          check(pic.width * pic.height <= 24000000, 'heavy');
          const k = Math.min(W / pic.width, H / pic.height);
          ctx.clearRect(0, 0, W, H);
          ctx.drawImage(
            pic,
            (W - pic.width * k) / 2,
            (H - pic.height * k) / 2,
            pic.width * k,
            pic.height * k,
          );
          pixels = ctx.getImageData(0, 0, W, H).data;
        } finally {
          pic.close();
        }
      }
      check(pixels && delays[i] >= 1 && delays[i] <= 65535);
      writeFrame(
        encoder,
        pixels,
        W,
        H,
        delays[i],
        loop,
        [256, 128, 96, 64, 32, 16][attempt],
      );
      self.postMessage({
        progress: Math.round((100 * (i - first + 1)) / (last - first + 1)),
        attempt: attempt + 1,
      });
      if (encoder.bytesView().length + 1 > cap) break;
      if (i === last) {
        encoder.finish();
        self.postMessage({
          kind: 'done',
          blob: new Blob([encoder.bytesView()], { type: 'image/gif' }),
          w: W,
          h: H,
        });
        return;
      }
    }
  }
  throw Error(target ? 'noFit' : 'heavy');
}
self.onmessage = async ({ data }) => {
  try {
    await run(data);
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
