/* Админка сайта Анны Фатьяновой.
 * Афиши, галерея, «Со звёздами», история версий и смена пароля.
 * Всё содержимое — один файл content/site.json: правки копятся здесь и уходят на сайт кнопкой «Сохранить».
 * Фото загружаются сразу при выборе (сервер пережимает их в два размера), но на сайте появляются после сохранения. */
'use strict';

(() => {
  const CSRF = document.querySelector('meta[name="csrf"]').content;
  const TAGS = ['На сцене', 'За кулисами', 'Со звёздами'];
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  const S = {
    content: null, // то, что сейчас на экране (с несохранёнными правками)
    saved: '', // JSON последней сохранённой версии
    rev: '',
    media: {}, // встроенные фото сайта: id → {w, h, widths, alt}
    uploadLimit: 8 << 20,
    tab: 'hero',
    schema: null,
    videoLimit: 8 << 20,
    closed: new Set(), // свёрнутые вручную пункты коротких списков
    galleryFilter: 'Все',
    newTag: 'На сцене',
    open: new Set(), // раскрытые карточки звёзд
    busy: false,
  };

  const $ = (s, r = document) => r.querySelector(s);
  const page = $('#page');

  /* ---------- мелкие помощники ---------- */
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
    return n;
  }
  const rid = (p) => `${p}-${Math.random().toString(16).slice(2, 8)}`;
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const dateText = (iso) => {
    const [y, m, d] = (iso || '').split('-').map(Number);
    return y ? `${d} ${MONTHS[m - 1]} ${y}` : '';
  };
  const plural = (n, one, few, many) => {
    const a = Math.abs(n) % 100, b = a % 10;
    return `${n} ${a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many}`;
  };

  /** миниатюра: встроенное фото — из папки media/, загруженное — меньший вариант из content/uploads/ */
  function thumb(img) {
    if (!img) return '';
    if (typeof img === 'string') {
      const m = S.media[img];
      if (!m) return '';
      const w = m.widths.find((x) => x >= 480) || m.widths[m.widths.length - 1];
      return `../media/${img}-${w}.webp`;
    }
    return '../' + ((img.set && img.set[0] && img.set[0][1]) || img.src);
  }

  /* ---------- сервер ---------- */
  async function api(action, { method = 'GET', body, form } = {}) {
    const opt = { method, headers: { 'X-CSRF-Token': CSRF }, credentials: 'same-origin' };
    if (body) {
      opt.headers['Content-Type'] = 'application/json';
      opt.body = JSON.stringify(body);
    } else if (form) opt.body = form;
    let res, data;
    try {
      res = await fetch(`api.php?action=${action}`, opt);
    } catch {
      throw new Error('Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.');
    }
    try {
      data = await res.json();
    } catch {
      throw new Error(res.status === 413 ? 'Фото слишком большое для хостинга.' : 'Сервер ответил непонятно. Обновите страницу и попробуйте ещё раз.');
    }
    if (res.status === 401) {
      S.saved = JSON.stringify(S.content); // чтобы не мешало предупреждение об уходе со страницы
      location.href = 'login.php';
      throw new Error(data.error);
    }
    if (!data.ok) throw new Error(data.error || 'Ошибка.');
    return data;
  }

  /* ---------- сообщения ---------- */
  let toastTimer = 0;
  function toast(msg, kind = 'ok', ms = 4200) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = `toast toast--${kind}`;
    t.hidden = false;
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(() => (t.hidden = true), ms);
  }
  $('#toast').addEventListener('click', () => ($('#toast').hidden = true));

  function ask(title, text, yes = 'Да', danger = false) {
    return new Promise((resolve) => {
      const m = $('#modal');
      $('#modalTitle').textContent = title;
      $('#modalText').textContent = text;
      const y = $('#modalYes');
      y.textContent = yes;
      y.className = `btn ${danger ? 'btn--danger' : 'btn--main'}`;
      m.hidden = false;
      const prev = document.activeElement;
      y.focus();
      const done = (v) => {
        m.hidden = true;
        y.onclick = $('#modalNo').onclick = null;
        document.removeEventListener('keydown', key);
        prev && prev.focus && prev.focus();
        resolve(v);
      };
      const key = (e) => e.key === 'Escape' && done(false);
      document.addEventListener('keydown', key);
      y.onclick = () => done(true);
      $('#modalNo').onclick = () => done(false);
    });
  }

  /* ---------- несохранённые правки ---------- */
  function dirty() {
    return S.content && JSON.stringify(S.content) !== S.saved;
  }
  function sync() {
    const d = dirty();
    $('#savebar').hidden = !d;
    document.body.classList.toggle('has-savebar', d);
  }
  window.addEventListener('beforeunload', (e) => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  async function save() {
    if (S.busy) return;
    const problem = precheck();
    if (problem) {
      toast(problem, 'err', 9000);
      return;
    }
    S.busy = true;
    $('#saveBtn').disabled = true;
    $('#saveBtn').textContent = 'Сохраняем…';
    try {
      const r = await api('save', { method: 'POST', body: { content: S.content, rev: S.rev } });
      apply(r);
      toast('Сохранено — изменения уже на сайте. Если сайт открыт в другой вкладке, обновите её.', 'ok', 6000);
      render();
    } catch (e) {
      toast(e.message, 'err', 12000);
    } finally {
      S.busy = false;
      $('#saveBtn').disabled = false;
      $('#saveBtn').textContent = 'Сохранить и опубликовать';
    }
  }
  function apply(r) {
    S.content = r.content;
    S.saved = JSON.stringify(r.content);
    S.rev = r.rev;
    sync();
  }
  $('#saveBtn').addEventListener('click', save);
  $('#discardBtn').addEventListener('click', async () => {
    if (!(await ask('Отменить правки?', 'Всё, что вы изменили после последнего сохранения, вернётся как было.', 'Отменить правки', true))) return;
    S.content = JSON.parse(S.saved);
    sync();
    render();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (dirty()) save();
    }
  });

  /** Быстрая проверка до отправки — чтобы подсказать, где именно не заполнено. */
  function precheck() {
    const c = S.content;
    for (const [i, e] of c.events.entries()) {
      if (!e.date) return `Афиша № ${i + 1}: укажите дату концерта.`;
      if (!e.title.trim()) return `Афиша № ${i + 1}: напишите название.`;
    }
    if (!c.stars.length) return 'Нужна хотя бы одна звезда.';
    for (const s of c.stars) {
      const n = s.name.trim() || 'Новая звезда';
      if (!s.name.trim()) return 'У одной из звёзд не заполнено имя.';
      if (!s.fact.trim()) return `«${n}»: напишите пару слов о выступлении.`;
      if (!s.events.length) return `«${n}»: добавьте выступление с фото.`;
      for (const e of s.events) {
        if (!e.caption.trim()) return `«${n}»: у выступления не заполнена подпись.`;
        if (!e.photos.length) return `«${n}»: у выступления нет фото.`;
        if (e.year && !/^(19|20)\d{2}$/.test(e.year)) return `«${n}»: год — четыре цифры, например 2027.`;
      }
    }
    return '';
  }

  /* ---------- фото: выбор, уменьшение в браузере, загрузка ---------- */
  function pick(multiple) {
    return new Promise((resolve) => {
      const inp = $('#filePick');
      inp.multiple = !!multiple;
      inp.value = '';
      inp.onchange = () => resolve([...inp.files]);
      inp.click();
    });
  }

  /** Телефонное фото на 5–10 МБ ужимаем до ~1 МБ прямо в браузере: хостинги часто не берут больше 2–8 МБ. */
  async function shrink(file) {
    const isHeic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
    let bmp;
    try {
      bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      if (isHeic) throw new Error(`«${file.name}» — в формате HEIC, браузер его не открывает. На iPhone: Настройки → Камера → Форматы → «Наиболее совместимый», или отправьте фото себе в мессенджер и сохраните оттуда.`);
      if (file.size <= S.uploadLimit) return file; // пусть сервер сам разберётся
      throw new Error(`«${file.name}» не открывается как фото.`);
    }
    const long = Math.max(bmp.width, bmp.height);
    const k = Math.min(1, 2400 / long);
    if (k === 1 && file.size <= Math.min(S.uploadLimit, 3 << 20) && /jpe?g|png|webp/.test(file.type)) {
      bmp.close && bmp.close();
      return file;
    }
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k);
    cv.height = Math.round(bmp.height * k);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    bmp.close && bmp.close();
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  }

  async function upload(files, onEach) {
    const out = [];
    for (const [i, f] of files.entries()) {
      toast(files.length > 1 ? `Загружаем фото ${i + 1} из ${files.length}…` : 'Загружаем фото…', 'info', 0);
      try {
        const small = await shrink(f);
        if (small.size > S.uploadLimit) throw new Error(`«${f.name}» слишком большое для хостинга.`);
        const fd = new FormData();
        fd.append('photo', small, small.name);
        const r = await api('upload', { method: 'POST', form: fd });
        out.push(r.img);
        onEach && onEach(r.img);
      } catch (e) {
        toast(e.message, 'err', 12000);
        return out;
      }
    }
    toast(out.length > 1 ? `Загружено ${plural(out.length, 'фото', 'фото', 'фото')}. Не забудьте нажать «Сохранить».` : 'Фото загружено. Не забудьте нажать «Сохранить».', 'ok', 5000);
    return out;
  }

  /* ---------- общие поля ---------- */
  function field(label, input, hint) {
    return el('label', { class: 'field' }, el('span', { class: 'field__label' }, label), input, hint && el('span', { class: 'field__hint' }, hint));
  }
  /** текстовое поле, привязанное к obj[key] */
  function text(obj, key, { multiline = false, max, placeholder, type = 'text', onchange } = {}) {
    const n = multiline ? el('textarea', { class: 'input input--area', rows: 5, maxlength: max, placeholder }) : el('input', { class: 'input', type, maxlength: max, placeholder });
    n.value = obj[key] ?? '';
    n.addEventListener('input', () => {
      obj[key] = n.value;
      onchange && onchange(n.value);
      sync();
    });
    return n;
  }
  function photoBox(img, { label, onUpload, onRemove, wide }) {
    const src = thumb(img);
    return el(
      'div',
      { class: `photo${wide ? ' photo--wide' : ''}${src ? '' : ' photo--empty'}` },
      src ? el('img', { src, alt: '', loading: 'lazy' }) : el('span', { class: 'photo__empty' }, 'Нет фото'),
      el(
        'div',
        { class: 'photo__btns' },
        el('button', { class: 'btn btn--sm btn--main', type: 'button', onclick: onUpload }, src ? 'Заменить' : label),
        src && onRemove && el('button', { class: 'btn btn--sm btn--ghost', type: 'button', onclick: onRemove }, 'Убрать'),
      ),
    );
  }
  const help = (...p) => el('div', { class: 'help' }, ...p.map((t) => el('p', {}, t)));
  const mover = (onUp, onDown, upLabel = '↑', downLabel = '↓', what = '') =>
    el(
      'span',
      { class: 'mover' },
      el('button', { class: 'icon-btn', type: 'button', onclick: onUp, title: 'Раньше', 'aria-label': `Переставить раньше${what}`, disabled: !onUp }, upLabel),
      el('button', { class: 'icon-btn', type: 'button', onclick: onDown, title: 'Позже', 'aria-label': `Переставить позже${what}`, disabled: !onDown }, downLabel),
    );
  const move = (arr, i, j) => {
    const [x] = arr.splice(i, 1);
    arr.splice(j, 0, x);
  };

  /* ================= АФИШИ ================= */
  function renderEvents() {
    const c = S.content;
    const t = today();
    const wrap = el('div', { class: 'section' });
    wrap.append(
      el('div', { class: 'section__head' }, el('h1', { class: 'h1' }, 'Афиши'), el('button', { class: 'btn btn--main', type: 'button', onclick: addEvent }, '+ Добавить афишу')),
      help(
        'Афиша появляется на сайте в разделе «События», а ближайшая — ещё и в плашке на первом экране.',
        'После даты концерта афиша сама уходит с сайта, удалять её не обязательно.',
      ),
    );
    if (!c.events.length) wrap.append(el('p', { class: 'empty' }, 'Афиш пока нет. На сайте сейчас написано: «Новые афиши готовим — скоро расскажем».'));
    const savedIds = new Set(JSON.parse(S.saved).events.map((x) => x.id));
    c.events.forEach((e, i) => {
      const past = e.date && e.date < t;
      const isNew = !savedIds.has(e.id);
      const badge = isNew ? ['Новая — нажмите «Сохранить»', 'new'] : past ? ['Прошла — на сайте не видна', 'past'] : ['На сайте', 'live'];
      const card = el(
        'article',
        { class: `card${past ? ' card--past' : ''}`, id: `ev-${e.id}` },
        el(
          'div',
          { class: 'card__head' },
          el('h2', { class: 'card__title' }, e.title ? e.title.replace(/\*/g, '') : 'Новая афиша'),
          el('span', { class: `badge badge--${badge[1]}` }, badge[0]),
        ),
        el(
          'div',
          { class: 'card__grid' },
          photoBox(e.poster, {
            label: 'Загрузить афишу',
            onUpload: async () => {
              const [img] = await upload((await pick(false)).slice(0, 1));
              if (!img) return;
              img.alt = `Афиша: ${(e.title || '').replace(/\*/g, '')}`;
              e.poster = img;
              sync();
              render();
            },
            onRemove: () => {
              e.poster = null;
              sync();
              render();
            },
          }),
          el(
            'div',
            { class: 'card__fields' },
            el(
              'div',
              { class: 'row' },
              field('Дата концерта', text(e, 'date', { type: 'date' })),
              field('Город', text(e, 'city', { max: 60, placeholder: 'Москва' })),
            ),
            field('Площадка', text(e, 'venue', { max: 140, placeholder: 'Музей Победы на Поклонной горе' })),
            field(
              'Название',
              text(e, 'title', {
                max: 120,
                placeholder: 'Из Сибири с любовью. *День Победы*',
                onchange: (v) => {
                  card.querySelector('.card__title').textContent = v.replace(/\*/g, '') || 'Новая афиша';
                  if (e.poster && typeof e.poster === 'object') e.poster.alt = `Афиша: ${v.replace(/\*/g, '')}`;
                },
              }),
              'Слово в звёздочках *вот так* на сайте будет курсивом. После точки название переносится на новую строку.',
            ),
            field('Подзаголовок (необязательно)', text(e, 'headline', { max: 240, placeholder: 'Одна короткая строка жирным под названием' })),
            field('Описание', text(e, 'text', { multiline: true, max: 4000 }), 'Пустая строка между абзацами — новый абзац на сайте.'),
            el(
              'label',
              { class: 'check' },
              el('input', {
                type: 'checkbox',
                checked: e.details === 'pobeda',
                onchange: (ev) => {
                  if (ev.target.checked) e.details = 'pobeda';
                  else delete e.details;
                  sync();
                },
              }),
              el('span', {}, 'Показать под афишей блок «Почему стоит участвовать» — ролик, доводы и режиссёр. Сам блок — ниже на этой странице.'),
            ),
            el(
              'div',
              { class: 'card__foot' },
              el('button', {
                class: 'btn btn--sm btn--danger-ghost',
                type: 'button',
                onclick: async () => {
                  if (!(await ask('Удалить афишу?', `«${(e.title || 'Новая афиша').replace(/\*/g, '')}» исчезнет с сайта после сохранения.`, 'Удалить', true))) return;
                  c.events.splice(i, 1);
                  sync();
                  render();
                },
              }, 'Удалить афишу'),
            ),
          ),
        ),
      );
      wrap.append(card);
    });
    return wrap;
  }
  function addEvent() {
    const e = { id: rid('event'), date: '', title: '', city: 'Новосибирск', venue: '', headline: '', text: '', poster: null };
    S.content.events.unshift(e);
    sync();
    render();
    const card = $(`#ev-${e.id}`);
    card && card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card && card.querySelector('input[type="date"]').focus({ preventScroll: true });
  }

  /* ================= ГАЛЕРЕЯ ================= */
  function renderGallery() {
    const g = S.content.gallery;
    const vis = (x) => S.galleryFilter === 'Все' || x.tag === S.galleryFilter;
    const wrap = el('div', { class: 'section' });
    const tagSel = el('select', { class: 'input input--sm', 'aria-label': 'Раздел для новых фото', onchange: (ev) => (S.newTag = ev.target.value) }, TAGS.map((t) => el('option', { value: t, selected: t === S.newTag }, t)));
    wrap.append(
      el(
        'div',
        { class: 'section__head' },
        el('h1', { class: 'h1' }, 'Галерея ', el('span', { class: 'count' }, plural(g.length, 'кадр', 'кадра', 'кадров'))),
        el(
          'div',
          { class: 'toolbar' },
          el('label', { class: 'inline' }, 'Новые фото — в раздел ', tagSel),
          el('button', { class: 'btn btn--main', type: 'button', onclick: addPhotos }, '+ Добавить фото'),
        ),
      ),
      help('Кадры идут на сайте в том же порядке, что здесь; новые встают в начало. Можно выбрать сразу несколько фото.', 'Подпись видна, когда кадр открывают крупно.'),
      el(
        'div',
        { class: 'chips', role: 'group', 'aria-label': 'Показать' },
        ['Все', ...TAGS].map((t) =>
          el('button', { class: 'chip', type: 'button', 'aria-pressed': String(S.galleryFilter === t), onclick: () => ((S.galleryFilter = t), render()) }, t, ' ', el('span', { class: 'chip__n' }, t === 'Все' ? g.length : g.filter((x) => x.tag === t).length)),
        ),
      ),
    );
    const grid = el('ol', { class: 'tiles' });
    const shown = g.map((x, i) => [x, i]).filter(([x]) => vis(x));
    shown.forEach(([item, i], k) => {
      const prev = shown[k - 1], next = shown[k + 1];
      grid.append(
        el(
          'li',
          { class: 'tile' },
          el('div', { class: 'tile__img' }, el('img', { src: thumb(item.img), alt: '', loading: 'lazy' }), el('span', { class: 'tile__no' }, String(i + 1).padStart(2, '0'))),
          el('select', { class: 'input input--sm', 'aria-label': `Раздел кадра ${i + 1}`, onchange: (ev) => ((item.tag = ev.target.value), sync(), S.galleryFilter !== 'Все' && render()) }, TAGS.map((t) => el('option', { value: t, selected: t === item.tag }, t))),
          text(item, 'caption', { max: 200, placeholder: 'Подпись (необязательно)', onchange: (v) => typeof item.img === 'object' && (item.img.alt = v || `Кадр из галереи: ${item.tag}`) }),
          el(
            'div',
            { class: 'tile__btns' },
            mover(prev ? () => (move(g, i, prev[1]), sync(), render()) : null, next ? () => (move(g, i, next[1]), sync(), render()) : null, '←', '→', ` кадр ${i + 1}`),
            i > 0 && el('button', { class: 'btn btn--xs btn--ghost', type: 'button', onclick: () => (move(g, i, 0), sync(), render()) }, 'В начало'),
            el('button', {
              class: 'icon-btn icon-btn--danger',
              type: 'button',
              title: 'Удалить',
              'aria-label': `Удалить кадр ${i + 1}`,
              onclick: async () => {
                if (!(await ask('Удалить кадр?', 'Он исчезнет из галереи после сохранения.', 'Удалить', true))) return;
                g.splice(i, 1);
                sync();
                render();
              },
            }, '✕'),
          ),
        ),
      );
    });
    wrap.append(shown.length ? grid : el('p', { class: 'empty' }, 'В этом разделе пока нет кадров.'));
    return wrap;
  }
  async function addPhotos() {
    const files = await pick(true);
    if (!files.length) return;
    const tag = S.newTag;
    const added = [];
    await upload(files, (img) => {
      img.alt = `Кадр из галереи: ${tag}`;
      added.push({ img, tag, caption: '' });
    });
    if (!added.length) return;
    S.content.gallery.unshift(...added);
    if (S.galleryFilter !== 'Все' && S.galleryFilter !== tag) S.galleryFilter = 'Все';
    sync();
    render();
  }

  /* ================= СО ЗВЁЗДАМИ ================= */
  function renderStars() {
    const st = S.content.stars;
    const wrap = el('div', { class: 'section' });
    wrap.append(
      el('div', { class: 'section__head' }, el('h1', { class: 'h1' }, 'Выступления со звёздами'), el('button', { class: 'btn btn--main', type: 'button', onclick: addStar }, '+ Новая звезда')),
      help(
        'Звёзды встают в созвездие слева направо в том порядке, как здесь, — новую обычно ставят последней. Годы над звездой берутся из выступлений.',
        'Ниже созвездия на сайте — архив выступлений с фото, новые сверху.',
      ),
    );
    st.forEach((s, i) => {
      const years = [...new Set(s.events.map((e) => e.year).filter(Boolean))].sort().join(' · ');
      const nPh = s.events.reduce((a, e) => a + e.photos.length, 0);
      const box = el('details', { class: 'card star', id: `star-${s.id}`, open: S.open.has(s.id) });
      box.addEventListener('toggle', () => (box.open ? S.open.add(s.id) : S.open.delete(s.id)));
      box.append(
        el(
          'summary',
          { class: 'star__sum' },
          el('span', { class: 'star__no' }, String(i + 1)),
          el('span', { class: 'star__name' }, s.name || 'Новая звезда'),
          el('span', { class: 'star__meta' }, [years, plural(nPh, 'фото', 'фото', 'фото')].filter(Boolean).join(' · ')),
          el('span', { class: 'star__open', 'aria-hidden': 'true' }, '▾'),
        ),
        el(
          'div',
          { class: 'star__body' },
          el(
            'div',
            { class: 'row' },
            field('Имя', text(s, 'name', { max: 80, placeholder: 'Олег Газманов', onchange: (v) => (box.querySelector('.star__name').textContent = v || 'Новая звезда') })),
            field('Звание (необязательно)', text(s, 'title', { max: 120, placeholder: 'Народный артист России' })),
          ),
          field('Пара слов о выступлении', text(s, 'fact', { max: 300, placeholder: 'Флаг‑шоу на песню «Вперёд, Россия»' }), 'Видна в карточке, когда наводят на звезду.'),
          el('h3', { class: 'h3' }, 'Выступления и фото'),
          s.events.map((e, j) => starEvent(s, e, j)),
          el('button', {
            class: 'btn btn--sm btn--ghost',
            type: 'button',
            onclick: () => {
              s.events.unshift({ id: rid(s.id), year: String(new Date().getFullYear()), caption: '', place: 'Новосибирск', photos: [] });
              sync();
              render();
            },
          }, '+ Ещё выступление с этой звездой'),
          el(
            'div',
            { class: 'card__foot' },
            mover(i > 0 ? () => (move(st, i, i - 1), sync(), render()) : null, i < st.length - 1 ? () => (move(st, i, i + 1), sync(), render()) : null, '← Левее', 'Правее →', ` звезду ${s.name}`),
            el('button', {
              class: 'btn btn--sm btn--danger-ghost',
              type: 'button',
              onclick: async () => {
                if (st.length === 1) return toast('Последнюю звезду удалить нельзя — блок на сайте опустеет.', 'err');
                if (!(await ask('Удалить звезду?', `«${s.name || 'Новая звезда'}» и все её выступления с фото исчезнут с сайта после сохранения.`, 'Удалить', true))) return;
                st.splice(i, 1);
                sync();
                render();
              },
            }, 'Удалить звезду'),
          ),
        ),
      );
      wrap.append(box);
    });
    return wrap;
  }
  function starEvent(s, e, j) {
    const ph = el(
      'ol',
      { class: 'mini' },
      e.photos.map((p, k) =>
        el(
          'li',
          { class: 'mini__item' },
          el('img', { src: thumb(p), alt: '', loading: 'lazy' }),
          el(
            'span',
            { class: 'mini__btns' },
            mover(k > 0 ? () => (move(e.photos, k, k - 1), sync(), render()) : null, k < e.photos.length - 1 ? () => (move(e.photos, k, k + 1), sync(), render()) : null, '←', '→', ` фото ${k + 1}`),
            el('button', { class: 'icon-btn icon-btn--danger', type: 'button', 'aria-label': `Убрать фото ${k + 1}`, title: 'Убрать', onclick: () => (e.photos.splice(k, 1), sync(), render()) }, '✕'),
          ),
        ),
      ),
      e.photos.length < 12 &&
        el(
          'li',
          {},
          el('button', {
            class: 'mini__add',
            type: 'button',
            onclick: async () => {
              const files = (await pick(true)).slice(0, 12 - e.photos.length);
              if (!files.length) return;
              await upload(files, (img) => {
                img.alt = `${s.name}: ${e.caption}`.trim();
                e.photos.push(img);
              });
              sync();
              render();
            },
          }, '+ Фото'),
        ),
    );
    return el(
      'div',
      { class: 'sev' },
      el(
        'div',
        { class: 'row row--3' },
        field('Год', text(e, 'year', { max: 4, placeholder: '2027', type: 'text' })),
        field('Город', text(e, 'place', { max: 80, placeholder: 'например, Москва' })),
        el('div', { class: 'sev__del' }, el('button', {
          class: 'btn btn--xs btn--danger-ghost',
          type: 'button',
          onclick: async () => {
            if (!(await ask('Удалить выступление?', 'Подпись и фото этого выступления исчезнут с сайта после сохранения.', 'Удалить', true))) return;
            s.events.splice(j, 1);
            sync();
            render();
          },
        }, 'Удалить выступление')),
      ),
      field('Подпись', text(e, 'caption', { max: 300, placeholder: 'Юбилейный концерт и лучшие хореографические коллективы Новосибирска' })),
      el('div', { class: 'field' }, el('span', { class: 'field__label' }, 'Фото'), ph, el('span', { class: 'field__hint' }, 'На сайте красиво смотрятся три фото. Первое — главное.')),
    );
  }
  function addStar() {
    const s = { id: rid('star'), name: '', title: '', fact: '', events: [{ id: rid('star'), year: String(new Date().getFullYear()), caption: '', place: 'Новосибирск', photos: [] }] };
    S.content.stars.push(s);
    S.open.add(s.id);
    sync();
    render();
    const box = $(`#star-${s.id}`);
    box && box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    box && box.querySelector('input').focus({ preventScroll: true });
  }

  /* ================= ИСТОРИЯ ================= */
  function renderHistory() {
    const wrap = el('div', { class: 'section' });
    const list = el('ol', { class: 'hist' }, el('li', { class: 'loading' }, 'Загружаем…'));
    wrap.append(
      el('div', { class: 'section__head' }, el('h1', { class: 'h1' }, 'История')),
      help('Перед каждым сохранением админка сама делает копию того, что было на сайте. Если что-то пошло не так — верните нужную версию. Хранятся последние 40 копий.'),
      list,
    );
    api('backups')
      .then((r) => {
        list.replaceChildren();
        if (!r.backups.length) list.append(el('li', { class: 'empty' }, 'Копий пока нет — они появятся после первого сохранения.'));
        for (const b of r.backups) {
          const d = new Date(b.time * 1000);
          const when = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          list.append(
            el(
              'li',
              { class: 'hist__row' },
              el('span', { class: 'hist__when' }, when),
              el('span', { class: 'hist__what' }, `${plural(b.events, 'афиша', 'афиши', 'афиш')} · ${plural(b.gallery, 'кадр', 'кадра', 'кадров')} · ${plural(b.stars, 'звезда', 'звезды', 'звёзд')}`),
              el('button', {
                class: 'btn btn--sm btn--ghost',
                type: 'button',
                onclick: async () => {
                  const extra = dirty() ? ' Несохранённые правки на экране пропадут.' : '';
                  if (!(await ask('Вернуть эту версию?', `Сайт станет таким, каким был до сохранения ${when}. Текущая версия тоже попадёт в историю — её можно будет вернуть.${extra}`, 'Вернуть'))) return;
                  try {
                    apply(await api('restore', { method: 'POST', body: { file: b.file, rev: S.rev } }));
                    toast('Готово — на сайте прежняя версия.', 'ok');
                    render();
                  } catch (e) {
                    toast(e.message, 'err', 12000);
                  }
                },
              }, 'Вернуть'),
            ),
          );
        }
      })
      .catch((e) => list.replaceChildren(el('li', { class: 'note note--err' }, e.message)));
    return wrap;
  }

  /* ================= ПАРОЛЬ ================= */
  function renderPassword() {
    const cur = el('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true });
    const nx = el('input', { class: 'input', type: 'password', autocomplete: 'new-password', minlength: 8, required: true });
    const rp = el('input', { class: 'input', type: 'password', autocomplete: 'new-password', minlength: 8, required: true });
    const form = el(
      'form',
      {
        class: 'card pass',
        onsubmit: async (ev) => {
          ev.preventDefault();
          if (nx.value !== rp.value) return toast('Новый пароль и повтор не совпадают.', 'err');
          try {
            await api('password', { method: 'POST', body: { current: cur.value, next: nx.value } });
            form.reset();
            toast('Пароль изменён. В следующий раз входите с новым.', 'ok', 6000);
          } catch (e) {
            toast(e.message, 'err', 8000);
          }
        },
      },
      field('Текущий пароль', cur),
      field('Новый пароль', nx, 'Не короче 8 знаков. Запишите его где‑нибудь — восстановить пароль сможет только разработчик.'),
      field('Новый пароль ещё раз', rp),
      el('button', { class: 'btn btn--main', type: 'submit' }, 'Сменить пароль'),
    );
    return el('div', { class: 'section' }, el('div', { class: 'section__head' }, el('h1', { class: 'h1' }, 'Пароль')), form);
  }

  /* ================= ОБЩИЕ ФОРМЫ ПО СХЕМЕ (admin/schema.json) ================= */
  /** загрузка с полосой прогресса (видео бывают по 100+ МБ) */
  function sendForm(action, fd, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', `api.php?action=${action}`);
      x.setRequestHeader('X-CSRF-Token', CSRF);
      x.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
      x.onload = () => {
        let d;
        try {
          d = JSON.parse(x.responseText);
        } catch {
          return reject(new Error(x.status === 413 ? 'Файл слишком большой для хостинга.' : 'Сервер ответил непонятно. Обновите страницу и попробуйте ещё раз.'));
        }
        if (x.status === 401) {
          S.saved = JSON.stringify(S.content);
          location.href = 'login.php';
        }
        if (!d.ok) return reject(new Error(d.error || 'Ошибка.'));
        resolve(d);
      };
      x.onerror = () => reject(new Error('Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.'));
      x.send(fd);
    });
  }
  const mb = (b) => `${Math.round(b / 1048576)} МБ`;

  /** кадр из ролика для обложки: прямо в браузере, до загрузки */
  async function grabFrame(file) {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    const wait = (ev) => new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 15000);
      v.addEventListener(ev, () => (clearTimeout(t), res()), { once: true });
      v.addEventListener('error', () => (clearTimeout(t), rej(new Error('error'))), { once: true });
    });
    try {
      await wait('loadeddata');
      v.currentTime = Math.min(1.5, (v.duration || 3) / 3);
      await wait('seeked');
      const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(v.videoWidth * k);
      cv.height = Math.round(v.videoHeight * k);
      if (!cv.width) return null;
      cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.88));
      return blob ? new File([blob], 'poster.jpg', { type: 'image/jpeg' }) : null;
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** видео → {src, poster|null}; null, если не вышло (сообщение уже показано) */
  async function uploadVideo(file) {
    if (file.size > S.videoLimit) {
      toast(`Видео весит ${mb(file.size)}, а хостинг принимает до ${mb(S.videoLimit)}. Укоротите ролик или сохраните его в меньшем качестве.`, 'err', 14000);
      return null;
    }
    const posterFile = await grabFrame(file);
    try {
      const fd = new FormData();
      fd.append('video', file, file.name);
      const r = await sendForm('video', fd, (p) => toast(`Загружаем видео: ${Math.round(p * 100)}% — не закрывайте страницу`, 'info', 0));
      let poster = null;
      if (posterFile) {
        toast('Делаем обложку…', 'info', 0);
        const fp = new FormData();
        fp.append('photo', posterFile, posterFile.name);
        poster = (await sendForm('upload', fp)).img;
      }
      toast(poster ? 'Видео загружено, обложка — кадр из ролика. Не забудьте нажать «Сохранить».' : 'Видео загружено. Обложку не получилось взять из ролика — загрузите её кнопкой «Заменить обложку».', poster ? 'ok' : 'err', 8000);
      return { src: r.src, poster };
    } catch (e) {
      toast(e.message, 'err', 12000);
      return null;
    }
  }
  function pickVideo() {
    return new Promise((resolve) => {
      const inp = el('input', { type: 'file', accept: 'video/mp4,video/quicktime,video/webm,video/*', hidden: true });
      document.body.append(inp);
      inp.onchange = () => (resolve(inp.files[0] || null), inp.remove());
      inp.click();
    });
  }

  function videoBox(v, onChange) {
    const src = thumb(v && v.poster);
    return el(
      'div',
      { class: 'vbox' },
      el('div', { class: 'vbox__img' }, src ? el('img', { src, alt: '', loading: 'lazy' }) : el('span', { class: 'photo__empty' }, 'Нет обложки'), el('span', { class: 'vbox__play', 'aria-hidden': 'true' }, '▶')),
      el(
        'div',
        { class: 'vbox__side' },
        field('Подпись к видео', text(v, 'label', { max: 200 })),
        el(
          'div',
          { class: 'photo__btns' },
          el('a', { class: 'btn btn--sm btn--ghost', href: '..' + (v.src.startsWith('/') ? v.src : '/' + v.src), target: '_blank', rel: 'noopener' }, 'Посмотреть ↗'),
          el('button', {
            class: 'btn btn--sm btn--main',
            type: 'button',
            onclick: async () => {
              const f = await pickVideo();
              if (!f) return;
              const r = await uploadVideo(f);
              if (!r) return;
              v.src = r.src;
              delete v.mobile;
              if (r.poster) v.poster = r.poster;
              onChange();
            },
          }, 'Заменить видео'),
          el('button', {
            class: 'btn btn--sm btn--ghost',
            type: 'button',
            onclick: async () => {
              const [img] = await upload((await pick(false)).slice(0, 1));
              if (!img) return;
              img.alt = '';
              v.poster = img;
              onChange();
            },
          }, 'Заменить обложку'),
        ),
      ),
    );
  }

  const changed = () => (sync(), render());

  /** одно поле схемы, привязанное к obj[f.k] */
  function renderField(f, obj, ctx) {
    const k = f.k;
    switch (f.type) {
      case 'id':
        if (!obj[k]) obj[k] = rid('item');
        return null;
      case 'text':
      case 'url':
      case 'email':
        return field(f.label, text(obj, k, { max: f.max, placeholder: f.placeholder, type: f.type === 'text' ? 'text' : f.type, onchange: ctx.onTitle }), f.hint);
      case 'area':
      case 'lines': {
        const t = text(obj, k, { multiline: true, max: f.max, placeholder: f.placeholder });
        t.rows = Math.min(10, Math.max(f.type === 'lines' ? 2 : 3, String(obj[k] || '').split('\n').length + 1, Math.ceil(String(obj[k] || '').length / 90)));
        return field(f.label, t, f.hint);
      }
      case 'select': {
        if (!f.options.some(([v]) => v === obj[k])) obj[k] = f.options[0][0];
        const s = el('select', { class: 'input', onchange: (e) => ((obj[k] = e.target.value), sync()) }, f.options.map(([v, l]) => el('option', { value: v, selected: v === obj[k] }, l)));
        return field(f.label, s, f.hint);
      }
      case 'image':
        return el(
          'div',
          { class: 'field' },
          el('span', { class: 'field__label' }, f.label),
          photoBox(obj[k], {
            label: 'Загрузить фото',
            onUpload: async () => {
              const [img] = await upload((await pick(false)).slice(0, 1));
              if (!img) return;
              img.alt = ctx.alt ? ctx.alt() : '';
              obj[k] = img;
              changed();
            },
            onRemove: f.nullable ? () => ((obj[k] = null), changed()) : null,
          }),
          f.hint && el('span', { class: 'field__hint' }, f.hint),
        );
      case 'video':
        if (!obj[k]) return null;
        return el('div', { class: 'field' }, el('span', { class: 'field__label' }, f.label), videoBox(obj[k], changed), f.hint && el('span', { class: 'field__hint' }, f.hint));
      case 'object':
        if (!obj[k] || typeof obj[k] !== 'object') obj[k] = {};
        return el('fieldset', { class: 'group' }, el('legend', { class: 'group__t' }, f.label), f.fields.map((sub) => renderField(sub, obj[k], {})));
      case 'list':
        if (!Array.isArray(obj[k])) obj[k] = [];
        return el('div', { class: 'field' }, el('span', { class: 'field__label' }, f.label), renderList(f, obj[k], `${ctx.path}.${k}`));
    }
    return null;
  }

  /** список: карточки с номером, «раньше/позже», удалением; длинные списки — свёрнутыми */
  function renderList(f, arr, path) {
    const box = el('div', { class: `list${f.grid ? ' list--grid' : ''}` });
    const summary = (item, i) => {
      if (f.of === 'video') return item.label || `Видео ${i + 1}`;
      const v = f.itemLabel && item[f.itemLabel];
      return (v && String(v).replace(/\*/g, '').split('\n')[0]) || 'Новый пункт';
    };
    arr.forEach((item, i) => {
      const key = `${path}.${i}`;
      const tools = el(
        'span',
        { class: 'item__tools' },
        mover(i > 0 ? () => (move(arr, i, i - 1), S.open.delete(key), changed()) : null, i < arr.length - 1 ? () => (move(arr, i, i + 1), S.open.delete(key), changed()) : null, '↑', '↓', ` пункт ${i + 1}`),
        el('button', {
          class: 'icon-btn icon-btn--danger',
          type: 'button',
          title: 'Удалить',
          'aria-label': `Удалить пункт ${i + 1}`,
          onclick: async (ev) => {
            ev.preventDefault();
            if (f.min && arr.length <= f.min) return toast('Последний пункт удалить нельзя — блок на сайте опустеет.', 'err');
            if (!(await ask('Удалить?', `«${summary(item, i)}» исчезнет с сайта после сохранения.`, 'Удалить', true))) return;
            arr.splice(i, 1);
            changed();
          },
        }, '✕'),
      );
      const titleEl = el('span', { class: 'item__name' }, summary(item, i));
      const ctx = { path: key, onTitle: () => (titleEl.textContent = summary(item, i)), alt: () => (item.name ? `Логотип: ${item.name}` : item.caption || '') };
      const body = f.of === 'video' ? [videoBox(item, changed)] : f.fields.map((sub) => renderField(sub, item, ctx));
      if (f.grid) {
        box.append(el('div', { class: 'item item--tile' }, body, tools));
        return;
      }
      const open = S.open.has(key) || (arr.length <= 4 && !S.closed.has(key));
      const d = el('details', { class: 'item', open });
      d.addEventListener('toggle', () => (d.open ? (S.open.add(key), S.closed.delete(key)) : (S.open.delete(key), S.closed.add(key))));
      const imgF = f.fields && f.fields.find((s) => s.type === 'image');
      const mini = f.of === 'video' ? thumb(item.poster) : imgF ? thumb(item[imgF.k]) : '';
      d.append(el('summary', { class: 'item__sum' }, el('span', { class: 'item__no' }, String(i + 1)), mini && el('img', { class: 'item__mini', src: mini, alt: '', loading: 'lazy' }), titleEl, el('span', { class: 'item__chev', 'aria-hidden': 'true' }, '▾'), tools), el('div', { class: 'item__body' }, body));
      box.append(d);
    });
    if (!f.max || arr.length < f.max) {
      box.append(
        el('button', {
          class: 'btn btn--sm btn--ghost list__add',
          type: 'button',
          onclick: async () => {
            if (f.of === 'video') {
              const file = await pickVideo();
              if (!file) return;
              const r = await uploadVideo(file);
              if (!r) return;
              arr.push({ src: r.src, poster: r.poster, label: file.name.replace(/\.[^.]+$/, '') });
            } else {
              const blank = {};
              for (const sub of f.fields) blank[sub.k] = sub.type === 'list' ? [] : sub.type === 'object' ? {} : sub.type === 'image' ? null : sub.type === 'id' ? rid('item') : sub.type === 'select' ? sub.options[0][0] : '';
              // список фото (кадры): сразу просим фото
              const imgF = f.fields.find((s) => s.type === 'image' && s.required);
              if (f.grid && imgF) {
                const imgs = await upload(await pick(true));
                if (!imgs.length) return;
                for (const img of imgs) arr.push({ ...blank, [imgF.k]: img });
                changed();
                return;
              }
              arr.push(blank);
            }
            S.open.add(`${path}.${arr.length - 1}`);
            changed();
          },
        }, f.add || '+ Добавить'),
      );
    }
    return box;
  }

  /** блок из схемы: объект, список или «строки» прямо в корне site.json */
  function renderBlock(b, level = 1) {
    const c = S.content;
    const head = el('div', { class: 'section__head' }, el(level === 1 ? 'h1' : 'h2', { class: level === 1 ? 'h1' : 'h2' }, b.title));
    const parts = [head, b.help && help(b.help)];
    if (b.type === 'object') {
      if (!c[b.key] || typeof c[b.key] !== 'object') c[b.key] = {};
      parts.push(el('div', { class: 'card card--form' }, b.fields.map((f) => renderField(f, c[b.key], { path: b.key }))));
    } else if (b.type === 'list') {
      if (!Array.isArray(c[b.key])) c[b.key] = [];
      parts.push(renderList(b, c[b.key], b.key));
    } else if (b.type === 'lines') {
      parts.push(el('div', { class: 'card card--form' }, renderField({ ...b, k: b.key, label: b.title }, c, { path: b.key })));
    }
    return el('div', { class: `block${level === 1 ? ' section' : ''}` }, parts);
  }

  /* ---------- вкладки: из схемы + особые (афиши, галерея, звёзды) + история и пароль ---------- */
  const SPECIAL = { events: renderEvents, gallery: renderGallery, stars: renderStars };
  const EXTRA = { history: renderHistory, password: renderPassword };
  const VIEWS = {};
  function buildTabs() {
    for (const t of S.schema.tabs) VIEWS[t.id] = () => el('div', {}, t.special && SPECIAL[t.special](), t.blocks.map((b) => renderBlock(b, t.special ? 2 : 1)));
    Object.assign(VIEWS, EXTRA);
    $('#tabs').replaceChildren(...S.schema.tabs.map((t) => el('button', { class: 'tab', type: 'button', 'data-tab': t.id }, t.title)), el('button', { class: 'tab', type: 'button', 'data-tab': 'history' }, 'История'));
  }
  function render() {
    const y = window.scrollY;
    const view = VIEWS[S.tab] || VIEWS.events;
    page.replaceChildren(view());
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === S.tab ? 'page' : 'false'));
    window.scrollTo(0, y);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b || S.tab === b.dataset.tab || !S.content) return;
    S.tab = b.dataset.tab;
    history.replaceState(null, '', `#${S.tab}`);
    render();
    window.scrollTo(0, 0);
    b.scrollIntoView({ block: 'nearest', inline: 'center' });
  });

  window.addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    if (VIEWS[h] && h !== S.tab && S.content) {
      S.tab = h;
      render();
      window.scrollTo(0, 0);
    }
  });

  /* ---------- старт ---------- */
  (async () => {
    try {
      const r = await api('load');
      S.media = r.media || {};
      S.uploadLimit = r.uploadLimit || S.uploadLimit;
      S.videoLimit = r.videoLimit || S.uploadLimit;
      S.schema = r.schema;
      buildTabs();
      apply(r);
      const h = location.hash.slice(1);
      if (VIEWS[h]) S.tab = h;
      render();
    } catch (e) {
      page.replaceChildren(el('p', { class: 'note note--err' }, e.message));
    }
  })();
})();
