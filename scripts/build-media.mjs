// Готовит фото для сайта: raw/src/*.jpg → public/media/<id>-<w>.{avif,webp} + lib/media.ts
//   npm run media            — собрать недостающее
//   npm run media -- --force — пересобрать всё
// Исходники: 10 фото от клиента (концерты в Музее Победы), стоп-кадр портрета из промо-ролика VK,
// один кадр со стены VK (604 px — только маленьким), постеры трёх клипов со стены VK.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'raw/src';
const OUT = 'public/media';
const force = process.argv.includes('--force');
const WIDTHS = [480, 800, 1200, 1600, 2000];

// [id, файл, alt, обрезка {left, top, width, height} | null]
const PLAN = [
  ['blue-pair-lift', 'blue-pair-lift.jpg', 'Коллектив в синих народных костюмах кружится парами на сцене Музея Победы', null],
  ['green-jump', 'green-jump.jpg', 'Танцор в зелёной кепке в высоком прыжке над ансамблем в народных костюмах', null],
  ['lilac-ribbons', 'lilac-ribbons.jpg', 'Девушки в лиловых платьях с розовыми лентами застыли в танцевальной композиции', null],
  ['red-headbands', 'red-headbands.jpg', 'Артисты в красных повязках сидят на сцене спиной к спине и улыбаются', null],
  ['group-cosmonautics', 'group-cosmonautics.jpg', 'Общий снимок всех коллективов у экрана «День космонавтики» в Музее Победы', null],
  ['kerchiefs-line', 'kerchiefs-line.jpg', 'Ряд юных артистов в платках и кепках — сценический образ военных лет', null],
  ['wide-stage-april12', 'wide-stage-april12.jpg', 'Широкий план сцены 12 апреля: ансамбль в синих костюмах перед экраном «Из Сибири с любовью»', null],
  ['curtain-call', 'curtain-call.jpg', 'Все участники концерта аплодируют на сцене после финального номера', null],
  ['solo-zhuravli', 'solo-zhuravli.jpg', 'Солистка в белой рубахе и зелёной юбке танцует перед экраном конкурса «Журавли Победы»', null],
  ['red-gold-pairs', 'red-gold-pairs.jpg', 'Пары в красно-золотых народных костюмах танцуют на сцене', null],
  ['poster-stage-blue', 'poster-stage-blue.jpg', 'Кадр клипа: ансамбль в голубых костюмах на сцене Музея Победы', null],
  ['poster-stage-brown', 'poster-stage-brown.jpg', 'Кадр клипа: танцоры в коричневых костюмах на сцене', null],
  ['poster-stage-finale', 'poster-stage-finale.jpg', 'Кадр клипа: финальный номер в Музее Победы', null],
  // первый кадр видео в первом экране (концерт Вячеслава Макарова, ролик из чата с Анной = ролик со стены)
  ['hero-poster', 'hero-poster.jpg', 'Артисты центра на сцене концерта Вячеслава Макарова', null],
  // «Прошедшие выступления» — папки Яндекс.Диска от Анны (22–29.11.2026), по три кадра на событие
  ['makarov-1', 'makarov-8.6.jpg', 'Танцовщицы в красных топах и клетчатых брюках на концерте Вячеслава Макарова', null],
  ['makarov-2', 'makarov-22.6.jpg', 'Номер в светлых костюмах на концерте Вячеслава Макарова', null],
  ['makarov-3', 'makarov-10.6.jpg', 'Общий план сцены концерта Вячеслава Макарова', null],
  ['pyekha-1', 'pyekha-1.webp', 'Стас Пьеха с юными артистами на сцене', null],
  ['pyekha-2', 'pyekha-2.jpg', 'Коллектив в бело-голубых костюмах со Стасом Пьехой после концерта', null],
  ['pyekha-3', 'pyekha-3.jpg', 'Девушки в красно-чёрных платьях со Стасом Пьехой на сцене', null],
  ['valeriya-1', 'valeriya-1.webp', 'Концерт Валерии в Новосибирске: номер с детскими коллективами', null],
  ['valeriya-2', 'valeriya-2.jpg', 'Коллектив в голубых костюмах за кулисами концерта Валерии', null],
  ['valeriya-3', 'valeriya-3.webp', 'Народная артистка России Валерия за кулисами', null],
  ['devyatova-1', 'devyatova-1.jpg', 'Коллектив на сцене концерта Марины Девятовой', null],
  ['devyatova-2', 'devyatova-2.jpg', 'Девушки в зелёных сарафанах перед концертом Марины Девятовой', null],
  ['devyatova-3', 'devyatova-3.jpg', 'Коллектив с Мариной Девятовой после концерта', null],
  // --- файл «для сайта» и Диск, 02.12.2026 ---
  ['poster-about', 'poster-about.jpg', 'Анна Фатьянова, продюсер творческих коллективов', null],
  ['poster-event', 'poster-event.jpg', 'Кадр ролика: 2 мая 2027, концертная программа «Из Сибири с любовью. День Победы»', null],
  ['poster-sukhankina', 'poster-sukhankina.jpg', 'Кадр клипа: дети на сцене концерта Маргариты Суханкиной', null],
  ['event-poster', 'event-poster.webp', 'Афиша: концертная программа «Из Сибири с любовью. День Победы», 2 мая 2027, Музей Победы', null],
  // Музей Победы: зимняя программа (EXIF 19.01.2025) и осенняя (стоп-кадры ролика «О нас», экран с берёзами)
  ['winter-red', 'ANDR0130.jpg', 'Танцовщицы в красных и жёлтых сарафанах на сцене Музея Победы', null],
  ['winter-wide', 'ANDR0480.jpg', 'Зал Музея Победы целиком: все коллективы на сцене перед зимним экраном', null],
  ['winter-white', 'ANDR0377.jpg', 'Балет в белых платьях перед экраном «Из Сибири с любовью»', null],
  ['winter-green', 'ANDR0197.jpg', 'Танец в зелёных сарафанах, в центре солистка в красном', null],
  ['autumn-1', 'autumn-1.jpg', 'Коллектив в синих брюках и пилотках перед экраном «Из Сибири с любовью» с берёзами', null],
  ['autumn-2', 'autumn-2.jpg', 'Номер в пилотках: певица на сцене, танцоры в линии', null],
  ['autumn-3', 'autumn-3.jpg', 'Общий план сцены Музея Победы, осенняя программа', null],
  ['autumn-4', 'autumn-4.jpg', 'Танцоры в пилотках, движение номера', null],
  // звёзды: по три кадра
  ['vera-1', 'vera-8396.jpg', 'Вера Алдонина и детские коллективы на сцене Музея Победы', null],
  ['vera-2', 'vera-8107.jpg', 'Вера Алдонина поёт, перед ней балет в белых платьях', null],
  ['vera-3', 'vera-8574.jpg', 'Коллектив в сиреневых костюмах после выступления', null],
  ['sukhankina-1', 'sukh-1.jpg', 'Коллектив на сцене концерта Маргариты Суханкиной «Музыка нас связала»', null],
  ['sukhankina-2', 'sukh-2.jpg', 'Общий снимок с артистами после концерта Маргариты Суханкиной', null],
  ['sukhankina-3', 'sukh-3.jpg', 'Дети на сцене в синем свете на концерте Маргариты Суханкиной', null],
  ['turichenko-1', 'turichenko-wide.jpg', 'Концерт Кирилла Туриченко: сцена в лиловом свете', null],
  // Туриченко: новые кадры Анны 03.12.2026 вместо прежних «не оч»
  ['turichenko-2', 'turichenko-color.png', 'Кирилл Туриченко с танцовщицами в разноцветных топах на сцене', null],
  ['turichenko-3', 'turichenko-silver.png', 'Кирилл Туриченко с коллективом в серебристых и синих костюмах', null],
  ['gazmanov-1', 'gazm-screen.jpg', 'Флаг-шоу на концерте Олега Газманова', null],
  ['gazmanov-2', 'gazm-flags.jpg', 'Артистки с флагами России у сцены', null],
  ['gazmanov-3', 'gazm-stage.jpg', 'Танцоры с флагами на сцене в синем свете', null],
  // Газманов, 2025 (папка «газманов 2025», 14.10.2025)
  ['gazm25-1', 'gazm25-group.jpg', 'Олег Газманов с юными артистами с флагами России за кулисами', null],
  ['gazm25-2', 'gazm25-close.jpg', 'Олег Газманов в окружении детей с флажками', null],
  ['gazm25-3', 'gazm25-stage.jpg', 'Флаг-шоу на сцене концерта Олега Газманова, зал с флажками', null],
  // режиссёр-постановщик (фото Анны 03.12.2026)
  ['naumova', 'naumova.webp', 'Анна Андреевна Наумова, режиссёр-постановщик', { left: 40, top: 40, width: 960, height: 1200 }],
  // кадры роликов из папки «видео со сцены»
  ['poster-gazmanov-rossiya', 'poster-gazmanov-rossiya.jpg', 'Кадр видео: флаг-шоу на концерте Олега Газманова', null, 1280],
  ['poster-valeriya-metelitsa', 'poster-valeriya-metelitsa.jpg', 'Кадр видео: номер «Метелица» на концерте Валерии', null, 1280],
  ['poster-gazmanov-flags', 'poster-gazmanov-flags.jpg', 'Кадр видео: флаг-шоу на концерте Олега Газманова', null, 1280],
  ['poster-pyekha-deti-petra', 'poster-pyekha-deti-petra.jpg', 'Кадр видео: «Дети Петра» на концерте Стаса Пьехи', null, 1280],
  ['poster-pyekha-dumat', 'poster-pyekha-dumat.jpg', 'Кадр видео: «Думать о ней» на концерте Стаса Пьехи', null, 1280],
  ['poster-pyekha-final', 'poster-pyekha-final.jpg', 'Кадр видео: финал «Мы вместе» на концерте Стаса Пьехи', null, 1280],
  // галерея: папка «галерея» на Диске
  ['g-orange', 'ANDR0046.jpg', 'Девочки с оранжевыми полотнами над головой', null, 1600],
  ['g-orange-stage', 'ANDR0060.jpg', 'Номер с оранжевыми полотнами на сцене Музея Победы', null, 1600],
  ['g-orange-wide', 'ANDR0085.jpg', 'Общий план номера с полотнами', null, 1600],
  ['g-red-line', 'ANDR0106.jpg', 'Танец в красных сарафанах перед зимним экраном', null, 1600],
  ['g-red-close', 'ANDR0154.jpg', 'Солистка в красном сарафане и кокошнике', null, 1600],
  ['g-green-run', 'ANDR0188.jpg', 'Танец в зелёных и красных сарафанах', null, 1600],
  ['g-blue-kids', 'ANDR0212.jpg', 'Девочки в голубых платьях подняли руки', null, 1600],
  ['g-blue-wide', 'ANDR0259.jpg', 'Танец в голубых платьях на сцене Музея Победы', null, 1600],
  ['g-modern', 'ANDR0296.jpg', 'Современный номер в белых рубашках и тёмных брюках', null, 1600],
  ['g-white-group', 'ANDR0374.jpg', 'Балерины в белых платьях, финальная композиция', null, 1600],
  ['g-white-jump', 'ANDR0379.jpg', 'Балерины в белых платьях в движении', null, 1600],
  ['g-white-diag', 'VSN_7083.jpg', 'Балет в белых платьях, вид сверху', null, 1600],
  ['g-pink-line', 'VSN_7122.jpg', 'Танец в розовых платьях перед зрителями', null, 1600],
  ['g-flowers', 'VSN_7139.jpg', 'Номер с цветочными арками на сцене Музея Победы', null, 1600],
  ['g-pink-girls', 'VSN_7280.jpg', 'Девочки в розовых платьях и коронах', null, 1600],
  ['g-singer', 'VSN_8054.jpg', 'Певица на сцене программы «Из Сибири с любовью»', null, 1600],
  ['g-reh-1', 'VSN_6819.jpg', 'Репетиция: девочки в чёрных футболках', null, 1600],
  ['g-reh-2', 'VSN_6834.jpg', 'На репетиции перед выходом', null, 1600],
  ['g-reh-3', 'VSN_6837.jpg', 'Девочки переговариваются на репетиции', null, 1600],
  ['g-reh-4', 'VSN_6864.jpg', 'Репетиция: руки вверх', null, 1600],
  ['g-reh-5', 'VSN_6880.jpg', 'Улыбки на репетиции в Музее Победы', null, 1600],
  ['g-reh-6', 'VSN_6884.jpg', 'Коллектив на репетиции, за ним певица', null, 1600],
  ['g-reh-7', 'VSN_6974.jpg', 'Репетиция перед экраном «Журавли Победы»', null, 1600],
  ['g-back-1', 'VSN_7026.jpg', 'Балерины в белом за кулисами', null, 1600],
  ['g-back-2', 'VSN_7036.jpg', 'Балерина завязывает пуанты', null, 1600],
  ['g-back-3', 'sukh-back.jpg', 'Дети в ярких футболках перед выходом на сцену', null, 1600],
  ['g-flags-crowd', 'gazm-up.jpg', 'Флаги над площадью, артисты у ограждения', null, 1600],
];

