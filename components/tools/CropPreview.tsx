import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import type { Lang } from '@/lib/image/locales';
import { messages } from '@/lib/image/i18n';
import copy from '@/lib/image/messages/crop.json';
import type { VideoEdit, VideoMeta, CropBox } from '@/lib/media/video';

const clamp = (n: number, max: number, min = 0) =>
  Math.max(min, Math.min(max, Math.round(n)));
const even = (n: number) => Math.floor(n / 2) * 2;
// H.264 requires even dimensions. Snap both axes to the same ratio unit.
function unit(ratio: number) {
  const h =
    ratio === 9 / 16 ? 32 : ratio === 16 / 9 ? 18 : ratio === 4 / 5 ? 10 : 2;
  return { w: h * ratio, h };
}
export function centered({ w, h }: VideoMeta, ratio = 0): CropBox {
  const step = unit(ratio);
  const scale = ratio ? Math.floor(Math.min(w / step.w, h / step.h)) : 0;
  const width = ratio ? scale * step.w : even(w);
  const height = ratio ? scale * step.h : even(h);
  return {
    width,
    height,
    left: Math.floor((w - width) / 2),
    top: Math.floor((h - height) / 2),
  };
}
export default function CropPreview({
  src,
  meta,
  edit,
  change,
  lang,
  busy,
  failed,
}: {
  src: string;
  meta: VideoMeta;
  edit: VideoEdit;
  change: (patch: Partial<VideoEdit>) => void;
  lang: Lang;
  busy: boolean;
  failed: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (busy) video.current?.pause();
  }, [busy]);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    corner: string;
    box: CropBox;
  } | null>(null);
  const [playing, play] = useState(false),
    [time, seek] = useState(0);
  const c = copy[lang],
    u = messages[lang].ui;
  const { w, h } = meta,
    box = edit.crop!,
    ratio = edit.ratio ?? 0;
  const { width, height, left, top } = box;
  function select(r: number) {
    change({ ratio: r, crop: centered(meta, r) });
  }
  function update(part: Partial<CropBox>) {
    const b = { ...box, ...part };
    b.left = clamp(b.left, w - b.width);
    b.top = clamp(b.top, h - b.height);
    change({ crop: b });
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || busy || d.id !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - d.x) * w) / rect.width,
      dy = ((e.clientY - d.y) * h) / rect.height;
    const b = d.box;
    if (!d.corner) {
      update({ left: b.left + dx, top: b.top + dy });
      return;
    }
    const west = d.corner.includes('w'),
      north = d.corner.includes('n');
    const x = west ? b.left + b.width : b.left,
      y = north ? b.top + b.height : b.top;
    const maxW = west ? x : w - x,
      maxH = north ? y : h - y;
    let nextW = b.width + (west ? -dx : dx),
      nextH = b.height + (north ? -dy : dy);
    if (ratio) {
      const proposed = (nextW * ratio + nextH) / (ratio * ratio + 1);
      const step = unit(ratio);
      const limit = Math.floor(Math.min(maxW / step.w, maxH / step.h));
      const count = clamp(
        proposed / step.h,
        limit,
        Math.min(limit, Math.ceil(16 / Math.min(step.w, step.h))),
      );
      nextH = count * step.h;
      nextW = count * step.w;
    }
    const width = ratio ? nextW : even(clamp(nextW, maxW, Math.min(16, maxW))),
      height = ratio ? nextH : even(clamp(nextH, maxH, Math.min(16, maxH)));
    update({
      width,
      height,
      left: west ? x - width : x,
      top: north ? y - height : y,
    });
  }
  function slider(
    label: string,
    value: number,
    max: number,
    onChange: (n: number) => void,
    min = 0,
    step = 1,
  ) {
    return (
      <label>
        {label}
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          value={value}
          step={step}
          disabled={min >= max}
          onChange={(e) => onChange(+e.target.value)}
        />
        <span>{value} px</span>
      </label>
    );
  }
  const full = centered(meta, ratio);
  return (
    <fieldset className="crop-controls" disabled={busy}>
      <div className="crop-screen">
        <div
          className="crop-frame"
          style={{
            aspectRatio: w + '/' + h,
            width: 'min(100%, ' + (48 * w) / h + 'vh)',
          }}
          onPointerDown={(e) => {
            if (busy || !e.isPrimary || e.button !== 0) return;
            video.current?.pause();
            const corner = (e.target as HTMLElement).dataset.corner || '';
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              id: e.pointerId,
              corner,
              box,
            };
          }}
          onPointerMove={move}
          onLostPointerCapture={() => (drag.current = null)}
        >
          <video
            ref={video}
            src={src}
            playsInline
            preload="auto"
            onError={failed}
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
          />
          <div
            className="crop-box"
            style={{
              left: (left / w) * 100 + '%',
              top: (top / h) * 100 + '%',
              width: (width / w) * 100 + '%',
              height: (height / h) * 100 + '%',
            }}
          >
            {['nw', 'ne', 'sw', 'se'].map((corner) => (
              <i key={corner} data-corner={corner} />
            ))}
          </div>
        </div>
      </div>
      <div className="crop-play">
        <button
          type="button"
          aria-label={playing ? c.pause : c.play}
          onClick={() => {
            const v = video.current!;
            if (v.paused) void v.play().catch(failed);
            else v.pause();
          }}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <input
          aria-label={c.time}
          type="range"
          min={0}
          max={meta.seconds}
          step="0.01"
          value={time}
          onChange={(e) => {
            const v = video.current!;
            v.pause();
            v.currentTime = +e.target.value;
            seek(v.currentTime);
          }}
        />
        <span>{time.toFixed(1)} s</span>
      </div>
      <div className="crop-presets" role="group" aria-label={c.ratio}>
        {['', '1:1', '9:16', '16:9', '4:5'].map((label) => {
          const [a, b] = label.split(':').map(Number);
          const r = label ? a / b : 0;
          return (
            <button
              key={label}
              disabled={!!r && !centered(meta, r).width}
              aria-pressed={ratio === r}
              onClick={() => (r ? select(r) : change({ ratio: 0 }))}
            >
              {label || c.free}
            </button>
          );
        })}
        <button aria-label={c.reset} title={c.reset} onClick={() => select(0)}>
          <RotateCcw size={16} />
        </button>
      </div>
      <p>{c.hint}</p>
      {ratio ? (
        slider(
          c.size,
          width,
          full.width,
          (n) =>
            update({
              width: n,
              height: Math.min(full.height, even(n / ratio)),
            }),
          Math.min(Math.ceil(32 / unit(ratio).w) * unit(ratio).w, full.width),
          unit(ratio).w,
        )
      ) : (
        <>
          {slider(
            u.width,
            width,
            even(w),
            (n) => update({ width: n }),
            Math.min(16, even(w)),
            2,
          )}
          {slider(
            u.height,
            height,
            even(h),
            (n) => update({ height: n }),
            Math.min(16, even(h)),
            2,
          )}
        </>
      )}
      {slider(c.x, left, w - width, (n) => update({ left: n }))}
      {slider(c.y, top, h - height, (n) => update({ top: n }))}
    </fieldset>
  );
}
