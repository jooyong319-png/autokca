import type { Lang } from './locales';
import copy from './messages/hubs.json';

// Each tool has one primary breadcrumb. Cross-listed tools also appear in the home filters.
export const hubs = [
  {
    slug: 'image-tools',
    primary: [0, 1, 2, 3, 4, 5, 7],
    extra: [6],
    goals: [0, 1, 7],
    flow: [1, 0],
  },
  {
    slug: 'pdf-tools',
    primary: [19, 20, 21, 22, 23, 6],
    extra: [],
    goals: [19, 20, 21],
    flow: [19, 21, 20],
  },
  {
    slug: 'gif-tools',
    primary: [11, 9, 10, 12, 13, 14, 8],
    extra: [15],
    goals: [11, 8, 9],
    flow: [12, 10, 9],
  },
  {
    slug: 'video-tools',
    primary: [17, 18, 24, 15, 16],
    extra: [8],
    goals: [18, 24, 17],
    flow: [18, 24, 17],
  },
].map((h, index) => ({ ...h, index, ids: [...h.primary, ...h.extra] }));
export type Hub = (typeof hubs)[number];
export function hubFor(slug: string) {
  return hubs.find((h) => h.slug === slug);
}
export function parentHub(id: number) {
  return hubs.find((h) => h.primary.includes(id));
}
export function hubText(lang: Lang, hub: Hub) {
  return copy[lang].pages[hub.index];
}

export function formats(id: number, source: string, lang: Lang) {
  const input = id >= 19 && id <= 23 ? 'PDF' : source;
  const outputs = [
    'JPG',
    copy[lang].same,
    copy[lang].same,
    'JPG',
    'PNG',
    'JPG',
    'PDF',
    'ZIP',
    'GIF',
    'GIF',
    'GIF',
    'GIF',
    'GIF',
    'GIF',
    'PNG / JPG / ZIP',
    'MP4',
    'MP4',
    'MP4',
    'MP4',
    'PDF',
    'PDF / ZIP',
    'PDF',
    'JPG / ZIP',
    'PNG / ZIP',
    'MP4',
  ];
  return { input, output: outputs[id] };
}
