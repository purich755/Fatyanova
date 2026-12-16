// Сборка сайта для обычного хостинга с PHP (сайт + админка в одной папке).
//   SITE_URL=https://домен.ru node tools/pack.mjs          → deploy/site/ и deploy/fatyanova-site.zip
//   node tools/pack.mjs --no-build                          → только перекладывает уже собранный out/
// В архиве: статический сайт из out/, папка admin/ (без config.php и без резервных копий).
// При обновлении сайта на хостинге НЕ заливайте поверх content/site.json и content/uploads/ —
// там правки Анны. Для обновления есть deploy/update.zip — в нём этих файлов нет.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dst = path.join(root, 'deploy', 'site');
const noBuild = process.argv.includes('--no-build');

if (!noBuild) {
  if (!process.env.SITE_URL) console.warn('! SITE_URL не задан — в canonical и sitemap будет адрес по умолчанию');
  const env = { ...process.env };
  delete env.GITHUB_PAGES; // на своём хостинге сайт живёт в корне домена
  execSync('npx next build', { cwd: root, stdio: 'inherit', env });
}

fs.rmSync(path.join(root, 'deploy'), { recursive: true, force: true });
fs.cpSync(path.join(root, 'out'), dst, { recursive: true });
fs.cpSync(path.join(root, 'admin'), path.join(dst, 'admin'), {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(path.join(root, 'admin'), src).replace(/\\/g, '/');
    if (rel === 'config.php') return false;
    if (rel.startsWith('data/') && rel !== 'data/.htaccess') return false;
    return true;
  },
});
fs.rmSync(path.join(dst, 'content', 'uploads', '.gitkeep'), { force: true });

// общий .htaccess сайта
fs.writeFileSync(
  path.join(dst, '.htaccess'),
  `# Сайт Анны Фатьяновой — общие правила для Apache
Options -Indexes
DirectoryIndex index.html index.php
AddDefaultCharset utf-8
ErrorDocument 404 /404.html

<IfModule mod_mime.c>
  AddType image/avif .avif
  AddType image/webp .webp
  AddType font/woff2 .woff2
  AddType video/mp4 .mp4
  AddType application/json .json
</IfModule>

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/plain text/css text/xml application/xml application/json application/javascript text/javascript image/svg+xml
</IfModule>

<IfModule mod_headers.c>
  <FilesMatch "\\.(avif|webp|jpg|png|svg|woff2|mp4)$">
    Header set Cache-Control "public, max-age=2592000"
  </FilesMatch>
  <If "%{REQUEST_URI} =~ m#^/_next/static/#">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </If>
  <FilesMatch "\\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
`,
);

// поисковики: robots.txt, sitemap.xml и ключ IndexNow (Яндекс, Bing) — только для сборки на свой домен
const site = (process.env.SITE_URL || '').replace(/\/+$/, '');
if (site) {
  fs.writeFileSync(path.join(dst, 'robots.txt'), `User-agent: *\nDisallow: /admin/\n\nSitemap: ${site}/sitemap.xml\n`);
  const day = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    path.join(dst, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}/</loc><lastmod>${day}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n</urlset>\n`,
  );
  const key = fs.readFileSync(path.join(root, 'tools', 'indexnow-key.txt'), 'utf8').trim();
  fs.writeFileSync(path.join(dst, `${key}.txt`), key);
  // файлы подтверждения прав в Яндекс.Вебмастере и Google Search Console
  for (const f of fs.readdirSync(path.join(root, 'tools', 'site-verify'))) fs.copyFileSync(path.join(root, 'tools', 'site-verify', f), path.join(dst, f));
} else {
  fs.writeFileSync(path.join(dst, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
}

// архивы: полный (первая установка) и обновление (без content/site.json и uploads)
const zip = (name, exclude) => {
  const out = path.join(root, 'deploy', name);
  const ps = `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; ` +
    `$src='${dst.replace(/'/g, "''")}'; $zip=[System.IO.Compression.ZipFile]::Open('${out.replace(/'/g, "''")}','Create'); ` +
    `Get-ChildItem -LiteralPath $src -Recurse -File -Force | ForEach-Object { $rel=$_.FullName.Substring($src.Length+1).Replace('\\','/'); ` +
    `if (${exclude.map((e) => `-not $rel.StartsWith('${e}')`).join(' -and ') || '$true'}) { [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$_.FullName,$rel) } }; $zip.Dispose()`;
  execSync(`powershell -NoProfile -Command "${ps.replace(/"/g, '\\"')}"`, { stdio: 'inherit' });
  console.log(`${name}: ${(fs.statSync(out).size / 1048576).toFixed(1)} МБ`);
};
if (process.platform === 'win32') {
  zip('fatyanova-site.zip', []);
  zip('update.zip', ['content/site.json', 'content/uploads/']);
} else {
  execSync(`cd "${dst}" && zip -qr ../fatyanova-site.zip . && zip -qr ../update.zip . -x "content/site.json" "content/uploads/*"`, { stdio: 'inherit' });
}
console.log('Готово: deploy/site/');
