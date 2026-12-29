import { useEffect, useRef } from 'react';
import { limits } from '@/lib/media/video';
import { localize, messages } from '@/lib/image/i18n';
import type { Lang } from '@/lib/image/locales';
import { ArrowRight } from 'lucide-react';
export type MediaProps = {
  id: number;
  lang: Lang;
  incoming?: File;
  consumed?: () => void;
  onNext: (slug: string, file: File) => void;
};
export function trackGif(
  name: string,
  tool_id: string,
  language: Lang,
  next_tool?: string,
) {
  (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.(
    'event',
    name,
    { tool_id, language, ...(next_tool ? { next_tool } : {}) },
  );
}
export default function Continue({
  id,
  lang,
  onNext,
  blob,
  hasAudio = false,
}: { blob: Blob; hasAudio?: boolean } & MediaProps) {
  const { list } = localize(lang),
    e = messages[lang].edit;
  const pdf = blob.type === 'application/pdf',
    image = blob.type.startsWith('image/') && blob.type !== 'image/gif';
  const mp4 = blob.type === 'video/mp4';
  const allowed = pdf
    ? blob.size <=
      (typeof window !== 'undefined' &&
      window.matchMedia('(max-width:700px)').matches
        ? 20
        : 50) *
        1e6
    : mp4
      ? blob.size <=
        limits(
          typeof window !== 'undefined' &&
            window.matchMedia('(max-width:700px)').matches,
        ).mb *
          1e6
      : blob.size <= 25e6;
  const seen = useRef<Blob | null>(null);
  useEffect(() => {
    if (allowed && seen.current !== blob) {
      seen.current = blob;
      trackGif('tool_chain_available', list[id].slug, lang);
    }
  }, [allowed, blob, id, lang, list]);
  if (!allowed)
    return (
      <p>
        {pdf
          ? messages[lang].pdf.limit
          : image
            ? messages[lang].ui.fileLimit
            : e.limit}
      </p>
    );
  return (
    <div className="continue">
      <strong>{e.next}</strong>
      {(pdf
        ? [19, 20, 21, 22, 23]
        : image
          ? [0, 1, blob.type === 'image/png' ? 5 : 6]
          : mp4
            ? [8, 17, 18, 24, ...(hasAudio ? [16] : [])]
            : [9, 10, 12, 13, 14, 15]
      )
        .filter((i) => i !== id)
        .map((i) => (
          <button
            key={i}
            onClick={() => {
              trackGif('tool_chain', list[id].slug, lang, list[i].slug);
              onNext(
                list[i].slug,
                new File(
                  [blob],
                  pdf
                    ? 'autokca.pdf'
                    : image
                      ? blob.type === 'image/png'
                        ? 'autokca.png'
                        : 'autokca.jpg'
                      : mp4
                        ? 'autokca.mp4'
                        : 'autokca.gif',
                  {
                    type: blob.type,
                  },
                ),
              );
            }}
          >
            {list[i].name}
            <ArrowRight size={16} />
          </button>
        ))}
    </div>
  );
}
