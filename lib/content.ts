'use client';
// Содержимое, которое Анна меняет сама через админку (admin/): афиши, галерея, «Выступления со звёздами».
// Лежит в public/content/site.json. При сборке файл попадает в HTML как есть, а в браузере страница
// перечитывает его без кэша — правки из админки видны сразу, без пересборки сайта.
import { useSyncExternalStore } from 'react';
import built from '@/public/content/site.json';
import { BASE } from './base';
import type { MediaId } from './media';

/** Фото: встроенное (id из lib/media.ts) или загруженное через админку. */
export type Upload = { src: string; w: number; h: number; alt: string; set?: [number, string][] };
export type Img = MediaId | Upload;

export type EventItem = {
  id: string;
  date: string; // YYYY-MM-DD
  title: string; // *слово* — курсив
  city: string;
  venue: string;
  headline?: string;
  text: string; // абзацы через пустую строку
  poster?: Img | null;
  details?: 'pobeda';
};
export type GalleryItem = { img: Img; tag: 'На сцене' | 'За кулисами' | 'Со звёздами'; caption: string };
export type StarEvent = { id: string; year: string; caption: string; place?: string; photos: Img[] };
export type StarItem = { id: string; name: string; title?: string; fact: string; events: StarEvent[] };
export type SiteContent = { updated: string; events: EventItem[]; gallery: GalleryItem[]; stars: StarItem[] };

const BUILT = built as unknown as SiteContent;

/* ---------- хранилище: сначала данные сборки, потом свежий файл с сервера ---------- */
type Snap = { c: SiteContent; today: string };
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// при сборке и при гидратации «сегодня» = день сборки: HTML и первый проход React совпадают,
// а уже потом список сверяется с настоящей датой посетителя
const SERVER: Snap = { c: BUILT, today: process.env.NEXT_PUBLIC_BUILD_DAY || todayStr() };
let snap: Snap | null = null;
let loading = false;
const subs = new Set<() => void>();

function ensureLoaded() {
  if (loading || typeof window === 'undefined') return;
  loading = true;
  fetch(`${BASE}/content/site.json?t=${Date.now()}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((c: SiteContent | null) => {
      if (!c || !Array.isArray(c.events) || !Array.isArray(c.gallery) || !Array.isArray(c.stars)) return;
      if (c.updated === snap!.c.updated) return;
      snap = { c, today: snap!.today };
      subs.forEach((f) => f());
      // высота страницы поменялась — пересчитать скролл-сцены
      requestAnimationFrame(() => window.dispatchEvent(new Event('content-updated')));
    })
    .catch(() => {});
}

function getSnap(): Snap {
  if (!snap) snap = { c: BUILT, today: todayStr() };
  return snap;
}

function subscribe(f: () => void) {
  subs.add(f);
  ensureLoaded();
  return () => subs.delete(f);
}

export function useContent(): Snap {
  return useSyncExternalStore(subscribe, getSnap, () => SERVER);
}

/* ---------- помощники ---------- */
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function dateParts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { day: String(d), month: MONTHS[(m || 1) - 1], year: String(y) };
}
export const dateText = (iso: string) => {
  const p = dateParts(iso);
  return `${p.day} ${p.month} ${p.year}`;
};

/** Предстоящие события по дате; прошедшие сами уходят с сайта на следующий день. */
export const upcoming = (s: Snap) => s.c.events.filter((e) => e.date >= s.today).sort((a, b) => a.date.localeCompare(b.date));

export const plain = (t: string) => t.replace(/\*/g, '');
/** «Музей Победы на Поклонной горе» → «Музей Победы» — для плашки первого экрана */
export const venueShort = (v: string) => v.split(/,| на | в /)[0].trim();
/** «Из Сибири с любовью. День Победы» → «День Победы» */
export const titleTail = (t: string) => plain(t).split('. ').filter(Boolean).pop() ?? plain(t);

/** Созвездие: звёзды по порядку, места на небе считаются сами (зигзаг, как было нарисовано вручную). */
const YS = [66, 24, 60, 18, 62, 22, 64, 30];
export function starLayout(stars: StarItem[]) {
  const n = stars.length;
  return stars.map((s, i) => {
    const years = [...new Set(s.events.map((e) => e.year).filter(Boolean))].sort();
    const latest = [...s.events].sort((a, b) => (b.year || '').localeCompare(a.year || ''))[0];
    return {
      ...s,
      years: years.join(' · '),
      past: latest?.id,
      x: n === 1 ? 50 : Math.round(7 + (i * 85) / (n - 1)),
      y: YS[i % YS.length],
    };
  });
}

/** Архив: все выступления, новые сверху; в пределах года — как в созвездии, от последней звезды. */
export function archive(stars: StarItem[]) {
  const all = stars.flatMap((s, i) => s.events.map((e) => ({ ...e, name: s.name, order: i })));
  return all.sort((a, b) => (b.year || '').localeCompare(a.year || '') || b.order - a.order);
}

export const imgKey = (img: Img) => (typeof img === 'string' ? img : img.src);

export const imgAlt = (img: Img, fallback: (id: MediaId) => string) => (typeof img === 'string' ? fallback(img) : img.alt);
