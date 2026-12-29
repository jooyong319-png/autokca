import { guides } from './guides';
import { hubs } from './hubs';
import { tools } from './catalog';
export const names = {
  en: 'English',
  ko: '한국어',
  ja: '日本語',
  es: 'Español',
  pt: 'Português',
};
export type Lang = keyof typeof names;
export const langs = Object.keys(names) as Lang[];
export const infoSlugs = [
  'tool-info',
  'tool-privacy',
  'tool-terms',
  'tool-contact',
] as const;
export const slugs = [
  '',
  ...tools.map((t) => t.slug),
  ...infoSlugs,
  'guides',
  ...guides.map((g) => g.slug),
  ...hubs.map((h) => h.slug),
];
export function pathFor(lang: Lang, slug = '') {
  return '/' + [lang === 'en' ? '' : lang, slug].filter(Boolean).join('/');
}
export function route(path: string[] = []) {
  const lang = langs.find((l) => l !== 'en' && l === path[0]) ?? 'en';
  const slug = path.slice(lang === 'en' ? 0 : 1).join('/');
  if (!slugs.includes(slug) || pathFor(lang, slug) !== '/' + path.join('/'))
    return null;
  return { lang, slug };
}
export function alternatives(base: string, slug: string) {
  return Object.fromEntries([
    ...langs.map((l) => [l, base + pathFor(l, slug)]),
    ['x-default', base + pathFor('en', slug)],
  ]);
}
