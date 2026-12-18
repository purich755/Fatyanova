// e2e админки: node tools/pack.mjs --no-build; php -S 127.0.0.1:8652 -t deploy/site; node tools/admin-e2e.mjs
// Пароль — в raw/admin-test-password.txt (php deploy/site/admin/tools/set-password.php "…"). Меняет deploy/site/content/site.json.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:8652';
const PASS = fs.readFileSync('raw/admin-test-password.txt', 'utf8').trim();
const IMG = ['raw/src/ANDR0046.jpg', 'raw/src/ANDR0060.jpg', 'raw/src/ANDR0085.jpg'];
let fails = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) fails++; };
const json = async () => (await fetch(`${BASE}/content/site.json?t=${Date.now()}`)).json();

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
page.on('dialog', (d) => d.accept());
page.on('requestfailed', (r) => console.log('   ! не загрузилось:', r.url().slice(0, 120), r.failure()?.errorText));

// вход: неверный пароль, потом верный
await page.goto(`${BASE}/admin/`);
ok('без входа — на страницу входа', page.url().includes('login.php'));
await page.fill('input[name=password]', 'wrong-password');
await page.click('button[type=submit]');
ok('неверный пароль — сообщение', (await page.textContent('.note--err'))?.includes('Неверный пароль'));
await page.fill('input[name=password]', PASS);
await page.click('button[type=submit]');
await page.waitForSelector('.card');
ok('вкладки из схемы', (await page.locator('#tabs .tab').count()) === 10, String(await page.locator('#tabs .tab').count()));
await page.click('.tab[data-tab=events]');
await page.waitForSelector('article.card');
ok('вошли, видна афиша', (await page.locator('article.card').count()) === 1);
ok('бейдж «На сайте»', (await page.textContent('.badge')) === 'На сайте');

const choose = async (btn, files) => {
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), btn.click()]);
  await fc.setFiles(files);
};
const waitToast = async (re) => {
  await page.waitForFunction((r) => { const t = document.querySelector('#toast'); return t && !t.hidden && new RegExp(r).test(t.textContent); }, re.source, { timeout: 60000 });
  return page.textContent('#toast');
};

// новая афиша
const before = await json();
await page.click('text=+ Добавить афишу');
const card = page.locator('article.card').first();
await card.locator('input[type=date]').fill('2027-06-12');
await card.locator('input[placeholder="Москва"]').fill('Новосибирск');
await card.locator('input[placeholder^="Музей"]').fill('ДК Железнодорожников');
await card.locator('input[placeholder^="Из Сибири"]').fill('Летний *гала‑концерт*');
await card.locator('textarea').fill('Первый абзац.\n\nВторой абзац.');
ok('панель сохранения появилась', await page.isVisible('#savebar'));
await choose(card.locator('text=Загрузить афишу'), IMG[0]);
console.log('  ', await waitToast(/загружено|Не забудьте/i));
ok('миниатюра афиши', await card.locator('.photo img').count() === 1);
// пустая дата у ещё одной — сохранение должно подсказать
await page.click('#saveBtn');
console.log('  ', await waitToast(/Сохранено/));
let c = await json();
ok('на сервере 2 афиши', c.events.length === 2, c.events.map((e) => e.date).join(', '));
const ne = c.events.find((e) => e.title.includes('гала'));
ok('афиша с фото и двумя размерами', ne?.poster?.set?.length === 2, JSON.stringify(ne?.poster?.set));
ok('файлы фото на месте', ne && ne.poster.set.every(([, s]) => fs.existsSync('deploy/site/' + s)));
ok('updated сменился', c.updated !== before.updated);

// проверка пустого поля
await page.click('text=+ Добавить афишу');
await page.click('#saveBtn');
console.log('  ', await waitToast(/укажите дату/));
ok('без даты не сохраняет', (await json()).events.length === 2);
await page.locator('article.card').first().locator('text=Удалить афишу').click();
await page.click('#modalYes');
ok('после удаления пустой — правок нет', !(await page.isVisible('#savebar')));

