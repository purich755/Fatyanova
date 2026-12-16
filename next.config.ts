import type { NextConfig } from 'next';

// Сборка — всегда статический экспорт в out/ (Vercel отдаёт его как статику, GitHub Pages — тоже).
// GITHUB_PAGES=true — тот же экспорт под https://purich755.github.io/Fatyanova/ (собирает GitHub Actions).
const pages = process.env.GITHUB_PAGES === 'true';
const basePath = pages ? '/Fatyanova' : '';
// день сборки: с ним сверяется список предстоящих афиш при гидратации (lib/content.ts)
const d = new Date();
const buildDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // в родительской папке лежит свой package-lock — фиксируем корень трассировки на проекте
  outputFileTracingRoot: process.cwd(),
  output: 'export',
  trailingSlash: true,
  basePath,
  // картинки готовит scripts/build-media.mjs (AVIF + WebP); next/image везде получает свой loader (components/Photo.tsx)
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    // SITE_URL=https://домен.ru — для сборки под свой хостинг (tools/pack.mjs)
    NEXT_PUBLIC_SITE_URL: process.env.SITE_URL || (pages ? 'https://purich755.github.io/Fatyanova' : 'https://fatyanova.vercel.app'),
    NEXT_PUBLIC_BUILD_DAY: buildDay,
    // боевая сборка на свой домен — открыта для поисковиков; демо на GitHub Pages — нет
    NEXT_PUBLIC_INDEX: process.env.SITE_URL ? '1' : '',
  },
};

export default nextConfig;
