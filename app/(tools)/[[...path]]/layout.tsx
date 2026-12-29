import { Analytics } from '@/components/Analytics';
import { VERIFICATION } from '@/lib/site';
import { route } from '@/lib/image/locales';
import '../tools.css';
export const metadata = {
  other: { 'google-adsense-account': 'ca-pub-2847198878846961' },
  verification: {
    google: VERIFICATION.google,
    other: { 'naver-site-verification': VERIFICATION.naver },
  },
};
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ path?: string[] }>;
}) {
  const lang = route((await params).path)?.lang ?? 'en';
  return (
    <html lang={lang}>
      <head>
        <Analytics />
      </head>
      <body>{children}</body>
    </html>
  );
}
