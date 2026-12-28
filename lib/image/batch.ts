import { inspect, render } from './engine';
import type { Job, Options, Output } from './catalog';

export function processOne(job: Job, signal: AbortSignal): Promise<Output> {
  signal.throwIfAborted();
  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    !OffscreenCanvas.prototype.convertToBlob
  )
    return render(job);
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./process.worker.ts', import.meta.url));
    function stop() {
      worker.terminate();
      signal.removeEventListener('abort', abort);
    }
    function abort() {
      stop();
      reject(signal.reason);
    }
    signal.addEventListener('abort', abort);
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) reject(Error(data.error));
      else resolve(data.result);
    };
    worker.onerror = () => {
      stop();
      render(job).then(resolve, reject);
    };
    worker.postMessage(job);
  });
}

export async function pdf(
  files: File[],
  o: Options,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  if (!Number.isInteger(o.margin) || o.margin < 0 || o.margin > 200)
    throw Error('marginLimit');
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i + 1);
    try {
      await inspect(file, 6);
      const jpeg = await doc.embedJpg(await file.arrayBuffer());
      const preview = await createImageBitmap(file);
      const w = preview.width,
        h = preview.height;
      preview.close();
      const landscape =
        o.orientation === 'Landscape' || (o.orientation === 'Auto' && w > h);
      const [W, H] =
        o.paper === 'Fit'
          ? [w + 2 * o.margin, h + 2 * o.margin]
          : landscape
            ? [842, 595]
            : [595, 842];
      const page = doc.addPage([W, H]);
      const scale = Math.min((W - 2 * o.margin) / w, (H - 2 * o.margin) / h);
      // Normalise camera orientation when the browser rotates a portrait shot.
      if (
        ((await import('exifr')
          .then((m) => m.orientation(file))
          .catch(() => 1)) ?? 1) > 1 ||
        jpeg.width !== w ||
        jpeg.height !== h
      ) {
        const fixed = await processOne(
          { file, id: 1, o: { ...o, width: 0, height: 0, quality: 95 } },
          signal,
        );
        page.drawImage(await doc.embedJpg(await fixed.blob.arrayBuffer()), {
          x: (W - w * scale) / 2,
          y: (H - h * scale) / 2,
          width: w * scale,
          height: h * scale,
        });
      } else
        page.drawImage(jpeg, {
          x: (W - w * scale) / 2,
          y: (H - h * scale) / 2,
          width: w * scale,
          height: h * scale,
        });
    } catch {
      throw Error('badPage' + ':' + (i + 1));
    }
  }
  signal.throwIfAborted();
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

export async function zip(
  files: File[],
  o: Options,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const { zipSync } = await import('fflate');
  const entries: Record<string, Uint8Array> = Object.create(null);
  const failed: number[] = [];
  let size = 0;
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i + 1);
    let out: Output;
    try {
      out = await processOne({ file, id: 7, o }, signal);
    } catch {
      signal.throwIfAborted();
      failed.push(i);
      continue;
    }
    size += out.blob.size;
    if (size > 100000000) throw Error('zipLimit');
    entries[
      i +
        1 +
        '-' +
        file.name.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _.-]/gu, '_') +
        '.' +
        out.ext
    ] = new Uint8Array(await out.blob.arrayBuffer());
  }
  signal.throwIfAborted();
  if (!Object.keys(entries).length) throw Error('none');
  return {
    blob: new Blob([zipSync(entries, { level: 0 })], {
      type: 'application/zip',
    }),
    failed,
  };
}
