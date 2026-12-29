'use client';
import { remember } from './recent';
import { useState, useEffect, useRef } from 'react';
import {
  Crop,
  FileVideo,
  VolumeX,
  Scissors,
  ChevronsDownUp,
  Download,
  RotateCcw,
  ShieldCheck,
  ImagePlus,
} from 'lucide-react';
import { localize, messages } from '@/lib/image/i18n';
import {
  dimensions,
  initialTarget,
  validClip,
  plan,
  type VideoEdit,
  limits,
  type VideoReply,
  type VideoMeta,
  type VideoJob,
} from '@/lib/media/video';
import CropPreview, { centered } from './CropPreview';
import cropCopy from '@/lib/image/messages/crop.json';
import Continue, { type MediaProps } from './Continue';
import { VideoOptions, ClipTimeline } from './VideoOptions';
function useUrl(file?: Blob) {
  const [src, set] = useState('');
  useEffect(() => {
    if (!file) {
      set('');
      return;
    }
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return src;
}
function bytes(n: number) {
  return n < 1e6
    ? +(n / 1000).toFixed(2) + ' KB'
    : +(n / 1e6).toFixed(2) + ' MB';
}
type Issue = Extract<VideoReply, { kind: 'error' }>['code'] | 'stopped';
export default function VideoStudio({
  id,
  lang,
  incoming,
  consumed,
  onNext,
}: MediaProps) {
  const { ui: u, list } = localize(lang),
    { video: v, media: m, edit: e } = messages[lang],
    t = list[id],
    gif = id === 15,
    compress = id === 17,
    trim = id === 18,
    crop = id === 24,
    editing = compress || trim || crop;
  const [attempt, pass] = useState(1);
  const [edit, setEdit] = useState<VideoEdit>({
    mode: crop ? 'crop' : trim ? 'trim' : 'compress',
    start: 0,
    end: 0,
    target: 10,
    height: 0,
    audio: true,
    bitrate: 0,
  });
  function change(patch: Partial<VideoEdit>) {
    clear();
    setEdit((prev) => ({ ...prev, ...patch }));
  }
  const Icon = crop
    ? Crop
    : trim
      ? Scissors
      : compress
        ? ChevronsDownUp
        : VolumeX;
  const [mobile, setMobile] = useState<boolean>();
  const [file, setFile] = useState<File>(),
    [meta, inspect] = useState<VideoMeta>(),
    [result, finish] = useState<Extract<VideoReply, { kind: 'done' }>>();
  const [busy, working] = useState(false),
    [pct, progress] = useState(0),
    [error, warn] = useState<Issue>(),
    [drag, hover] = useState(false);
  const [plays, repeat] = useState(1),
    [height, resize] = useState(720),
    [background, paint] = useState('#ffffff');
  const [original, compare] = useState(false),
    [previewError, unavailable] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    task = useRef<Worker | null>(null),
    player = useRef<HTMLVideoElement>(null);
  const cap = limits(!!mobile),
    maxMB = gif ? 25 : cap.mb;
  const source = useUrl(meta ? file : undefined),
    output = useUrl(result?.blob);
  const showOutput = !!result && !original;
  const size = meta ? dimensions(meta, height) : null;
  const invalid = crop
    ? !source ||
      !edit.crop ||
      previewError ||
      edit.crop.width < 2 ||
      edit.crop.height < 2
    : trim
      ? !validClip(edit.start, edit.end)
      : compress
        ? !Number.isFinite(edit.target) ||
          edit.target < 0.001 ||
          edit.target > cap.mb ||
          (edit.bitrate !== 0 && (edit.bitrate < 32 || edit.bitrate > 12000)) ||
          !!(file && meta && plan(meta, edit, !!mobile, file.size).rate < 32000)
        : !Number.isInteger(plays) ||
          plays < 1 ||
          plays > 20 ||
          (!!meta && meta.seconds * plays > cap.seconds + 0.001);
  const silent = id === 16 && meta?.audio === 0;
  function event(name: string, values: Record<string, string | number> = {}) {
    (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.(
      'event',
      name,
      { tool_id: t.slug, language: lang, ...values },
    );
  }
  function stop() {
    task.current?.terminate();
    task.current = null;
    working(false);
  }
  function clear() {
    warn(undefined);
    finish(undefined);
    compare(false);
  }
  function reset() {
    stop();
    clear();
    setFile(undefined);
    inspect(undefined);
    repeat(1);
    resize(cap.height);
    paint('#ffffff');
    unavailable(false);
  }
  function run(f: File, convert: boolean, small = !!mobile) {
    const started = performance.now();
    const stage = convert ? 'export' : 'inspect';
    const elapsed = () => Math.round(performance.now() - started);
    const fail = (code: Issue) => {
      stop();
      warn(code);
      event('process_error', {
        stage,
        error_code: code,
        processing_ms: elapsed(),
      });
    };
    clear();
    progress(0);
    pass(1);
    working(true);
    player.current?.pause();
    if (!convert) {
      setFile(f);
      inspect(undefined);
      unavailable(false);
      repeat(1);
      resize(limits(small).height);
      remember(id);
      event('file_selected', { input_method: incoming ? 'chain' : 'manual' });
    }
    try {
      const worker = (task.current = new Worker(
        new URL('../../lib/media/video.worker.ts', import.meta.url),
      ));
      worker.onerror = () => {
        if (task.current === worker) fail('failed');
      };
      worker.onmessage = ({ data: d }: { data: VideoReply }) => {
        if (task.current !== worker) return;
        if (d.kind === 'progress') {
          progress(d.percent);
          pass(d.attempt ?? 1);
          return;
        }
        if (d.kind === 'error') {
          fail(d.code);
          return;
        }
        stop();
        if (d.kind === 'ready') {
          inspect(d.meta);
          if (editing)
            setEdit({
              mode: crop ? 'crop' : trim ? 'trim' : 'compress',
              ...(crop && { crop: centered(d.meta, 1), ratio: 1 }),
              start: 0,
              end: Math.floor(d.meta.seconds * 1000) / 1000,
              target: initialTarget(d.meta, f.size),
              height: 0,
              audio: d.meta.audio > 0,
              bitrate: 0,
            });
          event('video_input_checked', {
            video_codec: d.meta.codec,
            audio_present: Number(d.meta.audio > 0),
          });
        } else {
          finish(d);
          event('process_success', {
            processing_ms: elapsed(),
            video_codec: d.meta.codec,
            attempts: d.attempt ?? 1,
            audio_present: Number(d.meta.audio > 0),
          });
        }
      };
      const job: VideoJob = {
        file: f,
        gif,
        mobile: small,
        settings: convert
          ? { height, plays, background, edit: editing ? edit : undefined }
          : undefined,
      };
      if (convert)
        event(
          'process_start',
          editing
            ? {
                keep_audio: Number(edit.audio),
                resolution: edit.height || 'auto',
              }
            : {},
        );
      worker.postMessage(job);
    } catch {
      fail('failed');
    }
  }
  useEffect(() => {
    const small = matchMedia('(max-width:700px)').matches;
    setMobile(small);
    resize(limits(small).height);
    event('tool_view', {
      webcodecs_available: Number(typeof VideoEncoder !== 'undefined'),
    });
    if (incoming) {
      run(incoming, false, small);
      consumed?.();
    }
    return () => {
      task.current?.terminate();
      task.current = null;
    };
  }, []);
  const status = (
    <>
      {busy && (
        <div className="video-status job-status" role="status">
          {meta
            ? (compress ? m.attempt + ' ' + attempt + '/4 · ' : '') +
              v.processing +
              ' · ' +
              pct +
              '%'
            : v.checking}
          <progress max={100} value={meta ? pct : undefined} />
          <button
            onClick={() => {
              stop();
              warn('stopped');
              event('process_cancel');
            }}
          >
            {u.cancel}
          </button>
        </div>
      )}
      {error && (
        <p role="alert">{error === 'stopped' ? u.stopped : v[error]}</p>
      )}
    </>
  );
  const chooser = (
    <button
      className="primary"
      disabled={busy || mobile === undefined}
      onClick={() => input.current?.click()}
    >
      {gif ? <ImagePlus size={19} /> : <FileVideo size={19} />}
      {gif ? m.chooseGif : m.chooseVideo}
    </button>
  );
  const note = (
    <small>
      {maxMB} MB · {cap.seconds} s ·{' '}
      {editing
        ? 'MP4 · ' + cap.height + 'p'
        : gif
          ? m.frames + ' · 500'
          : 'H.264 · ' + v.max + ' 4K'}
    </small>
  );
  return (
    <section
      className={'media video-studio ' + (drag ? 'drag' : '')}
      onDragOver={(ev) => {
        ev.preventDefault();
        hover(true);
      }}
      onDragLeave={() => hover(false)}
      onDrop={(ev) => {
        ev.preventDefault();
        hover(false);
        const f = ev.dataTransfer.files[0];
        if (!busy && f) run(f, false);
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept={
          gif
            ? 'image/gif,.gif'
            : 'video/mp4,video/quicktime,video/webm,.mov,.mp4,.webm'
        }
        onChange={(ev) => {
          const f = ev.target.files?.[0];
          if (f && !busy) run(f, false);
          ev.target.value = '';
        }}
      />
      {!file || !meta ? (
        <div className="hero">
          <div>
            <span className="eyebrow">
              <ShieldCheck size={17} />
              {u.device}
            </span>
            <h1>{t.name}</h1>
            <p>{t.intro}</p>
          </div>
          <div className="drop">
            {gif ? (
              <FileVideo size={44} color="#5543dc" />
            ) : (
              <Icon size={44} color="#5543dc" />
            )}
            <strong>{drag ? u.drop : t.formats}</strong>
            {chooser}
            {note}
            {status}
          </div>
        </div>
      ) : (
        <>
          <div className="line">
            <h1>{t.name}</h1>
            <button
              onClick={() => {
                if (!window.confirm(messages[lang].ux.confirm)) return;
                if (busy) event('process_cancel');
                reset();
              }}
            >
              <RotateCcw size={16} />
              {u.reset}
            </button>
          </div>
          <div className="work">
            <section className="panel">
              {result ? (
                <div className="presets">
                  {[true, false].map((before) => (
                    <button
                      key={String(before)}
                      aria-pressed={original === before}
                      onClick={() => compare(before)}
                    >
                      {before ? u.original : e.result}
                    </button>
                  ))}
                </div>
              ) : (
                <strong>{u.original}</strong>
              )}
              {crop && !showOutput && !previewError && source && edit.crop ? (
                <CropPreview
                  key={source}
                  src={source}
                  lang={lang}
                  meta={meta}
                  edit={edit}
                  change={change}
                  busy={busy}
                  failed={() => unavailable(true)}
                />
              ) : (
                <div
                  className="preview"
                  style={
                    gif && !showOutput
                      ? { backgroundColor: background, backgroundImage: 'none' }
                      : undefined
                  }
                >
                  {showOutput ? (
                    output && (
                      <video
                        key={output}
                        src={output}
                        controls
                        playsInline
                        preload="auto"
                      />
                    )
                  ) : gif ? (
                    source && <img src={source} alt={u.original} />
                  ) : previewError ? (
                    <p>{v.preview}</p>
                  ) : (
                    source && (
                      <video
                        ref={player}
                        key={source}
                        src={source}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() => unavailable(true)}
                      />
                    )
                  )}
                </div>
              )}
              {trim && !showOutput && (
                <ClipTimeline
                  src={source}
                  player={player}
                  meta={meta}
                  edit={edit}
                  change={change}
                  busy={busy}
                  lang={lang}
                  canPreview={!previewError}
                />
              )}
              <div className="video-facts">
                <strong>
                  {showOutput ? e.result : u.original} ·{' '}
                  {bytes(showOutput ? result.blob.size : file.size)}
                </strong>
                {showOutput ? result.meta.w : meta.w} ×{' '}
                {showOutput ? result.meta.h : meta.h} px ·{' '}
                {+(showOutput ? result.meta.seconds : meta.seconds).toFixed(3)}{' '}
                s
                <span>
                  {showOutput
                    ? result.meta.audio
                      ? v.sound
                      : v.none
                    : gif
                      ? m.frames + ' · ' + meta.count
                      : v.tracks + ' · ' + meta.audio}
                </span>
              </div>
            </section>
            <aside className="panel">
              <strong>{gif || editing ? u.settings : t.name}</strong>
              {editing ? (
                <VideoOptions
                  lang={lang}
                  file={file}
                  mobile={!!mobile}
                  meta={meta}
                  busy={busy}
                  edit={edit}
                  change={change}
                />
              ) : gif && size ? (
                <fieldset disabled={busy} onChange={clear}>
                  <label>
                    {v.plays}
                    <input
                      type="number"
                      min="1"
                      max="20"
                      step="1"
                      value={plays || ''}
                      onChange={(ev) => repeat(+ev.target.value)}
                    />
                  </label>
                  <label>
                    {v.resolution}
                    <select
                      value={height}
                      onChange={(ev) => resize(+ev.target.value)}
                    >
                      {[1080, 720, 480, 360]
                        .filter((n) => n <= cap.height)
                        .map((n) => (
                          <option value={n} key={n}>
                            {n}p
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="video-color">
                    {u.bg}
                    <input
                      type="color"
                      value={background}
                      onChange={(ev) => paint(ev.target.value)}
                    />
                  </label>
                  <p>
                    {v.size} · {size.width} × {size.height} px
                    <br />
                    {m.duration} · {+(meta.seconds * plays).toFixed(3)} s
                  </p>
                  {invalid && (
                    <p role="alert">
                      {v.plays} · 1–20 · {v.max} {cap.seconds} s
                    </p>
                  )}
                </fieldset>
              ) : (
                <p>{silent ? v.silent : t.tip}</p>
              )}
              {status}
              {silent
                ? chooser
                : !busy &&
                  !result && (
                    <button
                      disabled={invalid}
                      className="primary"
                      onClick={() => run(file, true)}
                    >
                      {crop
                        ? cropCopy[lang].save
                        : trim
                          ? v.trim
                          : compress
                            ? v.compress
                            : gif
                              ? v.convert
                              : v.mute}
                    </button>
                  )}
              {result && output && (
                <>
                  <div className="success" role="status">
                    <b>{messages[lang].ux.ready}</b>
                    <strong>
                      {bytes(file.size)} → {bytes(result.blob.size)}
                    </strong>
                    {result.meta.audio ? v.sound : v.none} · MP4
                    {compress && (
                      <div>
                        {result.blob.size.toLocaleString(lang)} {u.within}
                      </div>
                    )}
                  </div>
                  <a
                    className="primary"
                    download={t.slug + '.mp4'}
                    href={output}
                    onClick={() => event('download_click')}
                  >
                    <Download size={18} />
                    {u.download} MP4
                  </a>
                </>
              )}
            </aside>
            {result && output && (
              <Continue
                id={id}
                lang={lang}
                onNext={onNext}
                blob={result.blob}
                hasAudio={!!result.meta.audio}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}
