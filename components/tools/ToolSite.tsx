'use client';
import { useState, useEffect } from 'react';
import { Globe, LayoutGrid, ShieldCheck, X } from 'lucide-react';
import { names, langs, pathFor, type Lang } from '@/lib/image/locales';
import { localize, messages, seo } from '@/lib/image/i18n';
import { Gallery } from './Gallery';
import dynamic from 'next/dynamic';
const Studio = dynamic(() => import('./Studio'));
const MediaStudio = dynamic(() => import('./MediaStudio'));
const key = 'autoke.language';
export default function ToolSite({
  initial,
  slug,
  email,
  base,
}: {
  initial: Lang;
  slug: string;
  email: string;
  base: string;
}) {
  const [lang, setLang] = useState(initial);
  const [suggest, hint] = useState<Lang>();
  const { ui: u, list, link } = localize(lang);
  const t = list.find((t) => t.slug === slug);
  useEffect(() => {
    let saved = '';
    try {
      saved = localStorage.getItem(key) || '';
      if (sessionStorage.getItem('autoke.dismiss') === '1') return;
    } catch {}
    const preferred = saved || navigator.language.split('-')[0];
    const l = langs.find((x) => x === preferred);
    if (l && l !== initial) hint(l);
  }, [initial]);
  function switchTo(l: Lang) {
    try {
      localStorage.setItem(key, l);
      sessionStorage.removeItem('autoke.dismiss');
    } catch {}
    hint(undefined);
    // Keep the workspace mounted. A direct request to this URL uses the same static metadata.
    history.replaceState(
      null,
      '',
      pathFor(l, slug) + location.search + location.hash,
    );
    setLang(l);
    document.documentElement.lang = l;
    const { title, description, locale } = seo(l, slug);
    document.title = title;
    const url = base + pathFor(l, slug);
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
            Autoke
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
      {suggest && (
        <div className="suggest">
          <button lang={suggest} onClick={() => switchTo(suggest)}>
            {messages[suggest].ui.switchTo}
          </button>
          <button
            aria-label={u.dismiss}
            onClick={() => {
              hint(undefined);
              try {
                sessionStorage.setItem('autoke.dismiss', '1');
              } catch {}
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <main>
        {slug === 'tool-info' ? (
          <article className="guide">
            <h1>Autoke · {u.about}</h1>
            <p>{u.intro}</p>
            <h2 id="privacy">{u.privacy}</h2>
            <p>{u.data}</p>
            <p>
              {u.analytics} {u.storage}
            </p>
            <h2 id="terms">{u.terms}</h2>
            <p>{u.rules}</p>
            <h2 id="contact">{u.contact}</h2>
            <p>
              <a href={'mailto:' + email}>{email}</a> · {u.help}
            </p>
          </article>
        ) : (
          <>
            {t &&
              (t.id >= 8 ? (
                <MediaStudio id={t.id} lang={lang} />
              ) : (
                <Studio id={t.id} lang={lang} />
              ))}
            {t && (
              <section className="guide">
                <h2>{u.guide}</h2>
                <p>
                  {t.formats} · {t.intro}{' '}
                  {t.id >= 8 ? messages[lang].media.action : u.steps}
                </p>
                <p>{t.tip}</p>
                <h2>{u.faq}</h2>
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
