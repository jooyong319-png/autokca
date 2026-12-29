'use client';
import { remember } from './recent';
import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  ImagePlus,
  RotateCcw,
  ShieldCheck,
  Play,
} from 'lucide-react';
import { localize, messages } from '@/lib/image/i18n';
import type { Lang } from '@/lib/image/locales';
import type { Meta, Result } from '@/lib/media/types';
import Continue, { type MediaProps, trackGif } from './Continue';
import { execute } from '@/lib/media/client';

function useBlob(blob?: Blob) {
  const [url, set] = useState('');
  useEffect(() => {
    if (!blob) {
      set('');
      return;
    }
    const value = URL.createObjectURL(blob);
    set(value);
    return () => URL.revokeObjectURL(value);
  }, [blob]);
  return url;
}
function bytes(n: number, lang: Lang) {
  if (n < 100000)
    return (
      (n / 1000).toLocaleString(lang, { maximumFractionDigits: 2 }) + ' KB'
    );
  return (
    (n / 1000000).toLocaleString(lang, { maximumFractionDigits: 3 }) + ' MB'
  );
}
export default function MediaStudio({
  id,
  lang,
  incoming,
  consumed,
  onNext,
}: MediaProps) {
  const { ui: u, list } = localize(lang),
    m = messages[lang].media,
    t = list[id];
  const movie = id === 8,
    resize = id === 10;
  const [file, setFile] = useState<File>(),
    [meta, setMeta] = useState<Meta>();
  const [result, setResult] = useState<Result>(),
    [error, setError] = useState('');
  const [mobile, setMobile] = useState(false),
    [drag, setDrag] = useState(false);
  const [start, from] = useState(0),
    [end, to] = useState(0),
    [width, setWidth] = useState(0),
    [percent, setPercent] = useState(false);
  const [fps, setFPS] = useState(12),
    [colors, setColors] = useState(128),
    [target, setTarget] = useState('');
  const [repeat, loop] = useState(-2),
    [busy, setBusy] = useState(false),
    [step, progress] = useState([1, 0]);
  const input = useRef<HTMLInputElement>(null),
    video = useRef<HTMLVideoElement>(null);
  const task = useRef<AbortController | null>(null),
    playing = useRef(false);
  const fileSize = useRef(0);
  const source = useBlob(file),
    output = useBlob(result?.blob);
  const limit = movie ? (mobile ? 50 : 200) : 25,
    maxSeconds = mobile ? 10 : 15;
  const maxWidth = movie ? (mobile ? 720 : 1280) : 4096;
  const w = percent ? Math.round(((meta?.w || 0) * width) / 100) : width;
  const h = meta ? Math.max(1, Math.round((w * meta.h) / meta.w)) : 0;
  const seconds = movie
    ? Math.round(100 * (end - start)) / 100
    : meta?.seconds || 0;
  const action = movie ? m.make : resize ? m.resize : m.compress;
  const bad =
    !Number.isInteger(w) ||
    w < 1 ||
    w > maxWidth ||
    width <= 0 ||
    h > 4096 ||
    seconds < 0.01 ||
    (movie &&
      (start < 0 || seconds > maxSeconds || end > (meta?.seconds ?? 0))) ||
    (!!target && (+target <= 0 || +target > 64));
  function track(name: string) {
    trackGif(name, t.slug, lang);
  }
  useEffect(() => {
    setMobile(matchMedia('(max-width:700px)').matches);
    track('tool_view');
    if (incoming) {
      void choose(incoming);
      consumed?.();
    }
    return () => task.current?.abort();
  }, []);
  function clear() {
    setResult(undefined);
    setError('');
  }
  function reset() {
    task.current?.abort();
    playing.current = false;
    video.current?.pause();
    setBusy(false);
    setFile(undefined);
    setMeta(undefined);
    clear();
  }
  function ready(v: Meta) {
    if (!v.w || !v.h || !Number.isFinite(v.seconds) || v.seconds < 0.01) {
      setError('invalid');
      return;
    }
    setMeta(v);
    from(0);
    to(Math.min(maxSeconds, v.seconds));
    setPercent(false);
    setWidth(
      Math.min(
        v.w,
        movie ? 640 : resize ? Math.max(1, Math.round(v.w / 2)) : 4096,
      ),
    );
    setFPS(mobile ? 12 : 15);
    setColors(resize ? 256 : 128);
    // Offer a smaller initial budget for compression. Clearing it preserves the chosen width.
    setTarget(
      id === 9 && fileSize.current >= 100000
        ? String(Math.floor((fileSize.current * 0.8) / 10000) / 100)
        : '',
    );
    loop(movie ? 0 : -2);
  }
  function fail(e: unknown) {
    const key = (e as Error)?.message;
    setError(['heavy', 'noFit', 'stopped'].includes(key) ? key : 'invalid');
    track('process_error');
  }
  async function choose(f?: File) {
    if (!f || busy) return;
    reset();
    if (!f.size || f.size > limit * 1000000) {
      setError('heavy');
      return;
    }
    fileSize.current = f.size;
    setFile(f);
    remember(id);
    track('file_selected');
    if (movie) return;
    const a = (task.current = new AbortController());
    try {
      const v = await execute({ inspect: f }, a.signal);
      if (!a.signal.aborted) ready(v);
    } catch (e) {
      if (!a.signal.aborted) fail(e);
    }
  }
  function seek(n: number, first: boolean) {
    if (!meta || busy) return;
    const time = Math.round(n * 100) / 100;
    if (first) from(time);
    else to(time);
    playing.current = false;
    if (video.current) {
      video.current.pause();
      video.current.currentTime = Math.min(meta.seconds, Math.max(0, time));
    }
    clear();
  }
  async function convert() {
    if (!file || !meta || bad || busy) return;
    clear();
    playing.current = false;
    video.current?.pause();
    setBusy(true);
    progress([1, 0]);
    const a = (task.current = new AbortController());
    try {
      const r = await execute(
        {
          file,
          meta,
          kind: movie ? 'video' : resize ? 'resize' : 'compress',
          options: {
            start,
            end,
            width: w,
            fps,
            colors,
            target: Number(target),
            repeat: repeat === -2 ? meta.loop : repeat,
          },
        },
        a.signal,
        video.current,
        (i, p) => progress([i, p]),
      );
      if (!a.signal.aborted) {
        setResult(r);
        track('process_success');
      }
    } catch (e) {
      if (!a.signal.aborted) fail(e);
    } finally {
      if (!a.signal.aborted) setBusy(false);
    }
  }
  const warning = error ? (
    <p role="alert">
      {error === 'stopped' ? u.stopped : m[error as keyof typeof m]}{' '}
      {error === 'heavy' && ' · ' + limit + ' MB'}
    </p>
  ) : null;
  return (
    <section
      className={'media ' + (drag ? 'drag' : '')}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        choose(e.dataTransfer.files[0]);
      }}
    >
      <input
        hidden
        type="file"
        ref={input}
        accept={
          movie ? 'video/mp4,video/webm,video/quicktime,.mov' : 'image/gif'
        }
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {!file ? (
        <div className="hero">
          <div>
            <span className="eyebrow">
              <ShieldCheck size={17} />
              {u.device}
            </span>
            <h1>{t.name}</h1>
            <p>{t.intro}</p>
            {movie && <small>{m.zero}</small>}
          </div>
          <div className="drop">
            <Film size={44} color="#5543dc" />
            <strong>{drag ? u.drop : t.formats}</strong>
            <button className="primary" onClick={() => input.current?.click()}>
              {movie ? <Film size={20} /> : <ImagePlus size={20} />}
              {movie ? m.chooseVideo : m.chooseGif}
            </button>
            <small>
              {limit} MB · {movie ? maxSeconds + ' s' : '500 ' + m.frames} ·{' '}
              {maxWidth} px
            </small>
            {warning}
          </div>
        </div>
      ) : (
        <>
          <div className="line">
            <h1>{t.name}</h1>
            <button
              onClick={() => {
                if (window.confirm(messages[lang].ux.confirm)) reset();
              }}
            >
              <RotateCcw size={16} />
              {u.reset}
            </button>
          </div>
          <div className="work">
            <section className="panel">
              <div className="preview">
                {movie && source && (
                  <video
                    key={source}
                    ref={video}
                    src={source}
                    muted
                    playsInline
                    controls={!busy}
                    preload="auto"
                    onError={() => setError('invalid')}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (
                        !Number.isFinite(v.duration) &&
                        v.duration === Infinity
                      ) {
                        v.currentTime = 1e10;
                        return;
                      }
                      ready({
                        w: v.videoWidth,
                        h: v.videoHeight,
                        count: 0,
                        seconds: Math.floor(v.duration * 100) / 100,
                        loop: 0,
                      });
                    }}
                    onDurationChange={(e) => {
                      const v = e.currentTarget;
                      if (
                        !meta &&
                        v.videoWidth &&
                        Number.isFinite(v.duration) &&
                        v.currentTime > v.duration - 0.05
                      ) {
                        v.currentTime = 0;
                        ready({
                          w: v.videoWidth,
                          h: v.videoHeight,
                          count: 0,
                          seconds: Math.floor(v.duration * 100) / 100,
                          loop: 0,
                        });
                      }
                    }}
                    onTimeUpdate={(e) => {
                      if (
                        playing.current &&
                        e.currentTarget.currentTime >= end
                      ) {
                        playing.current = false;
                        e.currentTarget.pause();
                      }
                    }}
                  />
                )}
                {!movie && meta && source && (
                  <img src={source} alt={u.original} />
                )}
                {!meta && !movie && (
                  <span>{error ? u.empty : u.preparing}</span>
                )}
              </div>
              <div className="file">
                {file.name}
                <small>
                  {bytes(file.size, lang)}{' '}
                  {meta &&
                    ' · ' +
                      meta.w +
                      ' × ' +
                      meta.h +
                      ' px · ' +
                      meta.seconds +
                      ' s'}
                </small>
              </div>
              {movie && meta && (
                <fieldset disabled={busy}>
                  {[true, false].map((first) => (
                    <div className="trim" key={String(first)}>
                      <label>
                        {first ? m.start : m.end}
                        <input
                          type="number"
                          min="0"
                          max={meta.seconds}
                          step="0.01"
                          value={first ? start : end}
                          onChange={(e) => seek(+e.target.value, first)}
                        />
                      </label>
                      <input
                        aria-label={first ? m.start : m.end}
                        type="range"
                        step="0.01"
                        min="0"
                        max={meta.seconds}
                        value={first ? start : end}
                        onChange={(e) => seek(+e.target.value, first)}
                      />
                    </div>
                  ))}
                  <div className="line">
                    <small>
                      {m.duration} · {seconds} / {maxSeconds} s
                    </small>
                    <button
                      disabled={bad}
                      onClick={() => {
                        const v = video.current!;
                        v.currentTime = start;
                        playing.current = true;
                        v.play().catch(fail);
                      }}
                    >
                      <Play size={15} />
                      {m.play}
                    </button>
                  </div>
                </fieldset>
              )}
              {result && output && (
                <div className="out">
                  <h2>{u.preview}</h2>
                  <div className="preview">
                    <img src={output} alt={u.preview} />
                  </div>
                </div>
              )}
            </section>
            <aside className="panel">
              <h2>{u.settings}</h2>
              {meta && (
                <>
                  <fieldset disabled={busy} onChange={clear}>
                    {!resize && (
                      <>
                        <label>
                          {m.target}
                          <input
                            type="number"
                            min="0.000001"
                            max="64"
                            step="any"
                            placeholder={m.auto}
                            value={target}
                            onChange={(e) => setTarget(e.target.value)}
                          />
                        </label>
                        <div className="presets">
                          {[1, 3, 5, 10].map((n) => (
                            <button
                              key={n}
                              aria-pressed={+target === n}
                              onClick={() => {
                                clear();
                                setTarget(
                                  target === String(n) ? '' : String(n),
                                );
                              }}
                            >
                              {n} MB
                            </button>
                          ))}
                        </div>
                        {target && <small>{m.adjust}</small>}
                      </>
                    )}
                    {resize && (
                      <label>
                        {u.resize}
                        <select
                          value={percent ? '%' : 'px'}
                          onChange={(e) => {
                            const pct = e.target.value === '%';
                            setPercent(pct);
                            setWidth(
                              pct ? 50 : Math.max(1, Math.round(meta.w / 2)),
                            );
                          }}
                        >
                          <option>px</option>
                          <option value="%">{u.percent}</option>
                        </select>
                      </label>
                    )}
                    <label>
                      {percent ? u.scale : u.width}
                      <input
                        type="number"
                        min={1}
                        value={width || ''}
                        onChange={(e) => setWidth(+e.target.value)}
                      />
                    </label>
                    <small>
                      {w} × {h} px · {u.lock}
                    </small>
                    {movie && (
                      <label>
                        FPS
                        <select
                          value={fps}
                          onChange={(e) => setFPS(+e.target.value)}
                        >
                          {[5, 8, 10, 12, 15, 20, 24].map((f) => (
                            <option key={f}>{f}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <details open={!movie && !resize}>
                      <summary>{m.advanced}</summary>
                      <label>
                        {m.colors}
                        <select
                          value={colors}
                          onChange={(e) => setColors(+e.target.value)}
                        >
                          {[16, 32, 64, 128, 256].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {m.loop}
                        <select
                          value={repeat}
                          onChange={(e) => loop(+e.target.value)}
                        >
                          {!movie && <option value={-2}>{m.keep}</option>}
                          <option value={0}>{m.forever}</option>
                          <option value={-1}>{m.once}</option>
                        </select>
                      </label>
                    </details>
                  </fieldset>
                  {bad && (
                    <p role="alert">
                      {m.range} · {maxWidth} px{' '}
                      {movie ? ' · ' + maxSeconds + ' s' : ''}{' '}
                      {!resize && ' · 64 MB'}
                    </p>
                  )}
                  {busy ? (
                    <div role="status" className="job-status">
                      <progress max={100} value={step[1]} />
                      <div className="line">
                        {m.attempt} {step[0]} · {step[1]}%
                        <button
                          onClick={() => {
                            task.current?.abort();
                            setBusy(false);
                            setError('stopped');
                          }}
                        >
                          {u.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    !result && (
                      <button
                        className="primary"
                        disabled={bad}
                        onClick={convert}
                      >
                        {action}
                      </button>
                    )
                  )}
                </>
              )}
              {warning}
              {result && output && (
                <>
                  <div className="success" role="status">
                    <b>{messages[lang].ux.ready}</b>
                    <strong>{bytes(result.blob.size, lang)} · GIF</strong>
                    {result.w} × {result.h} px · {result.seconds} s<br />
                    {m.frames} · {result.count} ·{' '}
                    {Number((result.count / result.seconds).toFixed(1))} FPS
                    {target && (
                      <div>
                        {result.blob.size.toLocaleString(lang)} {u.within}
                      </div>
                    )}
                  </div>
                  {id === 9 && result.blob.size >= file.size && (
                    <p>{m.larger}</p>
                  )}
                  <a
                    className="primary"
                    href={output}
                    download={file.name.replace(/\.[^.]*$/, '') + '-autokca.gif'}
                    onClick={() => track('download_click')}
                  >
                    <Download size={18} />
                    {u.download} GIF · {bytes(result.blob.size, lang)}
                  </a>
                </>
              )}
            </aside>
            {result && output && (
              <Continue
                blob={result.blob}
                id={id}
                lang={lang}
                onNext={onNext}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}
