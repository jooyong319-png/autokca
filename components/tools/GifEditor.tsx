'use client';
import { remember } from './recent';
import { useEffect, useState, useRef } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ImagePlus,
  ShieldCheck,
  Film,
  Download,
  RotateCcw,
  X,
  Pause,
  Play,
} from 'lucide-react';
import { messages, localize } from '@/lib/image/i18n';
import type { EditJob } from '@/lib/media/editing';
import Continue, { trackGif, type MediaProps } from './Continue';

type Frame = { url: string; ms: number; file?: File; w: number; h: number };
type Output = { blob: Blob; url: string; w: number; h: number };
function size(n: number) {
  return n < 1000000
    ? +(n / 1000).toFixed(2) + ' KB'
    : +(n / 1e6).toFixed(2) + ' MB';
}
function Preview({
  frames,
  start,
  end,
  times,
  playing,
}: {
  frames: Frame[];
  start: number;
  end: number;
  times: number[];
  playing: boolean;
}) {
  const [i, set] = useState(start);
  const current = i >= start && i <= end ? i : start;
  const ms = times[current] * 10;
  useEffect(() => {
    if (!playing || start === end || !Number.isFinite(ms) || ms <= 0) return;
    const timer = setTimeout(
      () => set(current === end ? start : current + 1),
      Math.max(ms, 10),
    );
    return () => clearTimeout(timer);
  }, [start, end, current, playing, ms]);
  return <img src={frames[current].url} alt="" />;
}
export default function GifEditor({
  id,
  lang,
  incoming,
  consumed,
  onNext,
}: MediaProps) {
  const { list, ui: u } = localize(lang),
    { edit: e, media: m } = messages[lang],
    t = list[id];
  const maker = id === 11,
    cut = id === 12,
    speed = id === 13,
    split = id === 14;
  const [hydrated, setHydrated] = useState(false);
  const [frames, update] = useState<Frame[]>([]),
    [source, setSource] = useState<File>();
  const [first, from] = useState(0),
    [last, to] = useState(0),
    [selected, pick] = useState(0);
  const [width, resize] = useState(640),
    [repeat, loop] = useState(0),
    [target, limit] = useState(''),
    [rate, setRate] = useState(1);
  const [format, as] = useState<'png' | 'jpg'>('png'),
    [playing, play] = useState(true);
  const [error, warn] = useState(''),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [result, show] = useState<Output>();
  const input = useRef<HTMLInputElement>(null),
    worker = useRef<Worker | null>(null),
    generation = useRef(0),
    urls = useRef(new Set<string>());
  function url(blob: Blob) {
    const u = URL.createObjectURL(blob);
    urls.current.add(u);
    return u;
  }
  function release(u: string) {
    URL.revokeObjectURL(u);
    urls.current.delete(u);
  }
  function clear() {
    if (result) release(result.url);
    show(undefined);
    warn('');
  }
  function stop() {
    generation.current++;
    worker.current?.terminate();
    worker.current = null;
  }
  function reset() {
    stop();
    urls.current.forEach(release);
    update([]);
    setSource(undefined);
    clear();
    from(0);
    to(0);
    pick(0);
    setBusy(false);
    setRate(1);
    limit('');
    loop(0);
    play(true);
    as('png');
  }
  function track(name: string) {
    trackGif(name, t.slug, lang);
  }
  const count = frames.length,
    end = cut ? last : count - 1;
  const ticks = frames.map((f) =>
    speed ? Math.max(2, Math.round(f.ms / 10 / rate)) : Math.round(f.ms / 10),
  );
  const duration = ticks.slice(first, end + 1).reduce((a, b) => a + b, 0) / 100;
  const original = frames.reduce((a, f) => a + f.ms, 0) / 1000;
  const bytes =
    source?.size ?? frames.reduce((a, f) => a + (f.file?.size ?? 0), 0);
  const w = maker ? width : frames[0]?.w || 0,
    ratio = count ? frames[0].h / frames[0].w : 1,
    h = Math.max(1, Math.round(w * ratio));
  const bad = maker
    ? count < 2 ||
      !Number.isInteger(w) ||
      w < 1 ||
      w > 4096 ||
      h > 4096 ||
      !Number.isInteger(repeat) ||
      repeat < -1 ||
      repeat > 65535 ||
      frames.some((f) => f.ms < 20 || f.ms > 60000 || f.ms % 10 !== 0) ||
      (!!target && (+target <= 0 || +target > 64))
    : speed
      ? rate < 0.25 || rate > 4 || ticks.some((v) => v > 65535)
      : false;
  function fail(code: string) {
    warn(['noFit', 'heavy'].includes(code) ? code : 'invalid');
    setBusy(false);
    stop();
    track('process_error');
  }
  function run(inspect?: File, index = -1) {
    clear();
    setProgress(0);
    setBusy(true);
    try {
      const task = (worker.current = new Worker(
        new URL('../../lib/media/edit.worker.ts', import.meta.url),
      ));
      task.onerror = () => {
        if (task === worker.current) fail('invalid');
      };
      task.onmessage = ({ data: d }) => {
        if (task !== worker.current) return;
        if (d.error) return fail(d.error);
        if (d.progress !== undefined) {
          setProgress(d.progress);
          return;
        }
        stop();
        setBusy(false);
        if (d.kind === 'inspect') {
          frames.forEach((f) => release(f.url));
          from(0);
          pick(0);
          play(true);
          update(
            d.frames.map((blob: Blob, i: number) => ({
              url: url(blob),
              ms: d.ticks[i] * 10,
              w: d.w,
              h: d.h,
            })),
          );
          to(d.frames.length - 1);
          setSource(inspect);
          return;
        }
        track('process_success');
        if (d.kind === 'single') {
          const a = document.createElement('a');
          a.download = 'frame-' + (index + 1) + '.' + format;
          a.href = url(d.blob);
          a.click();
          setTimeout(() => release(a.href), 30000);
          track('download_click');
          return;
        }
        show({ ...d, url: url(d.blob) });
      };
      const job: EditJob = {
        mode: inspect
          ? 'inspect'
          : maker
            ? 'maker'
            : cut
              ? 'cut'
              : speed
                ? 'speed'
                : 'split',
        files: inspect
          ? [inspect]
          : source
            ? [source]
            : frames.map((f) => f.file!),
        width: w,
        ratio,
        repeat,
        target: +target,
        first,
        last: end,
        delays: ticks,
        format,
        index,
      };
      task.postMessage(job);
    } catch {
      fail('invalid');
    }
  }
  async function choose(files: File[]) {
    if (!files.length || busy) return;
    clear();
    remember(id);
    track('file_selected');
    if (!maker) {
      if (files.length !== 1 || files[0].size > 25e6) return fail('heavy');
      run(files[0]);
      return;
    }
    if (
      count + files.length > 80 ||
      bytes + files.reduce((a, f) => a + f.size, 0) > 50e6
    )
      return fail('heavy');
    const batch = ++generation.current,
      added: Frame[] = [];
    setBusy(true);
    setProgress(0);
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
          throw Error();
        const pic = await createImageBitmap(file);
        try {
          if (batch !== generation.current) throw Error('stopped');
          if (pic.width * pic.height > 24e6) throw Error('heavy');
          const scale = Math.min(1, 480 / Math.max(pic.width, pic.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(pic.width * scale));
          c.height = Math.max(1, Math.round(pic.height * scale));
          c.getContext('2d')!.drawImage(pic, 0, 0, c.width, c.height);
          const thumb = await new Promise<Blob>((resolve, reject) =>
            c.toBlob((b) => (b ? resolve(b) : reject())),
          );
          if (batch !== generation.current) throw Error('stopped');
          added.push({
            file,
            url: url(thumb),
            w: pic.width,
            h: pic.height,
            ms: 500,
          });
          setProgress(Math.round((added.length / files.length) * 100));
        } finally {
          pic.close();
        }
      }
      if (!count) resize(Math.min(640, added[0].w));
      update([...frames, ...added]);
      setBusy(false);
    } catch (err) {
      added.forEach((f) => release(f.url));
      if (batch === generation.current) fail((err as Error).message);
    }
  }
  useEffect(() => {
    setHydrated(true);
    track('tool_view');
    if (incoming) {
      void choose([incoming]);
      consumed?.();
    }
    return () => {
      stop();
      urls.current.forEach(release);
    };
  }, []);
  function move(i: number, j: number) {
    if (
      !Number.isInteger(i) ||
      i >= count ||
      busy ||
      i === j ||
      i < 0 ||
      j < 0 ||
      j >= count
    )
      return;
    const copy = [...frames];
    copy.splice(j, 0, ...copy.splice(i, 1));
    update(copy);
    clear();
  }
  const status = (
    <>
      {busy && (
        <div role="status" className="job-status">
          {u.processing} {progress}%<progress max={100} value={progress} />
          <button
            onClick={() => {
              stop();
              setBusy(false);
              warn('stopped');
            }}
          >
            {u.cancel}
          </button>
        </div>
      )}
      {error && (
        <p role="alert">
          {error === 'stopped'
            ? u.stopped
            : error === 'heavy'
              ? m.heavy
              : error === 'noFit'
                ? m.noFit
                : maker
                  ? e.invalid
                  : m.invalid}
        </p>
      )}
    </>
  );
  return (
    <section
      className="media editor"
      onDragOver={(ev) => ev.preventDefault()}
      onDrop={(ev) => {
        ev.preventDefault();
        void choose(Array.from(ev.dataTransfer.files));
      }}
    >
      <input
        hidden
        ref={input}
        type="file"
        multiple={maker}
        accept={maker ? 'image/jpeg,image/png,image/webp' : 'image/gif'}
        onChange={(ev) => {
          void choose(Array.from(ev.target.files ?? []));
          ev.target.value = '';
        }}
      />
      {!count ? (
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
            <Film size={44} color="#5543dc" />
            <strong>{t.formats}</strong>
            <button
              disabled={busy || !hydrated}
              className="primary"
              onClick={() => input.current?.click()}
            >
              <ImagePlus size={20} />
              {maker ? u.many : m.chooseGif}
            </button>
            <small>
              {maker
                ? '50 MB · 2–80 ' + u.images
                : '25 MB · ' + m.frames + ' 500'}
            </small>
            {status}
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
              <div className="line">
                <strong>{result && !split ? e.result : e.preview}</strong>
                {!split && !result && (
                  <button onClick={() => play(!playing)}>
                    {playing ? <Pause size={16} /> : <Play size={16} />}
                    {playing ? e.pause : e.play}
                  </button>
                )}
              </div>
              <div
                className="preview"
                style={{
                  aspectRatio: String(Math.max(0.8, Math.min(2, w / h))),
                }}
              >
                {result && !split ? (
                  <img src={result.url} alt={e.result} />
                ) : (
                  <Preview
                    key={first + '-' + end + '-' + selected}
                    frames={frames}
                    start={split ? selected : first}
                    end={end}
                    times={ticks}
                    playing={playing && !split}
                  />
                )}
              </div>
              <p>
                {u.original} · {size(bytes)} · {m.frames} {count} · {original} s
              </p>
              <fieldset disabled={busy}>
                {maker ? (
                  <>
                    <div className="line">
                      <strong>{m.frames}</strong>
                      <button onClick={() => input.current?.click()}>
                        {u.add}
                      </button>
                    </div>
                    <small>{e.sort}</small>
                    <div className="photo-rows">
                      {frames.map((f, i) => (
                        <div
                          key={f.url}
                          draggable
                          onDragStart={(ev) =>
                            ev.dataTransfer.setData(
                              'application/x-autokca',
                              String(i),
                            )
                          }
                          onDrop={(ev) => {
                            const v = ev.dataTransfer.getData(
                              'application/x-autokca',
                            );
                            if (v) {
                              ev.preventDefault();
                              ev.stopPropagation();
                              move(+v, i);
                            }
                          }}
                        >
                          <img
                            src={f.url}
                            draggable={false}
                            alt={String(i + 1)}
                          />
                          <label>
                            {e.delay}
                            <input
                              type="number"
                              min={20}
                              max={60000}
                              step={10}
                              value={f.ms || ''}
                              onChange={(ev) => {
                                clear();
                                update(
                                  frames.map((a, j) =>
                                    i === j
                                      ? { ...a, ms: +ev.target.value }
                                      : a,
                                  ),
                                );
                              }}
                            />
                          </label>
                          <button
                            aria-label={u.up + ' ' + (i + 1)}
                            disabled={!i}
                            onClick={() => move(i, i - 1)}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            aria-label={u.down + ' ' + (i + 1)}
                            disabled={i === count - 1}
                            onClick={() => move(i, i + 1)}
                          >
                            <ArrowDown size={16} />
                          </button>
                          <button
                            aria-label={u.remove + ' ' + (i + 1)}
                            onClick={() => {
                              if (count === 1) return reset();
                              clear();
                              release(f.url);
                              update(frames.filter((a) => a !== f));
                            }}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="strip">
                      {frames.map((f, i) => (
                        <button
                          key={f.url}
                          aria-label={e.frame + ' ' + (i + 1)}
                          aria-pressed={
                            split ? i === selected : i >= first && i <= end
                          }
                          onClick={() => {
                            if (split) pick(i);
                            else if (cut) {
                              clear();
                              if (
                                i <= first ||
                                (i < end &&
                                  Math.abs(i - first) <= Math.abs(i - end))
                              )
                                from(i);
                              else to(i);
                            }
                          }}
                          disabled={speed}
                        >
                          <img src={f.url} alt="" />
                          {i + 1}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </fieldset>
            </section>

            <aside className="panel">
              <strong>{u.settings}</strong>
              <fieldset disabled={busy} onChange={clear}>
                {maker && (
                  <>
                    <label>
                      {u.width}
                      <input
                        type="number"
                        min={1}
                        max={4096}
                        value={width || ''}
                        onChange={(ev) => resize(+ev.target.value)}
                      />
                    </label>
                    <label>
                      {m.loop}
                      <select
                        value={repeat > 0 ? 1 : repeat}
                        onChange={(ev) => loop(+ev.target.value)}
                      >
                        <option value={0}>{m.forever}</option>
                        <option value={-1}>{m.once}</option>
                        <option value={1}>{e.repeat}</option>
                      </select>
                    </label>
                    {repeat > 0 && (
                      <label>
                        {e.repeat}
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          value={repeat}
                          onChange={(ev) => loop(Math.max(1, +ev.target.value))}
                        />
                      </label>
                    )}
                    <label>
                      {m.target}
                      <input
                        type="number"
                        min={0.001}
                        max={64}
                        step="any"
                        placeholder={m.auto}
                        value={target}
                        onChange={(ev) => limit(ev.target.value)}
                      />
                    </label>
                    {target && <small>{e.reduce}</small>}
                  </>
                )}
                {cut &&
                  [true, false].map((a) => {
                    const name = a ? e.first : e.last;
                    const min = a ? 1 : first + 1,
                      max = a ? end + 1 : count;
                    const change = (v: number) => {
                      if (v >= min && v <= max && Number.isInteger(v))
                        (a ? from : to)(v - 1);
                    };
                    return (
                      <div key={name}>
                        <label>
                          {name}
                          <input
                            type="number"
                            value={(a ? first : end) + 1}
                            min={min}
                            max={max}
                            onChange={(ev) => change(+ev.target.value)}
                          />
                        </label>
                        <input
                          aria-label={name}
                          type="range"
                          min={min}
                          max={max}
                          value={(a ? first : end) + 1}
                          onChange={(ev) => change(+ev.target.value)}
                        />
                      </div>
                    );
                  })}
                {speed && (
                  <>
                    <label>
                      {e.speed} (×)
                      <input
                        type="number"
                        min=".25"
                        max="4"
                        step=".01"
                        value={rate || ''}
                        onChange={(ev) => setRate(+ev.target.value)}
                      />
                    </label>
                    <div className="presets">
                      {[0.5, 1, 1.5, 2].map((v) => (
                        <button
                          key={v}
                          aria-pressed={rate === v}
                          onClick={() => {
                            clear();
                            setRate(v);
                          }}
                        >
                          {v}×
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {split && (
                  <>
                    <p>{e.split}</p>
                    <div className="presets">
                      {(['png', 'jpg'] as const).map((v) => (
                        <button
                          key={v}
                          aria-pressed={format === v}
                          onClick={() => {
                            clear();
                            as(v);
                          }}
                        >
                          {v.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <button
                      className="save-frame"
                      onClick={() => run(undefined, selected)}
                    >
                      <Download size={16} />
                      {e.save} · {selected + 1}
                    </button>
                  </>
                )}
              </fieldset>
              {!split && (
                <p>
                  {m.duration} · {speed && original + ' s → '}
                  {Number.isFinite(duration) ? duration : '–'} s<br />
                  {w} × {h} px · {m.frames} {end - first + 1}
                </p>
              )}
              {bad && (
                <p role="alert">
                  {maker && count < 2
                    ? e.min
                    : speed
                      ? e.speed + ' · 0.25× – 4×'
                      : maker &&
                          frames.some(
                            (f) => f.ms < 20 || f.ms > 60000 || f.ms % 10 !== 0,
                          )
                        ? e.delay + ' · 20 – 60000 (Δ10)'
                        : m.range}
                </p>
              )}
              {!busy && !result && (
                <button
                  className="primary"
                  disabled={bad}
                  onClick={() => run()}
                >
                  {split ? e.extract + ' · ZIP' : maker ? m.make : t.name}
                </button>
              )}
              {status}
              {result && (
                <>
                  <div className="success" role="status">
                    <b>{messages[lang].ux.ready}</b>
                    {e.result} · {size(result.blob.size)}
                    {!split && ' · ' + result.w + ' × ' + result.h + ' px'}
                  </div>
                  <a
                    className="primary"
                    download={t.slug + (split ? '.zip' : '.gif')}
                    href={result.url}
                    onClick={() => track('download_click')}
                  >
                    <Download size={18} />
                    {u.download} {split ? 'ZIP' : 'GIF'}
                  </a>
                </>
              )}
            </aside>
            {result && !split && (
              <Continue {...{ lang, id, onNext }} blob={result.blob} />
            )}
          </div>
        </>
      )}
    </section>
  );
}
