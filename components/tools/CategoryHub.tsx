import benchCopy from '@/lib/image/messages/benchmarks.json';
import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Images,
  Files,
  Clapperboard,
  Film,
  Columns2,
} from 'lucide-react';
import { localize } from '@/lib/image/i18n';
import { type Lang, pathFor } from '@/lib/image/locales';
import { formats, hubs, hubText, type Hub } from '@/lib/image/hubs';
import copy from '@/lib/image/messages/hubs.json';

function track(
  event: 'hub_view' | 'hub_open' | 'hub_tool_click',
  hub: Hub,
  language: Lang,
  placement: string,
  tool_id?: string,
) {
  (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.(
    'event',
    event,
    { hub_id: hub.slug, language, placement, ...(tool_id ? { tool_id } : {}) },
  );
}
type Props = { lang: Lang; hub: Hub };
export function HubLink({ lang, hub }: Props) {
  return (
    <a
      className="hub-open"
      href={pathFor(lang, hub.slug)}
      aria-label={hubText(lang, hub).name + ' · ' + copy[lang].compare}
      onClick={() => track('hub_open', hub, lang, 'home')}
    >
      <Columns2 size={16} />
      {copy[lang].compare}
      <ArrowRight size={15} />
    </a>
  );
}
export function Trail({
  lang,
  hub,
  tool,
}: Props & { tool?: { name: string; slug: string } }) {
  const name = hubText(lang, hub).name;
  return (
    <nav className="hub-trail" aria-label={copy[lang].breadcrumb}>
      <a href={pathFor(lang)}>autokca</a>
      <ChevronRight size={14} />
      {tool && (
        <>
          <a
            href={pathFor(lang, hub.slug)}
            onClick={() =>
              track('hub_open', hub, lang, 'breadcrumb', tool.slug)
            }
          >
            {name}
          </a>
          <ChevronRight size={14} />
        </>
      )}
      <span aria-current="page">{tool?.name ?? name}</span>
    </nav>
  );
}
export function CategoryHub({ lang, hub }: Props) {
  const { list, link, ui } = localize(lang);
  const c = copy[lang],
    page = hubText(lang, hub);
  const example = [
    'compress-image',
    'pdf-to-png',
    'gif-to-mp4',
    'compress-video',
  ][hub.index] as keyof typeof benchCopy.en.pages;
  const Icon = [Images, Files, Clapperboard, Film][hub.index];
  const last = useRef('');
  useEffect(() => {
    const key = lang + hub.slug;
    if (last.current !== key) {
      last.current = key;
      track('hub_view', hub, lang, 'hub');
    }
  }, [hub, lang]);
  function destination(id: number, placement: string) {
    const slug = list[id].slug;
    return {
      href: link(slug),
      onClick: () => track('hub_tool_click', hub, lang, placement, slug),
    };
  }
  return (
    <article className={'category-hub hub-' + hub.index}>
      <Trail lang={lang} hub={hub} />
      <div className="hub-lead">
        <div className="hub-symbol">
          <Icon size={32} />
        </div>
        <div>
          <h1>{page.name}</h1>
          <p>{page.description}</p>
        </div>
      </div>
      <section>
        <h2>{c.choose}</h2>
        <div className="hub-goals">
          {hub.goals.map((id, i) => (
            <a key={id} {...destination(id, 'recommendation')}>
              <strong>{page.goals[i]}</strong>
              <span>
                {list[id].name}
                <ArrowRight size={17} />
              </span>
            </a>
          ))}
        </div>
      </section>
      <section>
        <h2 id="compare">
          {c.compare}
          <small className="tool-count">{hub.ids.length}</small>
        </h2>
        <div className="hub-table">
          <table aria-labelledby="compare">
            <thead>
              <tr>
                {[c.tool, c.use, c.input, c.output].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hub.ids.map((id) => {
                const t = list[id],
                  { input, output } = formats(id, t.formats, lang);
                return (
                  <tr key={id}>
                    <th scope="row">
                      <a {...destination(id, 'comparison')}>
                        {t.name}
                        <ArrowUpRight size={16} />
                      </a>
                    </th>
                    <td>{t.summary}</td>
                    <td>
                      <span>{c.input} </span>
                      {input}
                    </td>
                    <td>
                      <span>{c.output} </span>
                      {output}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <a
        className="bench-link"
        href={link(example) + '#benchmark'}
        onClick={() => track('hub_tool_click', hub, lang, 'benchmark', example)}
      >
        {benchCopy[lang].see} · {benchCopy[lang].pages[example].title}
        <ArrowRight size={16} />
      </a>
      <section className="hub-workflow">
        <strong>{c.workflow}</strong>
        <h2>{page.title}</h2>
        <p>{page.steps}</p>
        <div>
          {hub.flow.map((id, i) => (
            <a key={id} {...destination(id, 'workflow')}>
              <b>{i + 1}</b>
              {list[id].name}
            </a>
          ))}
        </div>
        <p>
          <strong>{c.warning}</strong> · {page.tip}
        </p>
      </section>
      <section>
        <h2>{c.others}</h2>
        <div className="hub-more">
          {hubs
            .filter((h) => h !== hub)
            .map((h) => (
              <a
                key={h.slug}
                href={link(h.slug)}
                onClick={() => track('hub_open', h, lang, 'other_hub')}
              >
                {hubText(lang, h).name}
                <ArrowRight size={16} />
              </a>
            ))}
          <a href={link() + '#tools'}>
            {ui.all}
            <ArrowRight size={16} />
          </a>
        </div>
      </section>
    </article>
  );
}
