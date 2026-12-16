// Клик-тесты главной: node tools/interact.mjs [url]   (по умолчанию dev 8650)
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';

const url = process.argv[2] || process.env.URL || 'http://localhost:8650/';
let fails = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};

async function run(vp, label, opts = {}) {
  console.log(`\n== ${label} ${vp.width}×${vp.height}${opts.reduced ? ' reduced' : ''}`);
  const ctx = await chromium.launchPersistentContext(path.join(os.tmpdir(), 'fatyanova-int-' + label), {
    channel: 'chrome',
    headless: true,
    viewport: vp,
    isMobile: vp.width < 700,
    hasTouch: vp.width < 700,
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference',
    // HOST_RULES='MAP annafatyanova.ru 37.140.192.74' — проверить сайт на хостинге до того, как заработает DNS
    ...(process.env.HOST_RULES ? { args: ['--host-resolver-rules=' + process.env.HOST_RULES], ignoreHTTPSErrors: true } : {}),
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.addInitScript(() => sessionStorage.clear());
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  const go = (sel) =>
    page.evaluate((sel) => {
      const el = document.querySelector(sel);
      const box = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el;
      const y = box.getBoundingClientRect().top + scrollY;
      window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
    }, sel);

  // прелоадер и занавес
  if (!opts.reduced) {
    const pl = await page.locator('.pl').count();
    ok('прелоадер показан в первый визит', pl === 1);
  }
  await page.waitForFunction(() => !document.querySelector('.pl'), null, { timeout: 6000 }).catch(() => {});
  ok('прелоадер ушёл', (await page.locator('.pl').count()) === 0, `${Date.now() - t0} мс`);
  await page.waitForTimeout(1800);
  const hero = await page.evaluate(() => {
    const veil = document.querySelector('.hero-veil');
    const r = veil.getBoundingClientRect();
    const v = document.querySelector('.hero-video');
    return { veilBottom: r.bottom, hidden: getComputedStyle(veil).display === 'none', src: v.currentSrc || v.src, drapes: document.querySelectorAll('.drape, .valance').length };
  });
  ok('шторы убраны', hero.drapes === 0);
  ok('завеса ушла, сцена открыта', hero.hidden || hero.veilBottom <= 1, `низ завесы ${Math.round(hero.veilBottom)}`);
  if (!opts.reduced) {
    await page.waitForTimeout(1500);
    const vs = await page.evaluate(() => {
      const v = document.querySelector('.hero-video');
      return { src: (v.currentSrc || v.src).split('/').pop(), playing: !v.paused && v.readyState > 2 };
    });
    ok('видео в первом экране играет', vs.playing && /hero-(720|480)\.mp4/.test(vs.src), vs.src);
  } else {
    ok('reduced: видео не грузится', !hero.src);
  }

  // оглавление → якорь
  if (vp.width >= 900) {
    await go('#program');
    await page.waitForTimeout(500);
    // не locator.click(): Playwright сам докручивает элемент нативно и спорит с Lenis
    const b = await page.locator('.toc-row[href="#about"]').boundingBox();
    await page.mouse.click(b.x + 40, b.y + b.height / 2);
    await page.waitForTimeout(1900);
    const top = await page.evaluate(() => document.querySelector('#about').getBoundingClientRect().top);
    ok('оглавление ведёт к «О нас»', Math.abs(top) < 30, `top ${top.toFixed(0)}`);
  }

  // билеты
  await go('#case');
  await page.waitForTimeout(600);
  await page.locator('#tk-apr').click();
  await page.waitForTimeout(300);
  const tk = await page.evaluate(() => ({
    sel: document.querySelector('#tk-apr').getAttribute('aria-selected'),
    txt: document.querySelector('#case-panel').textContent,
  }));
  ok('апрельский билет выбран', tk.sel === 'true' && tk.txt.includes('Земля, встречай'));
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  ok('стрелка переключает билет', (await page.locator('#tk-nov').getAttribute('aria-selected')) === 'true');
  await page.waitForTimeout(500);
  const nf = await page.evaluate(() => [...document.querySelectorAll('.cf img')].map((i) => (i.currentSrc || i.src).split('/').pop()).join(' '));
  ok('у осенней программы свои кадры', /autumn-/.test(nf), nf.slice(0, 80));

  // звёзды
  await go('#stars');
  await page.waitForTimeout(900);
  ok('восемь звёзд', (await page.locator('.star').count()) === 8);
  if (vp.width >= 900) {
    await page.locator('.star').nth(7).hover();
    await page.waitForTimeout(500);
    const nm = await page.locator('.sky-card-name').textContent();
    ok('наведение на звезду меняет карточку', nm === 'Олег Газманов', nm);
    await page.locator('.star').nth(4).focus();
    await page.waitForTimeout(300);
    ok('звезда с клавиатуры', (await page.locator('.sky-card-name').textContent()) === 'Валерия');
  } else {
    ok('мобильный список звёзд', (await page.locator('.star-row').count()) === 8);
  }
  const past = await page.evaluate(() => [...document.querySelectorAll('.past-item')].map((li) => li.querySelectorAll('.past-ph').length));
  ok('архив: у каждого события три кадра', past.length === 9 && past.every((n) => n === 3), past.join(','));
  await go('#past-devyatova');
  await page.waitForTimeout(700);
  const pb = await page.locator('#past-devyatova .past-ph').first().boundingBox();
  await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await page.waitForTimeout(900);
  const pc = (await page.locator('.lb-count').textContent().catch(() => '')) || '';
  ok('фото из архива открывается в лайтбоксе', pc.includes('01 / 03'), pc);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  // услуги: аккордеон на мобильных
  if (vp.width < 900) {
    await go('#services');
    await page.waitForTimeout(500);
    await page.locator('.svc-row').nth(2).click();
    await page.waitForTimeout(700);
    const h = await page.evaluate(() => document.querySelectorAll('.svc-panel')[2].getBoundingClientRect().height);
    ok('аккордеон раскрывается', h > 100, `${h.toFixed(0)} px`);
  }

  // галерея: фильтр, лайтбокс
  await go('#gallery');
  await page.waitForTimeout(800);
  await page.locator('.chip', { hasText: 'За кулисами' }).click();
  await page.waitForTimeout(900);
  const vis = await page.evaluate(() => [...document.querySelectorAll('.frame')].filter((f) => !f.hidden).length);
  ok('фильтр «За кулисами»', vis === 10, `${vis} кадра`);
  await page.locator('.chip', { hasText: 'Все' }).click();
  await page.waitForTimeout(900);
  await page.locator('.frame:not([hidden]) .frame-btn').nth(1).click();
  await page.waitForTimeout(900);
  ok('лайтбокс открыт', (await page.locator('.lb').count()) === 1);
  const c1 = await page.locator('.lb-count').textContent();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  const c2 = await page.locator('.lb-count').textContent();
  ok('стрелка листает', c1 !== c2, `${c1} → ${c2}`);
  const lock = await page.evaluate(() => document.documentElement.style.overflow);
  ok('скролл заблокирован', lock === 'hidden');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  ok('Esc закрывает', (await page.locator('.lb').count()) === 0);

  // видео
  await go('.vids');
  await page.waitForTimeout(1500);
  const playing = await page.evaluate(() => [...document.querySelectorAll('.vid video')].filter((v) => !v.paused).length);
  ok(opts.reduced ? 'видео не играют сами (reduced)' : 'видео в зоне видимости играют', opts.reduced ? playing === 0 : playing >= 1, `${playing}`);
  await page.locator('.vid-sound').first().click();
  await page.waitForTimeout(300);
  const muted = await page.evaluate(() => [...document.querySelectorAll('.vid video')].map((v) => v.muted));
  ok('звук включается у одного', muted.filter((m) => !m).length === 1);

  // финал
  await go('#contacts');
  await page.waitForTimeout(1500);
  const tel = await page.locator('.cc-phone').getAttribute('href');
  ok('телефон tel:', tel === 'tel:+79130060936');
  const ch = await page.evaluate(() => [...document.querySelectorAll('#contacts a')].map((a) => a.getAttribute('href')));
  ok('в финале VK, WhatsApp и почта', ['https://vk.ru/club231764263', 'https://wa.me/79130060936', 'mailto:89130060936@ya.ru'].every((h) => ch.includes(h)), ch.join(' '));
  ok('событие 2 мая', (await page.locator('#events .next-day').textContent()) === '2');
  const pn = (await page.locator('.partner-name').allTextContents()).slice(0, 3).join('|');
  ok('партнёров семь, первые — Музей Победы, ТтАС, Наумова', (await page.locator('.partner').count()) === 7 && pn === 'Музей Победы|НП Театр танца Андрея Степанова|Наумова Анна Андреевна', pn);
  ok('блок «Режиссёр‑постановщик» стоит перед «Профессиональной поддержкой»', await page.evaluate(() => { const r = [...document.querySelectorAll('.why-row dt')].map((d) => d.textContent); return r.indexOf('Режиссёр‑постановщик') === r.indexOf('Профессиональная поддержка') - 1; }));
  ok('оглавление: «Познакомимся?»', (await page.locator('#program-title').textContent()).trim() === 'Познакомимся?');
  ok('концертных записей пять, вертикальных клипов пять', (await page.locator('.concert').count()) === 5 && (await page.locator('.vid').count()) === 5);
  await go('.concerts');
  await page.waitForTimeout(600);
  await page.locator('.concert .vcard-play').nth(1).click();
  await page.waitForTimeout(2500);
  const cv = await page.evaluate(() => { const v = document.querySelector('.concert video'); return { src: v.currentSrc.split('/').pop(), t: v.currentTime }; });
  ok('концертная запись запускается', cv.src === 'valeriya-metelitsa.mp4' && cv.t > 0.2, cv.src + ' ' + cv.t.toFixed(1));
  ok('предложений десять', (await page.locator('.svc').count()) === 10);
  // вкладки всегда наверху (голосовое Анны 14.12.2026): на телефоне — вторая строка шапки, листается
  const tabs = (await page.locator('.hdr-nav .hdr-link').allTextContents()).join('|');
  ok('восемь вкладок по порядку', tabs === 'О нас|События|Галерея|Из Сибири с любовью|Выступления со звёздами|Партнёры|Что мы предлагаем|Контакты', tabs);
  await go('#top');
  await page.waitForTimeout(600);
  await page.locator('.hdr-nav .hdr-link', { hasText: 'Партнёры' }).evaluate((a) => a.click());
  await page.waitForTimeout(2400);
  const hh = await page.evaluate(() => document.querySelector('.hdr').getBoundingClientRect().bottom);
  const pt = await page.evaluate(() => document.querySelector('#partners').getBoundingClientRect().top);
  ok('вкладка ведёт к партнёрам, шапка видна', pt > -60 && pt < hh + 10 && hh > 40, `шапка ${Math.round(hh)}, раздел ${Math.round(pt)}`);
  ok('вкладка «Партнёры» подсвечена', (await page.locator('.hdr-link[aria-current="true"]').allTextContents()).join() === 'Партнёры');
  await go('#about');
  await page.waitForTimeout(700);
  await page.locator('.about .vcard-play').click();
  await page.waitForTimeout(2500);
  const av = await page.evaluate(() => {
    const v = document.querySelector('.about video');
    return { src: v.currentSrc.split('/').pop(), t: v.currentTime };
  });
  ok('ролик «О нас» запускается', av.src === 'about.mp4' && av.t > 0.2, `${av.t.toFixed(1)} с`);
  await go('#events');
  await page.waitForTimeout(700);
  await page.locator('.next-poster-btn').click();
  await page.waitForTimeout(800);
  ok('афиша открывается', (await page.locator('.lb').count()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  ok('нет горизонтального скролла', ov.sw <= ov.iw, `${ov.sw}/${ov.iw}`);
  ok('нет ошибок в консоли', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

await run({ width: 1440, height: 900 }, 'desk');
await run({ width: 390, height: 844 }, 'mob');
await run({ width: 1440, height: 900 }, 'desk-rm', { reduced: true });
console.log(fails ? `\n${fails} провал(ов)` : '\nвсё зелёное');
process.exit(fails ? 1 : 0);
