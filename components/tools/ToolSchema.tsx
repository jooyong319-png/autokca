import { guides, guideCopy, guideUpdated } from '@/lib/image/guides';
import guideText from '@/lib/image/messages/guides.json';
import { hubFor, hubText, parentHub } from '@/lib/image/hubs';
import { seo, infoPage, localize } from '@/lib/image/i18n';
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
  const { list } = localize(lang);
  const hub = hubFor(slug);
  const current = tool ? list.find((t) => t.slug === slug) : undefined;
  const article = guideCopy(lang, slug),
    library = slug === 'guides',
    heading = guideText[lang].title;
  const parent = current && parentHub(current.id);
  const name =
    article?.title ??
    (library
      ? heading
      : hub
        ? hubText(lang, hub).name
        : (tool ?? infoPage(lang, slug)?.title ?? title));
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
        library || hub
          ? 'CollectionPage'
          : slug === 'tool-info'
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

      ...(library && {
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: guides.length,
          itemListElement: guides.map((g, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: guideText[lang].pages[i].title,
            url: base + pathFor(lang, g.slug),
          })),
        },
      }),
      ...(article && {
        mainEntity: {
          '@type': 'Article',
          '@id': url + '#article',
          mainEntityOfPage: { '@id': url + '#page' },
          headline: name,
          description,
          inLanguage: lang,
          author: publisher,
          dateModified: guideUpdated,
          publisher,
          url,
        },
      }),
      ...(hub && {
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: hub.ids.length,
          itemListElement: hub.ids.map((id, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: list[id].name,
            url: base + pathFor(lang, list[id].slug),
          })),
        },
      }),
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
              ...(article
                ? [
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: heading,
                      item: base + pathFor(lang, 'guides'),
                    },
                  ]
                : []),
              ...(parent
                ? [
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: hubText(lang, parent).name,
                      item: base + pathFor(lang, parent.slug),
                    },
                  ]
                : []),
              {
                '@type': 'ListItem',
                position: article || parent ? 3 : 2,
                name,
                item: url,
              },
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
