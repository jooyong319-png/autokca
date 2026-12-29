import copy from './messages/guides.json';
import type { Lang } from './locales';
export const guideUpdated = '2026-12-29';
export const guides = [
  {
    slug: 'guides/image-size',
    tool: 'compress-image-to-kb',
    related: ['compress-image', 'resize-image'],
    tag: '50 / 100 / 200 KB',
  },
  {
    slug: 'guides/video-size',
    tool: 'compress-video',
    related: ['trim-video', 'mute-video'],
    tag: '5 / 10 / 25 MB',
  },
  {
    slug: 'guides/gif-quality',
    tool: 'compress-gif',
    related: ['resize-gif', 'cut-gif'],
    tag: '800 / 600 / 400 px',
  },
  {
    slug: 'guides/gif-vs-mp4',
    tool: 'gif-to-mp4',
    related: ['compress-gif', 'video-to-gif'],
    tag: 'GIF → MP4',
  },
] as const;
export const guideFor = (slug: string) => guides.find((g) => g.slug === slug);
export function guideCopy(lang: Lang, slug: string) {
  const i = guides.findIndex((g) => g.slug === slug);
  return i < 0 ? undefined : copy[lang].pages[i];
}
