import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  ImageDown,
  Film,
  Layers,
  Clapperboard,
} from 'lucide-react';
import { localize } from '@/lib/image/i18n';
import { guides, guideFor, guideCopy, guideUpdated } from '@/lib/image/guides';
import type { Lang } from '@/lib/image/locales';
import copy from '@/lib/image/messages/guides.json';
import palette from '@/lib/image/gif-palette.json';
import { Benchmark } from './Benchmark';

const icons = [ImageDown, Film, Layers, Clapperboard];
function track(
  event: string,
  language: Lang,
  guide_id: string,
  placement: string,
  tool_id?: string,
) {
  (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.(
    'event',
    event,
    { language, guide_id, placement, ...(tool_id ? { tool_id } : {}) },
  );
}
type Props = { lang: Lang; tool?: string; slug?: string };
export function GuideLinks({ lang, tool, slug }: Props) {
  const { link } = localize(lang),
    c = copy[lang],
    hub = slug === 'guides';
  const items = guides.filter((g) =>
    tool
      ? g.tool === tool || g.related.some((x) => x === tool)
      : g.slug !== slug,
  );
  if (!items.length) return null;
  const source = hub ? 'hub' : tool ? 'tool' : slug ? 'related' : 'home';
  return (
    <section className="reading">
      {!hub && (
        <div className="reading-top">
          <h2>{tool || slug ? c.related : c.title}</h2>
          <a
            href={link('guides')}
            onClick={() => track('guide_open', lang, 'guides', source, tool)}
          >
            {c.all} <ArrowRight size={16} />
          </a>
        </div>
      )}
      <div className="reading-list">
        {items.map((g) => {
          const i = guides.indexOf(g),
            Icon = icons[i],
            p = c.pages[i];
          return (
            <a
              className={'reading-card tone-' + i}
              key={g.slug}
              href={link(g.slug)}
              onClick={() => track('guide_open', lang, g.slug, source, tool)}
            >
              <span>
                <Icon size={20} />
                {g.tag}
                <ArrowRight size={18} />
              </span>
              <strong>{p.title}</strong>
              {hub && <p>{p.description}</p>}
            </a>
          );
        })}
      </div>
    </section>
  );
}
export function GuidePage({ lang, slug }: { lang: Lang; slug: string }) {
  const { link, list } = localize(lang),
    c = copy[lang],
    g = guideFor(slug),
    p = guideCopy(lang, slug);
  const last = useRef('');
  useEffect(() => {
    if (last.current === lang + slug) return;
    last.current = lang + slug;
    track('guide_view', lang, slug, g ? 'article' : 'hub');
  }, [lang, slug, g]);
  const trail = (
    <nav className="hub-trail" aria-label={c.title}>
      <a href={link()}>autokca</a> ›{' '}
      {p ? (
        <>
          <a href={link('guides')}>{c.title}</a> ›{' '}
          <span aria-current="page">{p.title}</span>
        </>
      ) : (
        <span aria-current="page">{c.title}</span>
      )}
    </nav>
  );
  if (!g || !p)
    return (
      <>
        {trail}
        <div className="read-hero">
          <BookOpen size={30} />
          <h1>{c.title}</h1>
          <p>{c.description}</p>
        </div>
        <GuideLinks lang={lang} slug={slug} />
      </>
    );
  const action = (id: string, place: string) => (
    <a
      key={id}
      className={place === 'hero' ? 'primary' : ''}
      href={link(id)}
      onClick={() => track('guide_tool_click', lang, slug, place, id)}
    >
      {list.find((t) => t.slug === id)!.name}
      <ArrowRight size={16} />
    </a>
  );
  return (
    <>
      {trail}
      <article className={'reading-page tone-' + guides.indexOf(g)}>
        <div className="read-hero">
          <span>
            <BookOpen size={18} />
            autokca · {g.tag} ·{' '}
            <time dateTime={guideUpdated}>{guideUpdated}</time>
          </span>
          <h1>{p.title}</h1>
          <p>{p.description}</p>
          {action(g.tool, 'hero')}
        </div>
        <Benchmark slug={g.slug} lang={lang} />
        <div className="read-body">
          <section>
            <h2>{c.steps}</h2>
            <ol>
              {p.steps.map((s, i) => (
                <li key={i}>
                  <b>{i + 1}</b>
                  {s}
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h2>{c.results}</h2>
            <h3>{p.question}</h3>
            <p>{p.answer}</p>
            {g.slug === 'guides/gif-quality' && (
              <>
                <p>{c.palette}</p>
                <dl>
                  {palette.map((r) => (
                    <div key={r.setting}>
                      <dt>
                        {c.colors} · {r.setting}
                      </dt>
                      <dd>{r.bytes.toLocaleString(lang)} B</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </section>
        </div>
        <div className="read-actions">
          {[g.tool, ...g.related].map((id) => action(id, 'steps'))}
        </div>
      </article>
      <GuideLinks lang={lang} slug={slug} />
    </>
  );
}
