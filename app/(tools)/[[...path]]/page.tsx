import { notFound } from 'next/navigation';
import { SITE } from '@/lib/site';
import {
  langs,
  slugs,
  pathFor,
  route,
  alternatives,
} from '@/lib/image/locales';
import { seo } from '@/lib/image/i18n';
import ToolSite from '@/components/tools/ToolSite';
type Props = { params: Promise<{ path?: string[] }> };
export function generateStaticParams() {
  return langs.flatMap((l) =>
    slugs.map((s) => ({ path: pathFor(l, s).split('/').filter(Boolean) })),
  );
}
async function get({ params }: Props) {
  return route((await params).path) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const { lang, slug } = await get(props);
  const { title, description, locale } = seo(lang, slug);
  const url = SITE.url + pathFor(lang, slug);
  return {
    title,
    description,
    alternates: { canonical: url, languages: alternatives(SITE.url, slug) },
    openGraph: {
      url,
      title,
      description,
      locale,
      siteName: 'autokca',
      type: slug.startsWith('guides/') ? 'article' : 'website',
    },
    twitter: { card: 'summary', title, description },
  };
}
export default async function Page(props: Props) {
  const { lang, slug } = await get(props);
  return (
    <ToolSite initial={lang} slug={slug} email={SITE.email} base={SITE.url} />
  );
}
