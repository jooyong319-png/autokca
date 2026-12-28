import { tools, type Job, type Output } from './catalog';

export function guard(w: number, h: number) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    Math.max(w, h) > 10000 ||
    w * h > 24000000
  )
    throw Error('pixelLimit');
}
export async function inspect(file: File, id: number) {
  if (!file.size || file.size > 25000000) throw Error('fileLimit');
  const a = new DataView(await file.slice(0, 1048576).arrayBuffer());
  const tag = (i: number) => a.getUint32(i);
  let ext = '',
    w = 0,
    h = 0;
  if (a.byteLength < 24) throw Error('invalid');
  if (tag(0) === 0x89504e47 && tag(4) === 0x0d0a1a0a) {
    ext = 'PNG';
    w = tag(16);
    h = tag(20);
    for (let i = 8; i + 8 <= a.byteLength; i += 12 + tag(i)) {
      if (tag(i + 4) === 0x6163544c) throw Error('format');
      if (tag(i + 4) === 0x49444154) break;
    }
  } else if (
    tag(0) === 0x52494646 &&
    tag(8) === 0x57454250 &&
    a.byteLength >= 30
  ) {
    ext = 'WebP';
    if (tag(12) === 0x56503858) {
      if (a.getUint8(20) & 2) throw Error('format');
      w = (a.getUint32(24, true) & 0xffffff) + 1;
      h = (a.getUint32(26, true) >>> 8) + 1;
    } else if (tag(12) === 0x5650384c) {
      const size = a.getUint32(21, true);
      w = (size & 16383) + 1;
      h = ((size >>> 14) & 16383) + 1;
    } else {
      w = a.getUint16(26, true) & 16383;
      h = a.getUint16(28, true) & 16383;
    }
  } else if (a.getUint16(0) === 0xffd8) {
    ext = 'JPG';
    for (let i = 2; i + 9 < a.byteLength;) {
      if (a.getUint8(i) !== 255) break;
      if (a.getUint8(i + 1) === 255) {
        i++;
        continue;
      }
      if ([192, 193, 194].includes(a.getUint8(i + 1))) {
        w = a.getUint16(i + 7);
        h = a.getUint16(i + 5);
        break;
      }
      i += 2 + a.getUint16(i + 2);
    }
  }
  if (!ext || !tools[id].formats.includes(ext)) throw Error('format');
  guard(w, h);
  return ext.toLowerCase();
}

export async function render({ file, id, o }: Job): Promise<Output> {
  const src = await inspect(file, id);
  const ext = [1, 2, 7].includes(id) ? src : id === 4 ? 'png' : 'jpg';
  const mime = 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
  const image = await createImageBitmap(file).catch(() => {
    throw Error('invalid');
  });
  try {
    const { width: x, height: y } = image;
    let w = x,
      h = y;
    if (id === 7 || (id === 1 && o.mode === 'percent')) {
      const scale =
        id === 7 ? Math.min(1, o.edge / Math.max(x, y)) : o.percent / 100;
      if (scale <= 0) throw Error('positive');
      w = Math.max(1, Math.round(x * scale));
      h = Math.max(1, Math.round(y * scale));
    } else if (id === 0 || id === 1) {
      w =
        o.width || (o.height ? Math.max(1, Math.round((x * o.height) / y)) : x);
      h =
        o.height || (o.width ? Math.max(1, Math.round((y * o.width) / x)) : y);
    }
    guard(w, h);
    if (id === 0 && (!Number.isInteger(o.cap) || o.cap < 1 || o.cap > 25000))
      throw Error('kbLimit');
    if (
      ((id === 0 && src === 'jpg' && file.size <= o.cap * 1000) || id === 7) &&
      w === x &&
      h === y
    )
      return { blob: file, w, h, ext };
    const canvas =
      typeof OffscreenCanvas !== 'undefined' &&
      OffscreenCanvas.prototype.convertToBlob !== undefined
        ? new OffscreenCanvas(w, h)
        : Object.assign(document.createElement('canvas'), {
            width: w,
            height: h,
          });
    const c = canvas.getContext('2d') as
      CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    if (!c) throw Error('unsupported');
    if (ext === 'jpg') {
      c.fillStyle = o.bg;
      c.fillRect(0, 0, w, h);
    }
    const scale = (o.fit === 'pad' ? Math.min : Math.max)(w / x, h / y);
    c.imageSmoothingQuality = 'high';
    c.drawImage(
      image,
      (w - x * scale) / 2,
      (h - y * scale) / 2,
      x * scale,
      y * scale,
    );
    async function encode(quality: number) {
      const b =
        'convertToBlob' in canvas
          ? await canvas.convertToBlob({ type: mime, quality })
          : await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, mime, quality),
            );
      if (!b || b.type !== mime) throw Error('unsupported');
      return b;
    }
    if (id === 0) {
      let lo = 1,
        hi = 100,
        best: Blob | undefined;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2),
          b = await encode(mid / 100);
        if (b.size <= o.cap * 1000) {
          best = b;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      if (!best) throw Error('tooSmall');
      return { blob: best, w, h, ext };
    }
    return { blob: await encode(o.quality / 100), w, h, ext };
  } finally {
    image.close();
  }
}
