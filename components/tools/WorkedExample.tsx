import { ArrowUpRight } from 'lucide-react';
import { labels, examples } from '@/lib/image/messages/examples.json';
import { type Lang, pathFor } from '@/lib/image/locales';

export function WorkedExample({
  lang,
  slug,
  tools,
}: {
  lang: Lang;
  slug: string;
  tools: { slug: string; name: string }[];
}) {
  if (!Object.hasOwn(examples, slug)) return null;
  const example = examples[slug as keyof typeof examples];
  const [title, settings, check] = example[lang];
  const [label, setupLabel, checkLabel, relatedLabel] = labels[lang];
  const related = tools.find((tool) => tool.slug === example.related);
  return (
    <section className="worked-example" aria-labelledby="example-title">
      <span>{label}</span>
      <h3 id="example-title">{title}</h3>
      <dl>
        <div>
          <dt>{setupLabel}</dt>
          <dd>{settings}</dd>
        </div>
        <div>
          <dt>{checkLabel}</dt>
          <dd>{check}</dd>
        </div>
      </dl>
      {related && (
        <a href={pathFor(lang, related.slug)} target="_blank" rel="noopener">
          {relatedLabel} · {related.name}{' '}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      )}
    </section>
  );
}
