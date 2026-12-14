'use client';
// Шапка: монограмма «АФ», вкладки, телефон. По просьбе Анны (голосовое 14.12.2026) вкладки всегда видны наверху:
// нажали — страница переезжает к разделу; листаем — подсвечивается вкладка текущего раздела.
// На узких экранах вкладки — вторая строка шапки, листаются пальцем. Цвет — по фактуре секции под шапкой.
import { useEffect, useRef, useState } from 'react';
import { NAV, SITE } from '@/lib/data';
import { useContacts } from '@/lib/content';

const TABS = [...NAV, { label: 'Контакты', href: '#contacts' }];

export default function Header() {
  const ref = useRef<HTMLElement>(null);
  const C = useContacts();
  const [current, setCurrent] = useState('');
  const strip = useRef<HTMLElement>(null);

  // какой раздел сейчас на экране: тот, что пересекает линию на 35% высоты окна
  useEffect(() => {
    const ids = TABS.map((t) => t.href.slice(1));
    const vis = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) vis.set(e.target.id, e.isIntersecting);
        const on = ids.find((id) => vis.get(id));
        setCurrent(on ?? '');
      },
      { rootMargin: '-35% 0px -64% 0px' },
    );
    ids.forEach((id) => {
      const s = document.getElementById(id);
      if (s) io.observe(s);
    });
    return () => io.disconnect();
  }, []);

  // активная вкладка всегда в поле зрения полоски
  useEffect(() => {
    const s = strip.current;
    const a = s?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!s || !a || s.scrollWidth <= s.clientWidth) return;
    s.scrollTo({ left: a.offsetLeft - (s.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
  }, [current]);

  useEffect(() => {
    const el = ref.current!;
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        el.dataset.scrolled = y > 40 ? '1' : '0';
        last = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    // фактура под шапкой: следим за секциями, пересекающими полосу 0–header
    const sections = [...document.querySelectorAll<HTMLElement>('[data-tone]')];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) el.dataset.tone = (e.target as HTMLElement).dataset.tone;
      },
      { rootMargin: '-30px 0px -96% 0px' },
    );
    sections.forEach((s) => io.observe(s));
    return () => {
      window.removeEventListener('scroll', onScroll);
      io.disconnect();
    };
  }, []);

  return (
    <header className="hdr" ref={ref} data-tone="stage" data-hidden="0">
      <div className="hdr-in wrap">
        <a href="#top" className="hdr-mark" aria-label={`АФ — ${SITE.name}, в начало`}>
          <span className="hdr-glow" aria-hidden="true" />
          <span className="hdr-af">АФ</span>
        </a>
        <nav className="hdr-nav" aria-label="Разделы" ref={strip} data-lenis-prevent>
          {TABS.map((n) => (
            <a key={n.href} href={n.href} className="hdr-link" aria-current={current === n.href.slice(1) ? 'true' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
        <a href={C.phoneHref} className="hdr-tel">
          <span className="hdr-tel-full">{C.phone}</span>
          <span className="hdr-tel-ico" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M5 3.5h3.2l1.6 4.2-2 1.3a11 11 0 0 0 7.2 7.2l1.3-2 4.2 1.6V19a1.6 1.6 0 0 1-1.7 1.6C10.4 20.1 3.9 13.6 3.4 5.2A1.6 1.6 0 0 1 5 3.5Z" />
            </svg>
          </span>
          <span className="sr-only">Позвонить</span>
        </a>
      </div>
    </header>
  );
}
