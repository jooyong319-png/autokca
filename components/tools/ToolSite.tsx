'use client';
import { useState, useEffect, useRef } from 'react';
import { Globe, LayoutGrid, ShieldCheck } from 'lucide-react';
import { names, langs, pathFor, type Lang } from '@/lib/image/locales';
import { localize, messages, seo } from '@/lib/image/i18n';
import { Gallery } from './Gallery';
import dynamic from 'next/dynamic';
const PdfStudio = dynamic(() => import('./PdfStudio'));
const VideoStudio = dynamic(() => import('./VideoStudio'));
const GifEditor = dynamic(() => import('./GifEditor'));
const Studio = dynamic(() => import('./Studio'));
const MediaStudio = dynamic(() => import('./MediaStudio'));
export default function ToolSite({
  initial,
  slug: original,
  email,
  base,
}: {
  initial: Lang;
  slug: string;
  email: string;
  base: string;
}) {
  // Keep at most two mounted workspaces. Files never enter browser history.
  const [steps, setSteps] = useState<
    { key: number; slug: string; file?: File }[]
  >([{ key: 0, slug: original }]);
  const [current, setCurrent] = useState(0);
  const sequence = useRef(0);
  const slug = steps.find((x) => x.key === current)!.slug;
  const previous = steps.find((x) => x.key < current);
  const workspace = useRef<HTMLDivElement>(null);

  const [lang, setLang] = useState(initial);
  const { ui: u, list, link } = localize(lang);
  const t = list.find((t) => t.slug === slug);
  function onNext(next: string, file: File) {
    const key = ++sequence.current;
    history.pushState({ task: key }, '', pathFor(lang, next));
    setSteps([
      ...steps.filter((s) => s.key === current),
      { key, slug: next, file },
    ]);
    setCurrent(key);
    switchTo(lang, next, false);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const key = e.state?.task ?? 0;
      const step = steps.find((s) => s.key === key);
      if (
        !step ||
        !langs.some((l) => pathFor(l, step.slug) === location.pathname)
      ) {
        location.reload();
        return;
      }
      setCurrent(key);
      switchTo(lang, step.slug, true, key);
      window.scrollTo(0, 0);
    };
    if (!t) return;
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [steps, lang, slug]);
  useEffect(() => {
    workspace.current
      ?.querySelectorAll<HTMLMediaElement>('[hidden] video, [hidden] audio')
      .forEach((v) => v.pause());
  }, [current]);
  function switchTo(
    l: Lang,
    slugToShow = slug,
    replace = true,
    task = current,
  ) {
    if (replace)
      history.replaceState(
        { task },
        '',
        pathFor(l, slugToShow) + location.search + location.hash,
      );
    setLang(l);
    document.documentElement.lang = l;
    const { title, description, locale } = seo(l, slugToShow);
    document.title = title;
    document
      .querySelectorAll<HTMLLinkElement>('link[hreflang]')
      .forEach((a) => {
        a.href =
          base +
          pathFor(langs.find((v) => v === a.hreflang) ?? 'en', slugToShow);
      });
    const url = base + pathFor(l, slugToShow);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
    for (const [k, v] of Object.entries({
      description,
      'og:title': title,
      'og:description': description,
      'og:locale': locale,
      'og:url': url,
      'twitter:title': title,
      'twitter:description': description,
    })) {
      document
        .querySelector('meta[name="' + k + '"],meta[property="' + k + '"]')
        ?.setAttribute('content', v);
    }
  }
  return (
    <>
      <header>
        <nav>
          <a className="logo" href={link()}>
            <img src="/mark.svg" alt="" width="34" height="34" />
            autokca
          </a>
          <a className="all" href={link() + '#tools'}>
            <LayoutGrid size={17} />
            {u.all}
          </a>
          <a className="about" href={link('tool-info')}>
            {u.about}
          </a>
          <label className="lang">
            <Globe size={16} />
            <select
              aria-label={u.language}
              value={lang}
              onChange={(e) => switchTo(e.target.value as Lang)}
            >
              {langs.map((l) => (
                <option key={l} value={l} lang={l}>
                  {names[l]}
                </option>
              ))}
            </select>
          </label>
        </nav>
      </header>
      <main>
        {slug === 'tool-info' ? (
          <article className="guide">
            <h1>autokca · {u.about}</h1>
            <p>{u.intro}</p>
            <h2 id="privacy">{u.privacy}</h2>
            <p>{u.data}</p>
            <p>{u.analytics}</p>
            <p>{messages[lang].ux.storage}</p>
            <h2 id="terms">{u.terms}</h2>
            <p>{u.rules}</p>
            <h2 id="contact">{u.contact}</h2>
            <p>
              <a href={'mailto:' + email}>{email}</a> · {u.help}
            </p>
          </article>
        ) : (
          <>
            {t && (
              <div ref={workspace}>
                {previous && (
                  <button
                    className="return-task"
                    onClick={() => history.back()}
                  >
                    ← {messages[lang].ux.previous} ·{' '}
                    {list.find((x) => x.slug === previous.slug)?.name}
                  </button>
                )}
                {steps.map((step) => {
                  const tool = list.find((x) => x.slug === step.slug)!;
                  const Editor =
                    tool.id >= 19
                      ? PdfStudio
                      : tool.id >= 15
                        ? VideoStudio
                        : tool.id >= 11
                          ? GifEditor
                          : tool.id >= 8
                            ? MediaStudio
                            : Studio;
                  return (
                    <div
                      className="task"
                      key={step.key}
                      hidden={step.key !== current}
                    >
                      <Editor
                        id={tool.id}
                        lang={lang}
                        incoming={step.file}
                        consumed={() =>
                          setSteps((old) =>
                            old.map((x) =>
                              x.key === step.key
                                ? { ...x, file: undefined }
                                : x,
                            ),
                          )
                        }
                        onNext={onNext}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            {t && (
              <section className="guide">
                <h2>{u.guide}</h2>
                <p>
                  {t.id < 11 && t.formats + ' · '}
                  {t.intro}{' '}
                  {t.id >= 11
                    ? ''
                    : t.id >= 8
                      ? messages[lang].media.action
                      : u.steps}
                </p>
                <p>{t.tip}</p>
                {t.id >= 19 && <p>{messages[lang].pdf.caution}</p>}
                <h2>{u.faq}</h2>
                {t.id >= 19 && (
                  <>
                    <details>
                      <summary>{messages[lang].pdfFaq[t.id - 19][0]}</summary>
                      <p>{messages[lang].pdfFaq[t.id - 19][1]}</p>
                    </details>
                  </>
                )}
                {t.id >= 11 && t.id < 19 && (
                  <details>
                    <summary>{messages[lang].gifFaq[t.id - 11][0]}</summary>
                    <p>{messages[lang].gifFaq[t.id - 11][1]}</p>
                  </details>
                )}
                <details>
                  <summary>{u.local}</summary>
                  <p>{u.data}</p>
                </details>
              </section>
            )}
            <Gallery except={t?.id} lang={lang} />
          </>
        )}
      </main>
      <footer>
        <div>
          <span>
            <ShieldCheck size={17} />
            {u.stay}
          </span>
          <a href={link('tool-info')}>{u.about}</a>
          {(['privacy', 'terms', 'contact'] as const).map((k) => (
            <a key={k} href={link('tool-info') + '#' + k}>
              {u[k]}
            </a>
          ))}
        </div>
      </footer>
    </>
  );
}