// галерея: два фото
await page.click('.tab[data-tab=gallery]');
await page.selectOption('select[aria-label="Раздел для новых фото"]', 'За кулисами');
await choose(page.locator('text=+ Добавить фото'), [IMG[1], IMG[2]]);
console.log('  ', await waitToast(/Загружено 2/));
ok('в галерее 49 кадров', (await page.locator('.tile').count()) === 49);
await page.locator('.tile').first().locator('input').fill('Перед выходом на сцену');
await page.locator('.tile').nth(1).locator('button[aria-label^="Переставить позже"]').click();
await page.click('#saveBtn');
await waitToast(/Сохранено/);
c = await json();
ok('галерея 49, первые — «За кулисами»', c.gallery.length === 49 && c.gallery[0].tag === 'За кулисами' && c.gallery[0].caption === 'Перед выходом на сцену');

// звёзды: новая звезда
await page.click('.tab[data-tab=stars]');
await page.click('text=+ Новая звезда');
const star = page.locator('details.star').last();
await star.locator('input[placeholder="Олег Газманов"]').fill('Тестовая Звезда');
await star.locator('input[placeholder^="Флаг"]').fill('Совместный номер на гала‑концерте.');
await star.locator('input[placeholder^="Юбилейный"]').fill('Гала‑концерт в Новосибирске');
await choose(star.locator('text=+ Фото'), IMG);
await waitToast(/Загружено 3/);
await page.click('#saveBtn');
await waitToast(/Сохранено/);
c = await json();
ok('звёзд 9, у новой 3 фото', c.stars.length === 9 && c.stars[8].events[0].photos.length === 3);

// полный доступ: тексты первого экрана, контакты, партнёр, видео
await page.click('.tab[data-tab=hero]');
await page.locator('.field:has(.field__label:text-is("Текст под заголовком")) textarea').fill('Новый текст под заголовком от Анны.');
await page.click('.tab[data-tab=contacts]');
await page.locator('.field:has(.field__label:text-is("Телефон")) input').fill('+7 (999) 111-22-33');
await page.click('.tab[data-tab=partners]');
await page.click('text=+ Добавить партнёра');
const np = page.locator('details.item').last();
await np.locator('.field:has(.field__label:text-is("Название или имя")) input').fill('Тестовый партнёр');
await choose(np.locator('text=Загрузить фото'), 'raw/partners/kolchin-2026.jpg');
await waitToast(/загружено/i);
await page.click('.tab[data-tab=gallery]');
await choose(page.locator('text=+ Добавить запись'), 'public/media/video/gazmanov-rossiya.mp4');
console.log('  ', await waitToast(/Видео загружено/));
await page.click('#saveBtn');
console.log('  ', await waitToast(/Сохранено|:/));
c = await json();
ok('сохранились текст, телефон, партнёр, видео', c.hero.lead.startsWith('Новый текст') && c.contacts.phone.includes('999') && c.partners.length === 8 && c.concerts.length === 6 && c.concerts[5].src.startsWith('/content/uploads/vid-') && typeof c.concerts[5].poster === 'object', JSON.stringify([c.partners.length, c.concerts.length, c.concerts[5]?.src]));
// ссылка с ошибкой — сервер не пускает
await page.click('.tab[data-tab=contacts]');
await page.locator('.field:has(.field__label:text-is("ВКонтакте — ссылка")) input').fill('vk.com/без-протокола');
await page.click('#saveBtn');
console.log('  ', await waitToast(/https/));
await page.locator('.field:has(.field__label:text-is("ВКонтакте — ссылка")) input').fill('https://vk.ru/club231764263');
ok('после исправления ссылки правок нет', !(await page.isVisible('#savebar')));

