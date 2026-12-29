import { useEffect, useRef, useState, type RefObject } from 'react';
import { Play, Pause } from 'lucide-react';
import { messages } from '@/lib/image/i18n';
import type { Lang } from '@/lib/image/locales';
import {
  editSize,
  validClip,
  minimumClipSeconds,
  limits,
  plan,
  type VideoMeta,
  type VideoEdit,
} from '@/lib/media/video';

type Props = {
  lang: Lang;
  meta: VideoMeta;
  edit: VideoEdit;
  change: (e: Partial<VideoEdit>) => void;
  busy: boolean;
  mobile: boolean;
  file: File;
};
export function ClipTimeline({
  src,
  meta,
  edit,
  change,
  busy,
  lang,
  player,
  canPreview,
}: Omit<Props, 'mobile' | 'file'> & {
  src: string;
  player: RefObject<HTMLVideoElement | null>;
  canPreview: boolean;
}) {
  const strip = useRef<HTMLCanvasElement>(null);
  const [playing, set] = useState(false);
  const { media: m, video: v } = messages[lang];
  const duration = meta.seconds;
  useEffect(() => {
    if (!src || !canPreview) return;
    const video = document.createElement('video'),
      canvas = strip.current!,
      ctx = canvas.getContext('2d');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    let i = 0;
    const seek = () => {
      video.currentTime = ((i + 0.5) * duration) / 8;
    };
    video.onloadedmetadata = seek;
    video.onseeked = () => {
      const scale = Math.max(120 / video.videoWidth, 80 / video.videoHeight);
      const w = 120 / scale,
        h = 80 / scale;
      ctx?.drawImage(
        video,
        (video.videoWidth - w) / 2,
        (video.videoHeight - h) / 2,
        w,
        h,
        i * 120,
        0,
        120,
        80,
      );
      if (++i < 8) seek();
    };
    video.src = src;
    return () => {
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.removeAttribute('src');
      video.load();
    };
  }, [src, duration, canPreview]);
  useEffect(() => {
    const p = player.current;
    if (!p || !playing) return;
    let frame = 0;
    const pause = () => set(false);
    const watch = () => {
      if (p.currentTime >= edit.end) {
        p.pause();
        set(false);
      } else frame = requestAnimationFrame(watch);
    };
    p.addEventListener('pause', pause);
    watch();
    return () => {
      cancelAnimationFrame(frame);
      p.removeEventListener('pause', pause);
    };
  }, [playing, player, edit.end]);
  useEffect(() => {
    if (busy || !canPreview) set(false);
  }, [busy, canPreview]);
  function move(first: boolean, n: number) {
    const p = player.current;
    set(false);
    p?.pause();
    const value = Math.min(
      Math.floor(duration * 1000) / 1000,
      Math.max(0, Math.round(n * 1000) / 1000),
    );
    if (p && p.readyState >= 1) p.currentTime = value;
    change(first ? { start: value } : { end: value });
  }
  const valid = validClip(edit.start, edit.end);
  return (
    <fieldset className="clip-box" disabled={busy}>
      <div className="line">
        <strong>
          {v.selection} · {+Math.max(0, edit.end - edit.start).toFixed(3)} s
        </strong>
        {canPreview && (
          <button
            disabled={!valid}
            onClick={() => {
              const p = player.current;
              if (!p) return;
              if (playing) {
                p.pause();
                set(false);
                return;
              }
              p.currentTime = edit.start;
              set(true);
              p.play().catch(() => set(false));
            }}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
            {playing ? v.stop : m.play}
          </button>
        )}
      </div>
      <div className="clip-strip">
        <canvas width={960} height={80} ref={strip} aria-hidden="true" />
        {valid && (
          <span
            style={{
              left: (edit.start / duration) * 100 + '%',
              right: (1 - edit.end / duration) * 100 + '%',
            }}
          />
        )}
        {[true, false].map((first) => (
          <input
            type="range"
            key={String(first)}
            aria-label={first ? m.start : m.end}
            min={0}
            max={duration}
            step="0.001"
            value={first ? edit.start : edit.end}
            onChange={(ev) =>
              move(
                first,
                first
                  ? Math.min(+ev.target.value, edit.end - minimumClipSeconds)
                  : Math.max(+ev.target.value, edit.start + minimumClipSeconds),
              )
            }
          />
        ))}
      </div>
      <div className="pair">
        {[true, false].map((first) => (
          <label key={String(first)}>
            {first ? m.start : m.end}
            <input
              type="number"
              min={0}
              max={duration}
              step="0.001"
              value={first ? edit.start : edit.end}
              onChange={(ev) => move(first, +ev.target.value)}
            />
          </label>
        ))}
      </div>
      {!valid && <p role="alert">{v.range}</p>}
    </fieldset>
  );
}
export function VideoOptions({
  lang,
  meta,
  edit,
  change,
  mobile,
  busy,
  file,
}: Props) {
  const { video: v, media: m } = messages[lang],
    cap = limits(mobile);
  const budget = plan(meta, edit, mobile, file.size);
  const compress = edit.mode === 'compress';
  const size = editSize(meta, edit, compress ? budget.height : cap.height);
  return (
    <fieldset className="video-options" disabled={busy}>
      {compress && (
        <>
          <label>
            {m.target}
            <input
              type="number"
              min=".001"
              max={cap.mb}
              step="any"
              value={Number.isNaN(edit.target) ? '' : edit.target}
              onChange={(ev) => change({ target: ev.target.valueAsNumber })}
            />
          </label>
          <div className="presets">
            {[5, 10, 25, 50].map((n) => (
              <button
                key={n}
                aria-pressed={edit.target === n}
                onClick={() => change({ target: n })}
              >
                {n} MB
              </button>
            ))}
          </div>
          <label>
            {v.resolution}
            <select
              value={edit.height}
              onChange={(ev) => change({ height: +ev.target.value })}
            >
              <option value={0}>{v.auto}</option>
              {[1080, 720, 480, 360]
                .filter((n) => n <= cap.height)
                .map((n) => (
                  <option value={n} key={n}>
                    {n}p
                  </option>
                ))}
            </select>
          </label>
          <details>
            <summary>{m.advanced}</summary>
            <label>
              {v.bitrate}
              <input
                type="number"
                min="32"
                max="12000"
                placeholder={v.auto}
                value={edit.bitrate || ''}
                onChange={(ev) => change({ bitrate: +ev.target.value })}
              />
            </label>
            {edit.bitrate !== 0 &&
              (edit.bitrate < 32 || edit.bitrate > 12000) && (
                <p role="alert">{v.badRate}</p>
              )}
          </details>
        </>
      )}
      {meta.audio > 0 ? (
        <label className="audio-option">
          <input
            type="checkbox"
            checked={edit.audio}
            onChange={(ev) => change({ audio: ev.target.checked })}
          />
          {v.keep}
        </label>
      ) : (
        <p>{v.none}</p>
      )}
      <div className="video-plan">
        {compress &&
          (!Number.isFinite(edit.target) ||
          edit.target > cap.mb ||
          edit.target < 0.001 ? (
            <p role="alert">
              {m.target} · 0.001 – {cap.mb}
            </p>
          ) : budget.rate < 32000 ? (
            <p role="alert">{v.noFit}</p>
          ) : (
            <>
              <strong>
                {v.estimate} ≈ {+(budget.estimate / 1e6).toFixed(3)} MB
              </strong>
              <span>
                {Math.round(budget.rate / 1000)} kbps · {size.width} ×{' '}
                {size.height} px
              </span>
              <small>{file.size <= budget.maxBytes ? v.fits : v.check}</small>
            </>
          ))}
        {!compress && (
          <>
            <strong>
              {m.duration} · {+Math.max(0, edit.end - edit.start).toFixed(3)} s
            </strong>
            <span>
              {edit.crop ? v.size : v.maxSize} · {size.width} × {size.height} px
            </span>
          </>
        )}
      </div>
    </fieldset>
  );
}
