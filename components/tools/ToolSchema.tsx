import { seo, infoPage } from '@/lib/image/i18n';
import { pathFor, type Lang } from '@/lib/image/locales';

export function ToolSchema({
  lang,
  slug,
  base,
  email,
  tool,
}: {
  lang: Lang;
  slug: string;
  base: string;
  email: string;
  tool?: string;
}) {
  const url = base + pathFor(lang, slug);
  const { title, description } = seo(lang, slug);
  const publisher = { '@id': base + '/#publisher' };
  const site = { '@id': base + '/#website' };
  const name = tool ?? infoPage(lang, slug)?.title ?? title;
  const graph = [
    {
      '@type': 'Organization',
      ...publisher,
      name: 'autokca',
      url: base + '/',
      email,
      logo: base + '/mark.svg',
    },
    {
      '@type': 'WebSite',
      ...site,
      name: 'autokca',
      url: base + '/',
      publisher,
    },
    {
      '@type':
        slug === 'tool-info'
          ? 'AboutPage'
          : slug === 'tool-contact'
            ? 'ContactPage'
            : 'WebPage',
      '@id': url + '#page',
      name,
      description,
      inLanguage: lang,
      url,
      isPartOf: site,
      ...(slug && { breadcrumb: { '@id': url + '#breadcrumb' } }),
      ...(tool && {
        mainEntity: {
          '@type': 'WebApplication',
          '@id': url + '#app',
          name,
          description,
          url,
          inLanguage: lang,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any',
          isAccessibleForFree: true,
          publisher,
        },
      }),
    },
    ...(slug
      ? [
          {
            '@type': 'BreadcrumbList',
            '@id': url + '#breadcrumb',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'autokca',
                item: base + pathFor(lang),
              },
              { '@type': 'ListItem', position: 2, name, item: url },
            ],
          },
        ]
      : []),
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': graph,
        }).replace(/</g, '\\u003c'),
      }}
    />
  );
}
