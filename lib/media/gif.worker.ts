import { read, check, compositor, writeFrame } from './frames';
import { GIFEncoder } from 'gifenc';
import type { Job, Reply } from './types';
const send = (message: Reply) => self.postMessage(message);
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
      writeFrame(encoder, rgba, w, h, delay, o.repeat, colors);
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
