import {
  Input,
  BlobSource,
  Output,
  BufferTarget,
  Conversion,
  CanvasSource,
  Mp4OutputFormat,
  MP4,
  QTFF,
  WEBM,
  canEncodeVideo,
  canEncodeAudio,
  QUALITY_HIGH,
} from 'mediabunny';
import { read, check, compositor } from './frames';
import {
  dimensions,
  editSize,
  validClip,
  plan,
  type VideoEdit,
  limits,
  type VideoJob,
  type VideoMeta,
  type VideoReply,
} from './video';
const send = (m: VideoReply) => self.postMessage(m);
const open = (file: Blob) =>
  new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
async function metadata(input: ReturnType<typeof open>): Promise<VideoMeta> {
  const track = await input.getPrimaryVideoTrack();
  check(track);
  const [w, h, seconds, codec, audio] = await Promise.all([
    track.getDisplayWidth(),
    track.getDisplayHeight(),
    track.computeDuration(),
    track.getCodec(),
    input.getAudioTracks(),
  ]);
  check(w && h && seconds > 0 && Number.isFinite(seconds));
  check(codec, 'unsupported');
  return { w, h, seconds, codec, audio: audio.length, count: 0 };
}
async function run({ file, gif, mobile, settings }: VideoJob) {
  const cap = limits(mobile);
  check(file.size > 0);
  check(file.size <= (gif ? 25 : cap.mb) * 1e6, 'heavy');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  target.onwrite = (_, end) => check(end <= cap.mb * 1e6, 'heavy');
  let last = -1;
  const progress = (n: number) => {
    const percent = Math.min(99, Math.floor(n * 100));
    if (last !== percent) {
      send({ kind: 'progress', percent });
      last = percent;
    }
  };
  if (gif) {
    const { gif: reader, meta } = await read(file);
    check(meta.seconds <= cap.seconds, 'heavy');
    check(
      typeof VideoEncoder !== 'undefined' &&
        typeof OffscreenCanvas !== 'undefined',
      'unsupported',
    );
    if (!settings)
      return send({ kind: 'ready', meta: { ...meta, audio: 0, codec: 'gif' } });
    const { plays, background } = settings;
    check(
      Number.isInteger(plays) &&
        plays >= 1 &&
        plays <= 20 &&
        meta.seconds * plays <= cap.seconds,
      'heavy',
    );
    const { width, height } = dimensions(
      { ...meta, audio: 0, codec: 'gif' },
      Math.min(settings.height, cap.height),
    );
    check(
      width * height * meta.count * plays <= (mobile ? 300e6 : 900e6) &&
        meta.w * meta.h * meta.count * plays <= 1200e6,
      'heavy',
    );
    check(
      await canEncodeVideo('avc', { width, height, bitrate: QUALITY_HIGH }),
      'unsupported',
    );
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    check(ctx, 'unsupported');
    const source = new CanvasSource(canvas, {
      codec: 'avc',
      bitrate: QUALITY_HIGH,
    });
    output.addVideoTrack(source);
    await output.start();
    const rgb = parseInt(background.slice(1), 16);
    let ticks = 0;
    for (let k = 0; k < plays; k++) {
      const draw = compositor(reader, width, height);
      for (let i = 0; i < meta.count; i++) {
        const delay = reader.frameInfo(i).delay || 10;
        const rgba = draw(i, true)!;
        // Composite transparent pixels before encoding opaque H.264.

        for (let j = 3; j < rgba.length; j += 4) {
          const a = rgba[j] / 255;
          if (a === 1) continue;
          rgba[j - 3] = rgba[j - 3] * a + (rgb >> 16) * (1 - a);
          rgba[j - 2] = rgba[j - 2] * a + ((rgb >> 8) & 255) * (1 - a);
          rgba[j - 1] = rgba[j - 1] * a + (rgb & 255) * (1 - a);
          rgba[j] = 255;
        }
        ctx.putImageData(new ImageData(rgba, width, height), 0, 0);
        await source.add(ticks / 100, delay / 100);
        ticks += delay;
        progress((k * meta.count + i + 1) / (plays * meta.count));
      }
    }
    source.close();
    await output.finalize();
  } else {
    const input = open(file);
    try {
      const meta = await metadata(input);
      check(
        meta.seconds <= cap.seconds + 0.001 && meta.w * meta.h <= 3840 * 2160,
        'heavy',
      );
      if (!settings) return send({ kind: 'ready', meta });
      if (settings.edit)
        return await exportEdit(file, meta, settings.edit, mobile);
      // Copy H.264 packets when possible. Only decode other formats if the browser supports encoding.
      if (meta.codec !== 'avc') {
        check(
          meta.w * meta.h <= cap.height * Math.round((cap.height * 16) / 9),
          'heavy',
        );
        check(
          await canEncodeVideo('avc', { width: meta.w, height: meta.h }),
          'unsupported',
        );
      }
      const job = await Conversion.init({
        input,
        output,
        tracks: 'primary',
        video: { codec: 'avc' },
        audio: { discard: true },
        tags: {},
        showWarnings: false,
      });
      check(job.isValid && job.utilizedTracks.length === 1, 'unsupported');
      job.onProgress = progress;
      await job.execute();
    } finally {
      input.dispose();
    }
  }
  check(target.buffer?.byteLength, 'failed');
  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  const verify = open(blob);
  try {
    const meta = await metadata(verify);
    check(meta.audio === 0 && meta.codec === 'avc', 'failed');
    send({ kind: 'done', blob, meta });
  } finally {
    verify.dispose();
  }
}
self.onmessage = async ({ data }: { data: VideoJob }) => {
  try {
    await run(data);
  } catch (e) {
    const code = (e as Error).message;
    send({
      kind: 'error',
      code:
        code === 'noFit' ||
        code === 'audioError' ||
        code === 'heavy' ||
        code === 'unsupported' ||
        code === 'invalid'
          ? code
          : data.settings
            ? 'failed'
            : 'invalid',
    });
  }
};

