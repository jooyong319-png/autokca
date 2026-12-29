import { guideCopy } from '@/lib/image/guides';
import guides from '@/lib/image/messages/guides.json';
import { useState } from 'react';
import {
  ChevronsLeftRight,
  Download,
  ZoomIn,
  ChartNoAxesColumn,
} from 'lucide-react';
import data from '@/lib/image/benchmarks.json';
import copy from '@/lib/image/messages/benchmarks.json';
import { messages } from '@/lib/image/i18n';
import type { Lang } from '@/lib/image/locales';

const root = '/benchmarks/';
type Key = keyof typeof data.tools;
export function benchmarkKey(slug: string) {
  return Object.hasOwn(data.tools, slug) ? (slug as Key) : undefined;
}
export function Benchmark({ slug, lang }: { slug: Key; lang: Lang }) {
  const c = copy[lang],
    u = messages[lang].ui,
    guide = guideCopy(lang, slug),
    g = guides[lang],
    page = guide ?? c.pages[slug as keyof typeof c.pages];
  const kb = slug === 'guides/image-size',
    width = slug === 'guides/gif-quality',
    plays = slug === 'guides/gif-vs-mp4';
  const { file, bytes, rows } = data.tools[slug];
  const pdf = slug === 'pdf-to-png',
    photo = slug === 'compress-image',
    gif = slug === 'gif-to-mp4';
  const [selected, select] = useState(1);
  const [split, move] = useState(50);
  const [zoom, magnify] = useState(false);
  const row = rows[selected];
  const num = (n: number) =>
    n.toLocaleString(lang, { maximumFractionDigits: 2 });
  const size = (n: number) =>
    slug === 'guides/video-size' ? num(n / 1e6) + ' MB' : num(n / 1000) + ' KB';
  const setting = (n: number) =>
    num(n) +
    (kb
      ? ' KB'
      : width
        ? ' px'
        : plays
          ? '×'
          : pdf
            ? ' DPI'
            : photo
              ? '%'
              : gif
                ? 'p'
                : ' MB');
  const label = plays
    ? g.plays
    : width
      ? u.width
      : photo
        ? u.quality
        : gif
          ? c.cap
          : pdf
            ? 'DPI'
            : c.target;
  const still = (name: string) =>
    root + name + (/\.(gif|mp4)$/.test(name) ? '.png' : '');
  const ref = pdf ? rows[selected === 0 ? 1 : 0] : null;
  const delta = (row.bytes / (ref?.bytes ?? bytes) - 1) * 100;
  const left = ref ? setting(ref.setting) : u.original;
  const right = setting(row.setting);
  const fileLink = (name: string, title: string) => (
    <a href={root + name} download={name}>
      <Download size={16} />
      {title} · {name.split('.').pop()?.toUpperCase()}
    </a>
  );
  return (
    <section className="bench" id="benchmark" aria-labelledby="bench-title">
      <div className="bench-label">
        <ChartNoAxesColumn size={18} />
        {c.badge}
      </div>
      <h2 id="bench-title">{guide ? guide.insight : page.title}</h2>
      {!guide && <p>{page.insight}</p>}
      <div className="bench-grid">
        <div>
          <div className="bench-pair">
            <strong>{left}</strong>
            <button
              type="button"
              aria-pressed={zoom}
              aria-label={c.zoom}
              onClick={() => magnify(!zoom)}
            >
              <ZoomIn size={16} />
              {zoom ? '4×' : '1×'}
            </button>
            <strong>{right}</strong>
          </div>
          <div
            className="bench-media"
            style={
              {
                '--split': split + '%',
                '--scale': zoom ? 4 : 1,
                '--focus': pdf ? '50% 50%' : '63% 40%',
              } as React.CSSProperties
            }
          >
            <img loading="lazy" src={still(ref?.file ?? file)} alt={left} />
            <div>
              <img loading="lazy" src={still(row.file)} alt={right} />
            </div>
            <span>
              <ChevronsLeftRight size={22} />
            </span>
            <input
              type="range"
              aria-label={c.divider}
              min={0}
              max={100}
              value={split}
              onChange={(e) => move(+e.target.value)}
            />
          </div>
          <div className="bench-source">
            {pdf
              ? c.pdf
              : photo || kb
                ? page.source
                : c.still + ' · ' + page.source}
          </div>
        </div>
        <div className="bench-options">
          <div className="bench-values" aria-live="polite">
            <div>
              <small>{left}</small>
              <strong>{size(ref?.bytes ?? bytes)}</strong>
            </div>
            <div>
              <small>{pdf ? right : c.result}</small>
              <strong>{size(row.bytes)}</strong>
            </div>
            <div>
              <small>{c.change}</small>
              <strong>
                {delta > 0 ? '+' : ''}
                {num(delta)}%
              </strong>
            </div>
          </div>
          <table aria-label={page.title}>
            <thead>
              <tr>
                {[label, c.size, c.pixels, c.median].map((x) => (
                  <th scope="col" key={x}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.file} className={i === selected ? 'chosen' : ''}>
                  <th scope="row">
                    <button
                      type="button"
                      aria-pressed={i === selected}
                      onClick={() => {
                        select(i);
                        if (guide)
                          (
                            window as Window & {
                              gtag?: (...args: unknown[]) => void;
                            }
                          ).gtag?.('event', 'guide_setting_select', {
                            guide_id: slug,
                            language: lang,
                            setting: r.setting,
                          });
                      }}
                    >
                      {setting(r.setting)}
                    </button>
                  </th>
                  <td>{size(r.bytes)}</td>
                  <td>
                    {r.width} × {r.height}
                  </td>
                  <td>{r.ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="bench-files" role="group" aria-label={c.files}>
            {fileLink(file, u.original)}
            {fileLink(row.file, c.result)}
          </div>
        </div>
      </div>
      <details>
        <summary>{c.method}</summary>
        <p>
          {data.date} · Windows · Edge {data.browser} · 1440 × 900 · autokca dev
        </p>
        <p>
          {page.source} · {slug === 'guides/video-size' && g.video + ' · '}
          {num(bytes)} B
        </p>
        <p>
          {c.note} {(photo || kb) && c.delay} 1 KB = {num(1000)} B · 1 MB ={' '}
          {num(1000000)} B
        </p>
        <strong>{c.times}</strong>
        {rows.map((r) => (
          <p key={r.file}>
            {setting(r.setting)} · {r.runs.join(' / ')} ms · {num(r.bytes)} B
          </p>
        ))}
      </details>
    </section>
  );
}
