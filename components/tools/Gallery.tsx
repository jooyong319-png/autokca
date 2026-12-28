import {
  ArrowUpRight,
  Scaling,
  Minimize2,
  FileImage,
  Images,
  FileText,
  GalleryHorizontal,
  FileDown,
  ImageDown,
} from 'lucide-react';
import { localize } from '@/lib/image/i18n';
import type { Lang } from '@/lib/image/locales';

const icons = [
  FileDown,
  Scaling,
  Minimize2,
  FileImage,
  Images,
  ImageDown,
  FileText,
  GalleryHorizontal,
];
export function Gallery({ except, lang }: { except?: number; lang: Lang }) {
  const { ui: u, list: tools, link } = localize(lang);
  return (
    <section id="tools">
      <h2>{except === undefined ? u.gallery : u.more}</h2>
      <div className="cards">
        {tools
          .filter((t) => t.id !== except)
          .map((t) => {
            const Icon = icons[t.id];
            return (
              <a
                className={'card tint' + t.id}
                key={t.slug}
                href={link(t.slug)}
              >
                <span>
                  <Icon size={23} />
                </span>
                <ArrowUpRight size={18} />
                <strong>{t.name}</strong>
                <small>{t.summary}</small>
              </a>
            );
          })}
      </div>
    </section>
  );
}
