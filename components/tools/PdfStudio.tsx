'use client';
import { remember } from './recent';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  X,
  Download,
  Upload,
  RotateCw,
  Undo2,
} from 'lucide-react';
import { localize, messages } from '@/lib/image/i18n';
import {
  bounds,
  previewPage,
  inspect,
  produce,
  ranges,
  bundle,
  type Source,
  type Sheet,
  type Product,
} from '@/lib/image/pdfTools';
import Continue, { trackGif, type MediaProps } from './Continue';

function bytes(n: number) {
  return n < 1000
    ? n + ' B'
    : n < 1e6
      ? (n / 1000).toFixed(1) + ' KB'
      : (n / 1e6).toFixed(2) + ' MB';
}
function useBlob(blob?: Blob) {
  const [url, set] = useState('');
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return blob ? url : '';
}
function download(file: Product) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file.blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export default function PdfStudio({
  id,
  lang,
  incoming,
  consumed,
  onNext,
}: MediaProps) {
  const { ui: u, list } = localize(lang),
    t = list[id],
    m = messages[lang].pdf;
  const ux = messages[lang].ux;
  const [position, setPosition] = useState('');
  const [zoom, setZoom] = useState<number>();
  const [large, setLarge] = useState<Blob>();
  const enlarged = useBlob(large);
  const dialog = useRef<HTMLDialogElement>(null);
  const merge = id === 19,
    split = id === 20,
    organize = id === 21,
    image = id >= 22;
  const [items, setItems] = useState<Source[]>([]),
    [pages, setPages] = useState<Sheet[]>([]),
    [history, saveHistory] = useState<Sheet[][]>([]),
    [selection, select] = useState<number[]>([]);
  const [text, setText] = useState(''),
    [mode, setMode] = useState('range'),
    [step, setStep] = useState('2'),
    [dpi, setDpi] = useState(150),
    [quality, setQuality] = useState(90);
  const [results, setResults] = useState<Product[]>([]),
    [current, pick] = useState(0);
  const [busy, setBusy] = useState(false),
    [progress, report] = useState(''),
    [error, warn] = useState<keyof typeof m>(),
    [limits, setLimits] = useState<ReturnType<typeof bounds>>();
  const input = useRef<HTMLInputElement>(null),
    active = useRef<AbortController | null>(null),
    drag = useRef(-1),
    resultBox = useRef<HTMLDivElement>(null);
  const count = items.reduce((n, f) => n + f.count, 0),
    total = items.reduce((n, f) => n + f.file.size, 0);
  const groups = ranges(
    text,
    count,
    mode === 'range' ? undefined : mode === 'each' ? 1 : Number(step),
  );
  const amount = split ? groups.length : image ? groups.flat().length : 1;
  const output = results[current],
    preview = useBlob(image ? output?.blob : undefined);
  function track(name: string) {
    trackGif(name, t.slug, lang);
  }
  function invalidate() {
    setResults([]);
    pick(0);
    warn(undefined);
  }
  useEffect(() => {
    if (zoom === undefined) return;
    let valid = true;
    dialog.current?.showModal();
    previewPage(items[0].file, pages[zoom].page)
      .then((blob) => {
        if (valid) setLarge(blob);
      })
      .catch(() => {
        if (valid) {
          dialog.current?.close();
          warn('bad');
        }
      });
    return () => {
      valid = false;
    };
  }, [zoom, items, pages]);
  function reset() {
    setPosition('');
    setZoom(undefined);
    setLarge(undefined);
    invalidate();
    setItems([]);
    setPages([]);
    saveHistory([]);
    select([]);
    setMode('range');
    setStep('2');
  }
  async function job(run: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = (active.current = new AbortController());
    setBusy(true);
    warn(undefined);
    report('');
    try {
      await run(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) {
        const message = e instanceof Error ? e.message : '';
        warn(
          /password|encrypt/i.test(message) ||
            (e instanceof Error && e.name === 'PasswordException')
            ? 'encrypted'
            : message === 'limit'
              ? 'limit'
              : message === 'large'
                ? 'large'
                : 'bad',
        );
        track('process_error');
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }
  function choose(files: File[]) {
    if (!files.length) return;
    void job(async (signal) => {
      const b = bounds();
      if (
        files.length + items.length > (merge ? b.files : 1) ||
        files.some((f) => !f.size || f.size > b.mb * 1e6) ||
        files.reduce((n, f) => n + f.size, total) > b.total * 1e6
      )
        throw Error('limit');
      const next = [...items];
      let remaining = b.pages - count;
      for (const [i, f] of files.entries()) {
        report(i + 1 + ' / ' + files.length);
        const item = await inspect(f, organize, remaining, signal, report);
        signal.throwIfAborted();
        remaining -= item.count;
        next.push(item);
      }
      invalidate();
      setItems(next);
      if (!merge) {
        const n = next[0].count;
        setText(n === 1 ? '1' : '1-' + n);
        setStep(String(Math.min(2, n)));
        setPages(
          Array.from({ length: n }, (_, i) => ({ page: i + 1, angle: 0 })),
        );
      }
      remember(id);
      track('file_selected');
    });
  }
  useEffect(() => {
    setLimits(bounds());
    const timer = setTimeout(() => {
      track('tool_view');
      if (incoming) {
        choose([incoming]);
        consumed?.();
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      active.current?.abort();
    };
  }, []);
  function edit(next: Sheet[]) {
    if (next.length > bounds().pages) {
      warn('limit');
      return;
    }
    invalidate();
    saveHistory([...history.slice(-29), pages]);
    setPages(next);
    select([]);
  }
  function move(from: number, to: number) {
    if (from < 0 || from === to) return;
    function swap<T>(arr: T[]) {
      const copy = arr.slice();
      copy.splice(to, 0, ...copy.splice(from, 1));
      return copy;
    }
    if (organize) edit(swap(pages));
    else {
      invalidate();
      setItems(swap(items));
    }
  }
  function arrows(index: number, length: number) {
    return (
      <div className="pdf-row">
        <button
          aria-label={u.up}
          disabled={!index}
          onClick={() => move(index, index - 1)}
        >
          <ArrowUp size={18} />
        </button>
        <button
          aria-label={u.down}
          disabled={index === length - 1}
          onClick={() => move(index, index + 1)}
        >
          <ArrowDown size={18} />
        </button>
        {merge && (
          <button
            aria-label={u.remove}
            onClick={() => {
              invalidate();
              setItems(items.filter((_, i) => index !== i));
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
    );
  }
  function draggable(index: number) {
    return {
      draggable: !busy,
      onDragStart: (e: React.DragEvent) => {
        drag.current = index;
        e.dataTransfer.setData('text/plain', String(index));
      },
      onDragEnd: () => (drag.current = -1),
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        if (!busy && drag.current >= 0) move(drag.current, index);
        drag.current = -1;
      },
    };
  }
  function run() {
    invalidate();
    void job(async (signal) => {
      track('process_start');
      const products = await produce(
        id,
        items,
        pages,
        groups,
        dpi,
        quality,
        signal,
        report,
      );
      signal.throwIfAborted();
      setResults(products);
      track('process_success');
      requestAnimationFrame(() =>
        resultBox.current?.scrollIntoView({ block: 'nearest' }),
      );
    });
  }
  const limit =
    limits &&
    [
      m.per + ' ' + limits.mb + ' MB',
      merge ? m.files + ' ≤ ' + limits.files : '',
      merge ? m.total + ' ' + limits.total + ' MB' : '',
      u.pages + ' ≤ ' + limits.pages,
    ]
      .filter(Boolean)
      .join(' · ');
  const uploader = (
    <div
      className="drop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        choose(Array.from(e.dataTransfer.files));
      }}
    >
      <button className="primary" onClick={() => input.current?.click()}>
        <Upload size={18} />
        {items.length ? u.add : m.choose}
      </button>
      <small>
        {u.drop} · {limit}
      </small>
    </div>
  );
  return (
    <section className="media pdf-work">
      <input
        hidden
        type="file"
        ref={input}
        accept="application/pdf,.pdf"
        multiple={merge}
        onChange={(e) => {
          choose(Array.from(e.target.files || []));
          e.target.value = '';
        }}
      />
      <fieldset disabled={busy}>
        <div className={items.length ? 'pdf-top' : 'hero'}>
          <div>
            <span className="eyebrow">
              <ShieldCheck size={17} />
              {u.device}
            </span>
            <h1>{t.name}</h1>
            <p>{t.summary}</p>
          </div>
          {items.length ? (
            <button
              onClick={() => {
                if (window.confirm(messages[lang].ux.confirm)) reset();
              }}
            >
              {u.reset}
            </button>
          ) : (
            uploader
          )}
        </div>
        {!!items.length && (
          <div className="pdf-layout">
            <div className="pdf-main">
              {!organize &&
                items.map(({ file, count, thumbs }, i) => (
                  <div
                    className="pdf-source"
                    key={i}
                    {...(merge ? draggable(i) : {})}
                  >
                    <img src={thumbs[0]} alt="" draggable={false} />
                    <div>
                      <strong>
                        {i + 1}. {file.name}
                      </strong>
                      <small>
                        {u.pages} · {count}　{bytes(file.size)}
                      </small>
                      {merge && arrows(i, items.length)}
                    </div>
                  </div>
                ))}
              {merge && uploader}
              {organize && (
                <>
                  <p>{m.move}</p>
                  <div className="page-toolbar">
                    <div className="page-count">
                      {u.pages} · {pages.length}{' '}
                      <span>
                        {m.selected} · {selection.length}
                      </span>
                    </div>
                    <div className="pdf-row">
                      <button
                        onClick={() =>
                          select(
                            selection.length === pages.length
                              ? []
                              : pages.map((_, i) => i),
                          )
                        }
                      >
                        {selection.length === pages.length ? m.clear : m.select}
                      </button>
                      <button
                        onClick={() =>
                          edit(
                            pages.map((p) => ({
                              ...p,
                              angle: (p.angle + 90) % 360,
                            })),
                          )
                        }
                      >
                        <RotateCw size={16} />
                        {m.rotateAll}
                      </button>
                      <button
                        disabled={!history.length}
                        onClick={() => {
                          invalidate();
                          setPages(history[history.length - 1]);
                          saveHistory(history.slice(0, -1));
                          select([]);
                        }}
                      >
                        <Undo2 size={16} />
                        {m.undo}
                      </button>
                    </div>
                    <div className="pdf-row pdf-actions">
                      <button
                        disabled={!selection.length}
                        onClick={() =>
                          edit(
                            pages.map((p, i) =>
                              selection.includes(i)
                                ? { ...p, angle: (p.angle + 90) % 360 }
                                : p,
                            ),
                          )
                        }
                      >
                        {m.rotate}
                      </button>
                      <button
                        disabled={!selection.length}
                        onClick={() =>
                          edit(
                            pages.flatMap((p, i) =>
                              selection.includes(i) ? [p, { ...p }] : [p],
                            ),
                          )
                        }
                      >
                        {m.duplicate}
                      </button>
                      <button
                        disabled={
                          !selection.length || selection.length === pages.length
                        }
                        onClick={() =>
                          edit(pages.filter((_, i) => !selection.includes(i)))
                        }
                      >
                        {u.remove}
                      </button>
                    </div>
                    {selection.length === 1 && (
                      <div className="jump">
                        <label>
                          {ux.destination}
                          <input
                            type="number"
                            min={1}
                            max={pages.length}
                            value={position}
                            placeholder={String(selection[0] + 1)}
                            onChange={(e) => setPosition(e.target.value)}
                          />
                        </label>
                        <button
                          disabled={
                            !Number.isInteger(+position) ||
                            +position < 1 ||
                            +position > pages.length ||
                            +position === selection[0] + 1
                          }
                          onClick={() => {
                            const to = +position - 1;
                            move(selection[0], to);
                            select([to]);
                            setPosition('');
                            requestAnimationFrame(() =>
                              document
                                .querySelectorAll<HTMLButtonElement>(
                                  '.task:not([hidden]) .pdf-grid button[aria-pressed]',
                                )
                                [to]?.focus(),
                            );
                          }}
                        >
                          {ux.move}
                        </button>
                      </div>
                    )}
                  </div>
                  <dialog
                    className="zoom-page"
                    ref={dialog}
                    onClose={() => {
                      setZoom(undefined);
                      setLarge(undefined);
                    }}
                  >
                    <div className="line">
                      <strong>
                        {ux.source} · {pages[zoom ?? 0]?.page}
                      </strong>
                      <button onClick={() => dialog.current?.close()}>
                        {ux.close}
                      </button>
                    </div>
                    {enlarged ? (
                      <img
                        alt={u.preview}
                        src={enlarged}
                        style={{
                          transform:
                            'rotate(' + pages[zoom ?? 0]?.angle + 'deg)',
                        }}
                      />
                    ) : (
                      u.preparing
                    )}
                  </dialog>
                  <div className="pdf-grid">
                    {pages.map((p, i) => (
                      <div key={i} {...draggable(i)}>
                        <button
                          aria-pressed={selection.includes(i)}
                          onClick={() =>
                            select(
                              selection.includes(i)
                                ? selection.filter((n) => n !== i)
                                : [...selection, i],
                            )
                          }
                        >
                          <img
                            draggable={false}
                            src={items[0].thumbs[p.page - 1]}
                            alt=""
                            style={{ transform: 'rotate(' + p.angle + 'deg)' }}
                          />
                          <span>
                            {i + 1} · {p.angle}°
                          </span>
                          <small>
                            {ux.source} {p.page}
                          </small>
                        </button>
                        {arrows(i, pages.length)}
                        <button
                          className="zoom-trigger"
                          onClick={() => setZoom(i)}
                          aria-label={ux.zoom + ' ' + (i + 1)}
                        >
                          {ux.zoom}
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {(split || image) && (
                <div className="pdf-settings" onChange={invalidate}>
                  {split && (
                    <select
                      aria-label={t.name}
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                    >
                      {(['range', 'each', 'every'] as const).map((k) => (
                        <option key={k} value={k}>
                          {m[k]}
                        </option>
                      ))}
                    </select>
                  )}
                  {mode === 'range' && (
                    <label>
                      {m.range}
                      <input
                        value={text}
                        placeholder="1-3,5"
                        onChange={(e) => setText(e.target.value)}
                      />
                      <small>{t.tip}</small>
                    </label>
                  )}
                  {mode === 'every' && (
                    <label>
                      {u.pages}
                      <input
                        type="number"
                        min={1}
                        max={count}
                        value={step}
                        onChange={(e) => setStep(e.target.value)}
                      />
                    </label>
                  )}
                  {!amount && <p role="alert">{m.invalid}</p>}
                  {image && (
                    <label>
                      {m.resolution}
                      <select
                        value={dpi}
                        onChange={(e) => setDpi(+e.target.value)}
                      >
                        {[72, 96, 150, 200, 300].map((n) => (
                          <option key={n} value={n}>
                            {n} DPI
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {id === 22 && (
                    <label>
                      {u.quality} · {quality}%
                      <input
                        type="range"
                        min="30"
                        max="100"
                        value={quality}
                        onChange={(e) => setQuality(+e.target.value)}
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
            <aside className="pdf-side">
              <strong>
                {u.pages} · {organize ? pages.length : count}　{bytes(total)}
              </strong>
              <p>
                {m.outputs} · {amount}
              </p>
              {merge && items.length < 2 && <p>{m.minimum}</p>}
              {!output && !busy && (
                <button
                  className="primary"
                  disabled={!amount || (merge && items.length < 2)}
                  onClick={run}
                >
                  {m.export} ·{' '}
                  {organize || merge
                    ? u.pages + ' ' + (merge ? count : pages.length)
                    : m.outputs + ' ' + amount}
                </button>
              )}
              {output && (
                <div ref={resultBox} className="pdf-results">
                  <div className="success" role="status">
                    <strong>✓ {ux.ready}</strong>
                    {output.name}
                  </div>
                  {results.length > 1 && (
                    <>
                      <button
                        className="primary"
                        onClick={() =>
                          job(async (signal) => {
                            const blob = await bundle(results);
                            signal.throwIfAborted();
                            download({ blob, name: 'autokca.zip' });
                            track('download_click');
                          })
                        }
                      >
                        <Download size={16} />
                        {u.download} ZIP
                      </button>
                      <select
                        aria-label={m.outputs}
                        value={current}
                        onChange={(e) => pick(+e.target.value)}
                      >
                        {results.map((result, i) => (
                          <option key={i} value={i}>
                            {result.name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  {preview && <img src={preview} alt={u.preview} />}
                  <button
                    className={results.length === 1 ? 'primary' : ''}
                    onClick={() => {
                      download(output);
                      track('download_click');
                    }}
                  >
                    <Download size={16} />
                    {u.download} · {bytes(output.blob.size)}
                  </button>
                </div>
              )}
            </aside>
            {output && (
              <Continue
                blob={output.blob}
                id={id}
                lang={lang}
                onNext={onNext}
              />
            )}
          </div>
        )}
      </fieldset>
      {busy && (
        <div className="pdf-status" role="status">
          {u.processing} {progress}
          <button onClick={() => active.current?.abort()}>{u.cancel}</button>
        </div>
      )}
      {error && (
        <div className="pdf-status" role="alert">
          {m[error]} {error === 'limit' && limit}
          <button aria-label={u.cancel} onClick={() => warn(undefined)}>
            <X size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