fs.mkdirSync(OUT, { recursive: true });
const entries = [];
for (const [id, file, alt, crop, cap = 2000] of PLAN) {
  let base = sharp(path.join(SRC, file)).rotate();
  if (crop) base = base.extract(crop);
  // оригиналы с телефонов бывают 4–6 тыс. px — для сайта хватает 2000
  const buf = await base.resize({ width: cap, height: cap, fit: 'inside', withoutEnlargement: true }).toBuffer();
  const meta = await sharp(buf).metadata();
  const widths = WIDTHS.filter((w) => w < meta.width);
  widths.push(meta.width);
  const ws = [...new Set(widths)].sort((a, b) => a - b);
  for (const w of ws) {
    const img = () => sharp(buf).resize({ width: w, withoutEnlargement: true });
    const avif = `${OUT}/${id}-${w}.avif`;
    const webp = `${OUT}/${id}-${w}.webp`;
    if (force || !fs.existsSync(avif)) await img().avif({ quality: 52, effort: 6 }).toFile(avif);
    if (force || !fs.existsSync(webp)) await img().webp({ quality: 74, effort: 6 }).toFile(webp);
  }
  entries.push({ id, w: meta.width, h: meta.height, widths: ws, alt });
  const kb = ws.map((w) => Math.round(fs.statSync(`${OUT}/${id}-${w}.avif`).size / 1024)).join('/');
  console.log(id, `${meta.width}x${meta.height}`, 'avif KB', kb);
}

