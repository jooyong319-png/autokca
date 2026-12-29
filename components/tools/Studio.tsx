'use client';
import { previewPage } from '@/lib/image/pdfTools';
import { remember } from './recent';
import Continue, { trackGif, type MediaProps } from './Continue';
import { localize, messages } from '@/lib/image/i18n';
import type { Lang } from '@/lib/image/locales';
import { useState, useEffect, useRef } from 'react';
import {
  ImagePlus,
  ShieldCheck,
  Download,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  X,
  Upload,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { tools, defaults, type Options } from '@/lib/image/catalog';
import { processOne, pdf, zip } from '@/lib/image/batch';
type Result = { blob: Blob; ext: string; info: string; failed: number[] };
function size(n: number, lang: Lang) {
  return n < 1000
    ? n + ' B'
    : n < 1000000
      ? Number((n / 1000).toFixed(3)).toLocaleString(lang) + ' KB'
      : (n / 1000000).toLocaleString(lang, { maximumFractionDigits: 2 }) +
        ' MB';
}
function useUrl(file?: Blob) {
  const [pair, set] = useState<{ file: Blob; url: string }>();
  useEffect(() => {
    if (!file) {
      set(undefined);
      return;
    }
    const u = URL.createObjectURL(file);
    set({ file, url: u });
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return pair && pair.file === file ? pair.url : undefined;
}
function PaperPreview({
  blob,
  count,
  lang,
}: {
  blob: Blob;
  count: number;
  lang: Lang;
}) {
  const [index, pick] = useState(0),
    [image, update] = useState<Blob>(),
    [failed, fail] = useState(false);
  const preview = useUrl(image),
    u = messages[lang].ui;
  useEffect(() => {
    let active = true;
    update(undefined);
    fail(false);
    previewPage(new File([blob], 'result.pdf'), index + 1)
      .then((b) => {
        if (active) update(b);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [blob, index]);
  return (
    <div className="paper">
      <div className="line">
        <strong>{u.preview}</strong>
        <span>
          {index + 1} / {count}
        </span>
      </div>
      <div className="preview">
        {preview ? (
          <img src={preview} alt={u.preview} />
        ) : failed ? (
          u.empty
        ) : (
          u.preparing
        )}
      </div>
      <div className="page-switch">
        <button
          disabled={!index}
          aria-label={u.up}
          onClick={() => pick(index - 1)}
        >
          ←
        </button>
        <button
          disabled={index + 1 >= count}
          aria-label={u.down}
          onClick={() => pick(index + 1)}
        >
          →
        </button>
      </div>
    </div>
  );
}
export default function Studio({
  id,
  home = false,
  incoming,
  consumed,
  onNext,
  lang,
}: MediaProps & {
  id: number;
  home?: boolean;
  lang: Lang;
}) {
  function event(id: number, name: string) {
    trackGif(name, tools[id].slug, lang);
  }
  const { ui: u, list, link } = localize(lang);
  function message(code: string) {
    const [k, n] = code.split(':');
    return (
      (Object.hasOwn(u, k) ? u[k as keyof typeof u] : u.invalid) +
      (k === 'badPage' ? ' ' + n : '') +
      (k === 'format' ? ' · ' + t.formats : '')
    );
  }
  const t = list[id],
    multi = id >= 6;
  const [files, setFiles] = useState<File[]>([]),
    [o, set] = useState(defaults);
  const [result, done] = useState<Result>(),
    [error, warn] = useState(''),
    [busy, status] = useState('');
  const [drag, hover] = useState(false),
    [original, compare] = useState(false),
    [retry, again] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    active = useRef<AbortController | null>(null);
  const source = useUrl(!multi ? files[0] : undefined),
    output = useUrl(result?.blob);
  function reset() {
    active.current?.abort();
    done(undefined);
    status('');
    warn('');
    compare(false);
  }
  function choose(list: File[], append = false) {
    if (!list.length) return;
    if (!multi && list[0].size > 25000000) {
      warn('fileLimit');
      return;
    }
    const next = append ? [...files, ...list] : list;
    if (
      next.length > (multi ? 24 : 1) ||
      next.reduce((s, f) => s + f.size, 0) > 80000000
    ) {
      warn(multi ? 'batchLimit' : 'fileLimit');
      return;
    }
    reset();
    setFiles(next);
    remember(id);
    event(id, 'file_selected');
  }
  function change(p: Partial<Options>) {
    reset();
    set({ ...o, ...p });
  }
  useEffect(() => {
    event(id, 'tool_view');
    if (incoming) {
      choose([incoming]);
      consumed?.();
    }
  }, [id]);
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (
        !input.current?.closest('.task[hidden]') &&
        e.clipboardData?.files.length
      )
        choose(Array.from(e.clipboardData.files), multi);
    }
    function leave(e: BeforeUnloadEvent) {
      if (
        !input.current?.closest('.task[hidden]') &&
        files.length &&
        !result &&
        !error
      ) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('paste', paste);
    window.addEventListener('beforeunload', leave);
    return () => {
      window.removeEventListener('paste', paste);
      window.removeEventListener('beforeunload', leave);
    };
  }, [files, result, error]);
  useEffect(() => {
    if (!files.length) return;
    const a = new AbortController(),
      signal = a.signal;
    active.current = a;
    status('preparing');
    const timeout = setTimeout(async () => {
      try {
        const progress = (n: number) =>
          !signal.aborted && status('processing:' + n + '/' + files.length);
        let r: Result;
        if (id === 6)
          r = {
            blob: await pdf(files, o, signal, progress),
            info: '',
            ext: 'pdf',
            failed: [],
          };
        else if (id === 7) {
          if (!Number.isInteger(o.edge) || o.edge < 1 || o.edge > 10000)
            throw Error('pixelLimit');
          const z = await zip(files, o, signal, progress);
          r = {
            ...z,
            info: '',
            ext: 'zip',
          };
        } else {
          status('processing');
          const out = await processOne({ file: files[0], id, o }, signal);
          r = { ...out, info: out.w + ' × ' + out.h + ' px', failed: [] };
        }
        if (signal.aborted) return;
        done(r);
        event(id, r.failed.length ? 'process_partial' : 'process_success');
      } catch (e) {
        if (!signal.aborted) {
          warn((e as Error).message);
          event(id, 'process_error');
        }
      } finally {
        if (!signal.aborted) status('');
      }
    }, 240);
    return () => {
      clearTimeout(timeout);
      a.abort();
    };
  }, [id, files, o, retry]);
  const picker = (
    <input
      ref={input}
      hidden
      type="file"
      multiple={multi}
      accept={t.formats
        .split(', ')
        .map((x) => (x === 'JPG' ? 'image/jpeg' : 'image/' + x.toLowerCase()))
        .join(',')}
      onChange={(e) => {
        choose(Array.from(e.target.files || []), multi);
        e.target.value = '';
      }}
    />
  );
  const button = (
    <button className="primary" onClick={() => input.current?.click()}>
      <ImagePlus size={20} />
      {multi ? u.many : u.choose}
    </button>
  );
  const fieldError =
    id === 0 && ['tooSmall', 'kbLimit'].includes(error)
      ? 'cap'
      : id === 6 && error === 'marginLimit'
        ? 'margin'
        : [0, 1, 7].includes(id) && error === 'pixelLimit'
          ? id === 7
            ? 'edge'
            : id === 1 && o.mode === 'percent'
              ? 'percent'
              : 'width'
          : null;
  function number(
    key: 'cap' | 'width' | 'height' | 'percent' | 'edge' | 'margin',
    label: string,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          aria-invalid={key === fieldError}
          aria-describedby={key === fieldError ? 'error-' + id : undefined}
          min={key === 'margin' ? 0 : 1}
          placeholder={u.Auto}
          value={o[key] || (key === 'margin' ? 0 : '')}
          onChange={(e) => {
            const n = Number(e.target.value);
            const other = key === 'width' ? 'height' : 'width';
            change({
              [key]: n,
              ...(o.lock && (key === 'width' || key === 'height')
                ? { [other]: 0 }
                : {}),
            });
          }}
        />
        {key === fieldError && (
          <span role="alert" id={'error-' + id}>
            {message(error)}
          </span>
        )}
      </label>
    );
  }
  function select(
    key: 'mode' | 'paper' | 'orientation' | 'fit',
    label: string,
    choices: string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={o[key]}
          onChange={(e) => change({ [key]: e.target.value })}
        >
          {choices.map((v) => (
            <option key={v} value={v}>
              {u[v as keyof typeof u] ?? v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function reorder(i: number, j: number) {
    const next = files.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    reset();
    setFiles(next);
  }
  const dragEvents = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      hover(true);
    },
    onDragLeave: () => hover(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      hover(false);
      choose(Array.from(e.dataTransfer.files), multi);
    },
  };
  if (!files.length)
    return (
      <section className={'hero ' + (drag ? 'drag' : '')} {...dragEvents}>
        {picker}
        <div>
          <span className="eyebrow">
            <ShieldCheck size={16} /> {u.device}
          </span>
          <h1>
            {home ? (
              <>
                {u.lead}
                <br />
                <em>{u.accent}</em>
              </>
            ) : (
              t.name
            )}
          </h1>
          <p>{home ? u.hero : t.intro}</p>
          {home && (
            <a className="sub" href={link('compress-image-to-kb')}>
              {u.how} <ArrowRight size={15} />
            </a>
          )}
        </div>
        <div className="drop">
          <div className="art" aria-hidden="true">
            <div />
            <div />
            <div>
              <svg viewBox="0 0 92 65">
                <rect width="92" height="65" rx="6" fill="#cbc6ff" />
                <circle cx="65" cy="18" r="8" fill="#fff1a0" />
                <path d="M0 51L32 16 76 65H0" fill="#806ee9" />
                <path d="M12 65L62 32 92 52V65" fill="#4535c0" />
              </svg>
            </div>
            <i>
              <Upload size={18} />
            </i>
          </div>
          <strong>
            {drag ? u.drop : home ? t.name : multi ? u.drags : u.drag}
          </strong>
          {button}
          <small>
            {u.paste} · {t.formats}
          </small>
          <small>
            {multi ? u.batch + ' · ' : ''}
            {u.limit}
          </small>
          {error && <p role="alert">{message(error)}</p>}
        </div>
      </section>
    );
  const filename = multi
    ? 'autokca'
    : files[0].name.replace(/\.[^.]+$/, '') + '-autokca';
  return (
    <section className={'studio ' + (drag ? 'drag' : '')} {...dragEvents}>
      {picker}
      <div className="line">
        <h1>{t.name}</h1>
        <button
          onClick={() => {
            if (!window.confirm(messages[lang].ux.confirm)) return;
            reset();
            setFiles([]);
            set(defaults);
          }}
        >
          <RotateCcw size={16} />
          {u.reset}
        </button>
      </div>
      <div className="work">
        <section className="panel">
          {!multi ? (
            <>
              <div className="preview">
                {source ? (
                  <img
                    src={original ? source : output || source}
                    alt={original || !result ? u.original : u.preview}
                  />
                ) : (
                  <span>{busy ? message(busy) : u.empty}</span>
                )}
              </div>
              <div className="line">
                <div className="file">
                  {files[0].name}
                  <small>
                    {u.original} · {size(files[0].size, lang)}
                  </small>
                </div>
                {result && (
                  <button
                    aria-pressed={original}
                    onClick={() => compare(!original)}
                  >
                    {original ? u.show : u.before}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="line">
                <strong>
                  {files.length} / 24 {u.images}
                </strong>
                <button onClick={() => input.current?.click()}>
                  + {u.add}
                </button>
              </div>
              {id === 6 && result && (
                <PaperPreview
                  blob={result.blob}
                  count={files.length}
                  lang={lang}
                />
              )}
              <ol>
                {files.map((f, i) => (
                  <li key={i}>
                    <div className="file">
                      {i + 1}. {f.name}
                      <small>
                        {result?.failed.includes(i)
                          ? u.bad
                          : size(f.size, lang)}
                      </small>
                    </div>
                    {id === 6 && (
                      <>
                        <button
                          aria-label={u.up + ' ' + (i + 1)}
                          disabled={!i}
                          onClick={() => reorder(i, i - 1)}
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          aria-label={u.down + ' ' + (i + 1)}
                          disabled={i === files.length - 1}
                          onClick={() => reorder(i, i + 1)}
                        >
                          <ArrowDown size={16} />
                        </button>
                      </>
                    )}
                    <button
                      aria-label={u.remove + ' ' + (i + 1)}
                      onClick={() => {
                        reset();
                        setFiles(files.filter((_, j) => j !== i));
                      }}
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
        <aside className="panel">
          <h2>{u.settings}</h2>
          {id === 0 && (
            <>
              {number('cap', u.cap)}
              <div className="presets">
                {[20, 50, 100, 200].map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === o.cap}
                    onClick={() => change({ cap: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <small>{u.unit}</small>
            </>
          )}
          {id === 1 && select('mode', u.resize, ['px', 'percent'])}
          {id === 1 && o.mode === 'percent' && number('percent', u.scale)}
          {(id === 0 || (id === 1 && o.mode === 'px')) && (
            <>
              <div className="pair">
                {number('width', u.width)}
                {number('height', u.height)}
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={o.lock}
                  onChange={() => change({ lock: !o.lock, height: 0 })}
                />
                {u.lock}
              </label>
              {!o.lock && select('fit', u.fit, ['crop', 'pad'])}
            </>
          )}
          {[2, 3, 5].includes(id) && (
            <label>
              {u.quality} · {o.quality}%
              <input
                type="range"
                min="1"
                max="100"
                value={o.quality}
                onChange={(e) => change({ quality: +e.target.value })}
              />
            </label>
          )}
          {[0, 3, 5].includes(id) && (
            <label className="line">
              {u.bg}
              <input
                type="color"
                value={o.bg}
                onChange={(e) => change({ bg: e.target.value })}
              />
            </label>
          )}
          {id === 4 && <p>{u.alpha}</p>}
          {id === 6 && (
            <>
              {select('paper', u.paper, ['A4', 'Fit'])}
              {o.paper === 'A4' &&
                select('orientation', u.orientation, [
                  'Auto',
                  'Portrait',
                  'Landscape',
                ])}
              {number('margin', u.margin)}
            </>
          )}
          {id === 7 && number('edge', u.edge)}
          <div aria-live="polite">
            {busy && (
              <div className="line job-status" role="status">
                {message(busy)} {busy.split(':')[1]}
                <button
                  onClick={() => {
                    reset();
                    warn('stopped');
                  }}
                >
                  {u.cancel}
                </button>
              </div>
            )}
            {error && !fieldError && (
              <div role="alert">
                {message(error)}{' '}
                <button
                  onClick={() => {
                    reset();
                    again(retry + 1);
                  }}
                >
                  {u.retry}
                </button>
              </div>
            )}
            {result && (
              <>
                <div className="success" role="status">
                  <b>{messages[lang].ux.ready}</b>
                  <strong>
                    <CheckCircle2 size={17} />
                    {size(result.blob.size, lang)} · {result.ext.toUpperCase()}
                  </strong>
                  {id === 6
                    ? u.pages + ' · ' + files.length
                    : id === 7
                      ? u.resized +
                        ' · ' +
                        (files.length - result.failed.length) +
                        '/' +
                        files.length
                      : result.info}
                  {id === 0 && (
                    <div>
                      {result.blob.size.toLocaleString(lang)} {u.within}
                    </div>
                  )}
                  {id === 2 && result.blob.size >= files[0].size && (
                    <div>{u.smaller}</div>
                  )}
                </div>
                {!!result.failed.length && (
                  <p>
                    {u.failed} · {result.failed.length}{' '}
                    <button
                      onClick={() => {
                        reset();
                        setFiles(
                          files.filter((_, i) => result.failed.includes(i)),
                        );
                      }}
                    >
                      {u.retryBad}
                    </button>
                  </p>
                )}

                {output && (
                  <a
                    className="primary"
                    download={filename + '.' + result.ext}
                    href={output}
                    onClick={() => event(id, 'download_click')}
                  >
                    <Download size={18} />
                    {u.download} {result.ext.toUpperCase()} ·{' '}
                    {size(result.blob.size, lang)}
                  </a>
                )}
              </>
            )}
          </div>
        </aside>
        {id === 6 && result && output && (
          <Continue blob={result.blob} id={id} lang={lang} onNext={onNext} />
        )}
      </div>
    </section>
  );
}