async function exportEdit(
  file: File,
  meta: VideoMeta,
  edit: VideoEdit,
  mobile: boolean,
) {
  const cap = limits(mobile);
  const trim = edit.mode === 'trim';
  const compress = edit.mode === 'compress';
  const crop = edit.mode === 'crop' ? edit.crop : undefined;
  if (edit.mode === 'crop')
    check(
      crop &&
        [crop.left, crop.top, crop.width, crop.height].every(
          Number.isInteger,
        ) &&
        crop.left >= 0 &&
        crop.top >= 0 &&
        crop.width >= 2 &&
        crop.height >= 2 &&
        crop.left + crop.width <= meta.w &&
        crop.top + crop.height <= meta.h,
    );

  const keep = edit.audio && meta.audio > 0;
  const { start, end } = edit;
  const duration = trim ? end - start : meta.seconds;
  check(
    !trim ||
      (start >= 0 && end <= meta.seconds + 0.001 && validClip(start, end)),
  );
  const budget = plan(meta, edit, mobile, file.size);
  check(
    !compress ||
      (budget.maxBytes > 0 &&
        budget.maxBytes <= cap.mb * 1e6 &&
        budget.rate >= 32000),
    'noFit',
  );
  const audio = {
    numberOfChannels: 2,
    sampleRate: 48000,
    bitrate: budget.audioRate,
  };
  if (keep) check(await canEncodeAudio('aac', audio), 'audioError');
  let rate = budget.rate;
  const maxAttempts = compress ? 4 : 1;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const input = open(file);
    try {
      const target = new BufferTarget();
      const output = new Output({ format: new Mp4OutputFormat(), target });
      target.onwrite = (_, end) => check(end <= cap.mb * 1e6, 'heavy');
      const height = !compress
        ? cap.height
        : Math.max(
            144,
            Math.floor(
              budget.height *
                (edit.height ? 1 : [1, 0.85, 0.65, 0.5][attempt - 1]),
            ),
          );
      const size = editSize(meta, edit, height);
      const bitrate = compress ? rate : QUALITY_HIGH;
      check(await canEncodeVideo('avc', { ...size, bitrate }), 'unsupported');
      const job = await Conversion.init({
        input,
        output,
        tracks: 'primary',
        tags: {},
        showWarnings: false,
        trim: trim ? { start, end: Math.min(end, meta.seconds) } : undefined,
        copy: false,
        video: {
          codec: 'avc',
          ...size,
          ...(crop && { crop, allowTransformationMetadata: false }),
          fit: 'contain',
          bitrate,
          forceTranscode: true,
        },
        audio: keep
          ? { codec: 'aac', ...audio, forceTranscode: true }
          : { discard: true },
      });
      check(job.isValid, 'unsupported');
      check(
        job.utilizedTracks.length === (keep ? 2 : 1),
        keep ? 'audioError' : 'unsupported',
      );
      let last = -1;
      job.onProgress = (p) => {
        const percent = Math.min(99, Math.floor(p * 100));
        if (last !== percent) {
          send({ kind: 'progress', percent, attempt });
          last = percent;
        }
      };
      await job.execute();
      check(target.buffer?.byteLength, 'failed');
      const length = target.buffer.byteLength;
      if (compress && length > budget.maxBytes) {
        // Only the video budget can shrink when keeping AAC.
        const audioBytes = (budget.audioRate * duration) / 8;
        const next = Math.floor(
          (rate * 0.8 * (budget.maxBytes - audioBytes)) /
            Math.max(1, length - audioBytes),
        );
        if (rate === 32000 && edit.height) break;
        rate = Math.max(32000, next);
        continue;
      }
      const blob = new Blob([target.buffer], { type: 'video/mp4' });
      const verify = open(blob);
      try {
        const result = await metadata(verify);
        if (crop)
          check(result.w === size.width && result.h === size.height, 'failed');
        check(result.audio === (keep ? 1 : 0), 'audioError');
        check(
          result.codec === 'avc' && Math.abs(result.seconds - duration) <= 0.25,
          'failed',
        );
        send({ kind: 'done', blob, meta: result, attempt });
        return;
      } finally {
        verify.dispose();
      }
    } finally {
      input.dispose();
    }
  }
  throw Error('noFit');
}