// партнёры: знак ТтАС в круг, «Митис Медиа» — тёмный вариант для светлой бумаги
fs.mkdirSync(`${OUT}/partners`, { recursive: true });
const ttas = await sharp('raw/disk/files/партнеры/ТтАС/можно в круг лого .jpg').extract({ left: 0, top: 170, width: 935, height: 1130 }).extend({ left: 98, right: 97, extendWith: 'copy' }).toBuffer();
await sharp(ttas).resize(320, 320, { fit: 'cover' }).webp({ quality: 84 }).toFile(`${OUT}/partners/ttas.webp`);
await sharp('raw/disk/files/партнеры/митис выбир какая лучше/Митис Медиа Лого 2026 2.png').resize(760).webp({ quality: 88 }).toFile(`${OUT}/partners/mitis.webp`);

// партнёры 03.12.2026: тёмные знаки на прозрачном (белый/чёрный фон → альфа), Яна — её плитка как есть
const ink = async (src, out, w, invert) => {
  const pre = await sharp(src).flatten({ background: invert ? '#000' : '#fff' }).trim({ threshold: 24 }).toBuffer();
  const g = sharp(pre).greyscale();
  const alpha = await (invert ? g : g.negate()).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
  await sharp({ create: { width: alpha.info.width, height: alpha.info.height, channels: 3, background: '#17151c' } })
    .joinChannel(alpha.data, { raw: { width: alpha.info.width, height: alpha.info.height, channels: 1 } })
    .png().toBuffer().then((b) => sharp(b).resize(w, null, { withoutEnlargement: true }).webp({ quality: 90 }).toFile(out));
};
// логотип, который Пётр Колчин прислал сам (Диск Анны, 14.12.2026)
await ink('raw/partners/kolchin-2026.jpg', `${OUT}/partners/kolchin.webp`, 520, false);
await ink('raw/partners/mks.png', `${OUT}/partners/mks.webp`, 420, true);
await sharp('raw/partners/museum.png').trim({ threshold: 1 }).resize(480).webp({ quality: 90 }).toFile(`${OUT}/partners/museum.webp`);
await sharp('raw/partners/yana.jpg').resize(240).webp({ quality: 88 }).toFile(`${OUT}/partners/yana.webp`);
await sharp('raw/src/naumova.webp').extract({ left: 80, top: 40, width: 580, height: 580 }).resize(240).webp({ quality: 86 }).toFile(`${OUT}/partners/naumova.webp`);

// Open Graph — обычный JPEG 1200×630
await sharp(path.join(SRC, 'group-cosmonautics.jpg')).resize(1200, 630, { fit: 'cover', position: 'south' }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/og.jpg`);

const ts = `// Сгенерировано scripts/build-media.mjs — не править руками.
export type MediaId = ${entries.map((e) => `'${e.id}'`).join(' | ')};
export type MediaItem = { id: MediaId; w: number; h: number; widths: number[]; alt: string };
export const MEDIA: Record<MediaId, MediaItem> = ${JSON.stringify(Object.fromEntries(entries.map((e) => [e.id, e])), null, 2)};
`;
fs.mkdirSync('lib', { recursive: true });
fs.writeFileSync('lib/media.ts', ts);
// для админки: какие встроенные фото есть и их размеры (миниатюры и проверка ссылок)
fs.mkdirSync('public/content', { recursive: true });
fs.writeFileSync('public/content/media.json', JSON.stringify(Object.fromEntries(entries.map((e) => [e.id, { w: e.w, h: e.h, widths: e.widths, alt: e.alt }]))));
console.log('lib/media.ts', entries.length);
