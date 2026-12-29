import type { PDFDocumentProxy } from 'pdfjs-dist';
export type Sheet = { page: number; angle: number };
export type Source = { file: File; count: number; thumbs: string[] };
export type Product = { blob: Blob; name: string };
export function bounds() {
  return matchMedia('(max-width:700px)').matches
    ? { mb: 20, files: 15, total: 60, pages: 100, pixels: 8e6 }
    : { mb: 50, files: 30, total: 150, pages: 300, pixels: 20e6 };
}
export function ranges(text: string, count: number, step?: number) {
  if (!count) return [];
  if (step !== undefined) {
    if (!Number.isInteger(step) || step < 1 || step > count) return [];
    return Array.from({ length: Math.ceil(count / step) }, (_, i) =>
      Array.from(
        { length: Math.min(step, count - i * step) },
        (_, j) => i * step + j + 1,
      ),
    );
  }
  const seen = new Set<number>(),
    parts: number[][] = [];
  for (const token of text.split(',')) {
    const match = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(token);
    if (!match) return [];
    const a = +match[1],
      b = +(match[2] ?? match[1]);
    if (!a || b < a || b > count) return [];
    const part = [];
    for (let p = a; p <= b; p++) {
      if (seen.has(p)) return [];
      seen.add(p);
      part.push(p);
    }
    parts.push(part);
  }
  return parts;
}
async function readPdf<T>(
  file: File,
  work: (pdf: PDFDocumentProxy) => Promise<T>,
) {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
  const base = location.origin + '/pdfjs/';
  GlobalWorkerOptions.workerSrc = base + 'build/pdf.worker.min.mjs';
  const task = getDocument({
    data: await file.arrayBuffer(),
    cMapUrl: base + 'cmaps/',
    standardFontDataUrl: base + 'standard_fonts/',
    wasmUrl: base + 'wasm/',
    iccUrl: base + 'iccs/',
  });
  try {
    const doc = await task.promise;
    if (
      ((await doc.getMetadata()).info as { EncryptFilterName?: string })
        .EncryptFilterName
    )
      throw Error('encrypted');
    return await work(doc);
  } finally {
    await task.destroy();
  }
}
async function render(
  doc: PDFDocumentProxy,
  index: number,
  dpi = 0,
  jpg = false,
  quality = 90,
) {
  const page = await doc.getPage(index);
  const view = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: dpi ? dpi / 72 : 280 / Math.max(view.width, view.height),
  });
  const w = Math.ceil(viewport.width),
    h = Math.ceil(viewport.height);
  if (!w || !h || w * h > bounds().pixels || Math.max(w, h) > 10000)
    throw Error('large');
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  try {
    await page.render({ canvas, viewport, background: 'white' }).promise;
    if (!dpi) return canvas.toDataURL('image/jpeg', 0.82);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error('large'))),
        jpg ? 'image/jpeg' : 'image/png',
        quality / 100,
      ),
    );
  } finally {
    canvas.width = canvas.height = 0;
    page.cleanup();
  }
}
export function previewPage(file: File, page: number) {
  return readPdf(file, async (doc) => {
    const view = (await doc.getPage(page)).getViewport({ scale: 1 });
    return (await render(
      doc,
      page,
      Math.min(144, (1440 * 72) / Math.max(view.width, view.height)),
      true,
    )) as Blob;
  });
}
export async function inspect(
  file: File,
  all: boolean,
  remaining: number,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  return readPdf(file, async (doc) => {
    const count = doc.numPages;
    if (!count || count > remaining) throw Error('limit');
    const thumbs: string[] = [];
    for (let page = 1; page <= (all ? count : 1); page++) {
      signal.throwIfAborted();
      if (all) progress(page + ' / ' + count);
      thumbs.push((await render(doc, page)) as string);
    }
    return { file, count, thumbs };
  });
}
export async function produce(
  id: number,
  items: Source[],
  sheets: Sheet[],
  groups: number[][],
  dpi: number,
  quality: number,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  const out: Product[] = [];
  let size = 0;
  function add(blob: Blob, name: string) {
    size += blob.size;
    if (size > bounds().total * 1e6) throw Error('large');
    out.push({ blob, name });
  }
  const number = (n: number) => String(n).padStart(3, '0');
  if (id >= 22) {
    const pages = groups.flat(),
      jpg = id === 22;
    await readPdf(items[0].file, async (doc) => {
      for (const page of pages) {
        signal.throwIfAborted();
        progress(out.length + 1 + ' / ' + pages.length);
        add(
          (await render(doc, page, dpi, jpg, quality)) as Blob,
          'page-' + number(page) + (jpg ? '.jpg' : '.png'),
        );
      }
    });
  } else {
    const { PDFDocument, degrees } = await import('pdf-lib');
    const load = async (s: Source) =>
      PDFDocument.load(await s.file.arrayBuffer());
    async function save(doc: Awaited<ReturnType<typeof load>>, name: string) {
      signal.throwIfAborted();
      add(
        new Blob([await doc.save()], { type: 'application/pdf' }),
        name + '.pdf',
      );
    }
    if (id === 19) {
      const dest = await PDFDocument.create();
      for (const [i, item] of items.entries()) {
        signal.throwIfAborted();
        progress(i + 1 + ' / ' + items.length);
        const src = await load(item);
        for (const page of await dest.copyPages(src, src.getPageIndices()))
          dest.addPage(page);
      }
      await save(dest, 'merged');
    } else {
      const src = await load(items[0]);
      const batches =
        id === 21
          ? [sheets]
          : groups.map((g) => g.map((page) => ({ page, angle: 0 })));
      for (const [i, batch] of batches.entries()) {
        signal.throwIfAborted();
        progress(i + 1 + ' / ' + batches.length);
        const dest = await PDFDocument.create();
        const pages = await dest.copyPages(
          src,
          batch.map((s) => s.page - 1),
        );
        pages.forEach((p, j) => {
          if (batch[j].angle)
            p.setRotation(
              degrees((p.getRotation().angle + batch[j].angle) % 360),
            );
          dest.addPage(p);
        });
        await save(dest, id === 21 ? 'organized' : 'part-' + number(i + 1));
      }
    }
  }
  return out;
}
export async function bundle(files: Product[]) {
  const { zipSync } = await import('fflate');
  const data: Record<string, Uint8Array> = {};
  for (const f of files)
    data[f.name] = new Uint8Array(await f.blob.arrayBuffer());
  return new Blob([zipSync(data, { level: 0 })], { type: 'application/zip' });
}
