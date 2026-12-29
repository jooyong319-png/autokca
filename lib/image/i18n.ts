import { guideCopy } from './guides';
import guides from './messages/guides.json';
import { hubFor, hubText } from './hubs';
import pages from './messages/info.json';
import { infoSlugs } from './locales';
import en from './messages/en.json';
import ko from './messages/ko.json';
import ja from './messages/ja.json';
import es from './messages/es.json';
import pt from './messages/pt.json';
import { tools } from './catalog';
import { type Lang, pathFor } from './locales';
export const messages = { en, ko, ja, es, pt };
export function localize(lang: Lang) {
  const { ui, tools: copy } = messages[lang];
  const list = tools.map((t) => {
    if (lang === 'en') return t;
    const [name, summary, intro, tip] = copy[t.id];
    return { ...t, name, summary, intro, tip };
  });
  return { ui, list, link: (slug = '') => pathFor(lang, slug) };
}
export function infoPage(lang: Lang, slug: string) {
  const key = infoSlugs.find((k) => k === slug);
  return key ? pages[lang][key] : undefined;
}
export function seo(lang: Lang, slug: string) {
  const { ui, list } = localize(lang);
  const tool = list.find((t) => t.slug === slug);
  const hub = hubFor(slug);
  const info =
    slug === 'guides'
      ? guides[lang]
      : (guideCopy(lang, slug) ??
        (hub ? hubText(lang, hub) : infoPage(lang, slug)));
  const name = tool
    ? lang === 'en' && tool.id === 0
      ? 'Compress image to KB'
      : tool.name
    : hub
      ? hubText(lang, hub).name
      : (info?.title ?? ui.title);
  const title = name + ' | autokca';
  const description = tool
    ? tool.intro + ' ' + tool.formats + ' · ' + ui.stay
    : (info?.description ?? ui.description);
  return {
    title,
    description,
    locale: { en: 'en_US', ko: 'ko_KR', ja: 'ja_JP', es: 'es_ES', pt: 'pt_BR' }[
      lang
    ],
  };
}