// сайт показывает правки
const site = await ctx.newPage();
const serr = [];
site.on('pageerror', (e) => serr.push(e.message));
site.on('console', (m) => m.type() === 'error' && serr.push(m.text().slice(0, 200)));
await site.goto(BASE + '/', { waitUntil: 'load' });
await site.waitForFunction(() => document.querySelectorAll('.next-card').length === 2, null, { timeout: 15000 }).catch(() => {});
ok('на сайте 2 афиши', (await site.locator('.next-card').count()) === 2);
ok('новая афиша с курсивом', (await site.locator('.next-title em').allTextContents()).some((t) => t.includes('гала')));
ok('два абзаца описания', (await site.locator('.next-card').nth(1).locator('.next-lead').count()) === 2);
ok('плашка — ближайшая (2 мая 2027)', (await site.textContent('.hero-next')).includes('2 мая 2027'));
ok('галерея 49 кадров', (await site.locator('.frame').count()) === 49);
ok('первый кадр — загруженный', ((await site.locator('.frame img').first().getAttribute('src')) || '').includes('content/uploads/'));
ok('9 звёзд в созвездии', (await site.locator('.star-row').count()) === 9, String(await site.locator('.star-row').count()));
ok('архив: 10 выступлений', (await site.locator('[id^="past-"]').count()) === 10);
ok('первый экран: новый текст', (await site.textContent('.hero')).includes('Новый текст под заголовком'));
ok('телефон в шапке', (await site.textContent('.hdr-tel')).includes('111-22-33'));
ok('8 партнёров', (await site.locator('.partner').count()) === 8);
ok('6 концертных записей', (await site.locator('.concert').count()) === 6);
ok('блока «Путь» нет', (await site.locator('#steps, .steps').count()) === 0);
ok('сайт без ошибок в консоли', serr.length === 0, serr.join(' | '));
await site.screenshot({ path: 'raw/admin-site-events.png', fullPage: false });
await site.locator('#events').scrollIntoViewIfNeeded();
await site.waitForTimeout(1500);
await site.screenshot({ path: 'raw/admin-site-events2.png' });

// история: вернуть версию до звезды
await page.click('.tab[data-tab=history]');
await page.waitForSelector('.hist__row');
const rows = await page.locator('.hist__row').count();
ok('в истории ≥4 копий', rows >= 4, String(rows));
// вторая сверху — копия до сохранения новой звезды
await page.locator('.hist__row').nth(1).locator('text=Вернуть').click();
await page.click('#modalYes');
await waitToast(/прежняя версия/);
c = await json();
ok('откат: звёзд снова 8', c.stars.length === 8);

// пароль: неверный текущий
await page.click('[data-tab=password]');
await page.fill('input[autocomplete=current-password]', 'nope-nope');
await page.fill('input[autocomplete=new-password] >> nth=0', 'new-password-123');
await page.fill('input[autocomplete=new-password] >> nth=1', 'new-password-123');
await page.click('text=Сменить пароль');
console.log('  ', await waitToast(/неверно/));

// телефон: скриншоты
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() });
const mp = await m.newPage();
await mp.goto(`${BASE}/admin/#events`);
await mp.waitForSelector('article.card');
await mp.screenshot({ path: 'raw/admin-m-events.png', fullPage: false });
await mp.goto(`${BASE}/admin/#gallery`);
await mp.waitForSelector('.tile');
await mp.screenshot({ path: 'raw/admin-m-gallery.png' });
await page.click('.tab[data-tab=events]');
await page.waitForSelector('article.card');
await page.screenshot({ path: 'raw/admin-d-events.png' });
await page.click('.tab[data-tab=gallery]');
await page.screenshot({ path: 'raw/admin-d-gallery.png' });
await page.click('.tab[data-tab=stars]');
await page.locator('details.star').first().locator('summary').click();
await page.screenshot({ path: 'raw/admin-d-stars.png' });

// 400 — ожидаемый ответ на неверный текущий пароль
const real = errs.filter((e) => !e.includes('status of 400'));
ok('админка без ошибок в консоли', real.length === 0, real.join(' | '));
await browser.close();
console.log(fails ? `\nПРОВАЛОВ: ${fails}` : '\nВсё зелёное');
process.exit(fails ? 1 : 0);
