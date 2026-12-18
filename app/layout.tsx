import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { SITE } from '@/lib/data';
import built from '@/public/content/site.json';
import type { SiteContent } from '@/lib/content';
import { BASE } from '@/lib/base';
import './globals.css';
import './sections.css';
import './tabs.css';

// Шрифты — сабсеты под латиницу и русскую кириллицу (scripts/subset-fonts.mjs, OFL).
// Сразу грузятся только антиква и текстовый гротеск; моно и рукописный — по мере надобности.
const playfair = localFont({
  src: [
    { path: './fonts/playfair.woff2', weight: '400', style: 'normal' },
    { path: './fonts/playfair-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--f-playfair',
  display: 'swap',
  // запасной шрифт с подогнанными метриками — заголовок первого экрана не прыгает при подмене (CLS)
  adjustFontFallback: 'Times New Roman',
  fallback: ['Georgia', 'serif'],
});
const manrope = localFont({ src: './fonts/manrope.woff2', weight: '400 700', variable: '--f-manrope', display: 'swap', fallback: ['system-ui', 'sans-serif'] });
const plex = localFont({
  src: [
    { path: './fonts/plex-400.woff2', weight: '400' },
    { path: './fonts/plex-500.woff2', weight: '500' },
  ],
  variable: '--f-plex',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: ['Courier New', 'ui-monospace', 'monospace'],
});
const marck = localFont({ src: './fonts/marck.woff2', weight: '400', variable: '--f-marck', display: 'swap', preload: false });

const url = process.env.NEXT_PUBLIC_SITE_URL || 'https://fatyanova.vercel.app';
const indexable = process.env.NEXT_PUBLIC_INDEX === '1';
const C = (built as unknown as SiteContent).contacts;
const inn = (built as unknown as SiteContent).footer.legal?.match(/ИНН\s*(\d{10,12})/)?.[1];
// карточка организации для поисковиков (Яндекс, Google): имя, город, телефон, почта, ВКонтакте
const ld = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE.name,
  url: `${url}/`,
  logo: `${url}/apple-touch-icon.png`,
  image: `${url}/media/og.jpg`,
  description: SITE.description,
  telephone: C.phone,
  email: C.email,
  address: { '@type': 'PostalAddress', addressLocality: C.city, addressCountry: 'RU' },
  sameAs: [C.vk].filter(Boolean),
  ...(inn ? { taxID: inn, founder: { '@type': 'Person', name: 'Фатьянова Анна Александровна' } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: SITE.title,
  description: SITE.description,
  openGraph: {
    title: SITE.title,
    description: SITE.description,
    type: 'website',
    locale: 'ru_RU',
    siteName: SITE.name,
    url: `${url}/`,
    images: [{ url: `${BASE}/media/og.jpg`, width: 1200, height: 630, alt: 'Все коллективы центра у экрана «День космонавтики» в Музее Победы' }],
  },
  // демо на GitHub Pages — не в поиск; сборка на домен Анны (SITE_URL) — в поиск
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  alternates: indexable ? { canonical: '/' } : undefined,
  icons: { icon: [{ url: `${BASE}/icon.svg`, type: 'image/svg+xml' }, { url: `${BASE}/favicon-32.png`, sizes: '32x32', type: 'image/png' }], apple: `${BASE}/apple-touch-icon.png` },
};

export const viewport: Viewport = { themeColor: '#0F0D16', width: 'device-width', initialScale: 1 };

// До первой отрисовки: прелоадер «Третий звонок» — один раз за сессию (и не при reduced-motion)
const bellScript = `try{var d=document.documentElement;if(sessionStorage.getItem('fa-bell')||matchMedia('(prefers-reduced-motion: reduce)').matches)d.dataset.bell='seen';d.dataset.js='1'}catch(e){document.documentElement.dataset.bell='seen'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bellScript }} />
        {indexable && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      </head>
      <body className={`${playfair.variable} ${manrope.variable} ${plex.variable} ${marck.variable}`}>{children}</body>
    </html>
  );
}
