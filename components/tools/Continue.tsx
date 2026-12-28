import { useEffect, useRef } from 'react';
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
}: { blob: Blob } & MediaProps) {
  const { list } = localize(lang),
    e = messages[lang].edit;
  const seen = useRef<Blob | null>(null);
  useEffect(() => {
    if (blob.size <= 25000000 && seen.current !== blob) {
      seen.current = blob;
      trackGif('tool_chain_available', list[id].slug, lang);
    }
  }, [blob, id, lang, list]);
  if (blob.size > 25000000) return <p>{e.limit}</p>;
  return (
    <div className="continue">
      <strong>{e.next}</strong>
      {[9, 10, 12, 13, 14]
        .filter((i) => i !== id)
        .map((i) => (
          <button
            key={i}
            onClick={() => {
              trackGif('tool_chain', list[id].slug, lang, list[i].slug);
              onNext(
                list[i].slug,
                new File([blob], 'autoke.gif', { type: 'image/gif' }),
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
