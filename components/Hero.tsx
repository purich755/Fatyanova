'use client';
// № 01 — Первый экран. После третьего звонка «поднимается свет рампы»: тёмная завеса уходит вверх
// и открывает сцену — видео с концерта Вячеслава Макарова (по просьбе Анны вместо фото; шторы убраны).
// Первый кадр ролика стоит картинкой (это LCP), само видео подключается после load.
import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, SplitText, prefersReduced, PIN_QUERY } from '@/lib/gsap';
import { HERO_WATCH } from '@/lib/data';
import { dateText, rows, upcoming, useContent, venueShort, videoSrc } from '@/lib/content';
import { rich } from '@/lib/text';
import Photo from './Photo';
import Spotlight from './Spotlight';
import VenuesTicker from './VenuesTicker';

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  // ближайшее событие — из админки
  const content = useContent();
  const next = upcoming(content)[0];
  const H = content.c.hero;
  const kicker = rows(H.kicker);
  const nextWhere = next ? venueShort(next.venue) || next.city : '';

  // видео — после load: на телефонах облегчённая версия, при reduced-motion и Save-Data остаётся кадр
  useEffect(() => {
    const v = video.current!;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (prefersReduced() || conn?.saveData) return;
    let t = 0;
    const start = () => {
      t = window.setTimeout(() => {
        v.src = videoSrc(window.matchMedia('(max-width: 767px)').matches ? H.video.mobile || H.video.src : H.video.src);
        v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
        v.play().catch(() => {});
      }, 400);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    // вне экрана видео стоит
    const io = new IntersectionObserver(([e]) => {
      if (!v.src) return;
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    });
    io.observe(v);
    return () => {
      clearTimeout(t);
      window.removeEventListener('load', start);
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = ref.current!;
    const h1 = el.querySelector<HTMLElement>('h1')!;
    const fades = el.querySelectorAll<HTMLElement>('[data-hero-fade]');
    const veil = el.querySelector<HTMLElement>('.hero-veil')!;
    el.dataset.live = '1';
    if (prefersReduced()) {
      gsap.set(veil, { autoAlpha: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      const split = SplitText.create(h1, { type: 'lines', mask: 'lines', linesClass: 'hl', aria: 'none', autoSplit: false });
      split.masks?.forEach((m) => m.classList.add('split-mask'));
      gsap.set(split.lines, { yPercent: 110 });
      gsap.set(fades, { autoAlpha: 0, y: 24 });

      const open = () => {
        const tl = gsap.timeline();
        // свет поднимается от рампы: завеса уезжает вверх, по её краю идёт тёплая полоса
        tl.to(veil, { yPercent: -101, duration: 1.5, ease: 'power3.inOut' })
          .fromTo(el.querySelector('.hero-stage'), { scale: 1.08 }, { scale: 1, duration: 2.4, ease: 'power3.out' }, 0)
          .to(split.lines, { yPercent: 0, duration: 1.05, stagger: 0.08, ease: 'power4.out' }, 0.7)
          .to(fades, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.08 }, 1);
        el.dataset.open = '1';
      };
      if (window.__faOpened) gsap.delayedCall(0.15, open);
      else window.addEventListener('fa:open', () => open(), { once: true });

      // лист программки наезжает на закреплённую сцену (только десктоп)
      const mm = gsap.matchMedia();
      mm.add(PIN_QUERY, () => {
        ScrollTrigger.create({ trigger: el, start: 'top top', end: '+=100%', pin: true, pinSpacing: false });
        gsap.to(el.querySelector('.hero-dim'), { opacity: 0.75, ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: '+=100%', scrub: true } });
        gsap.to(el.querySelector('.hero-in'), { yPercent: -8, scale: 0.97, ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: '+=100%', scrub: true } });
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section className="hero stage" id="top" ref={ref} data-tone="stage" aria-labelledby="hero-title">
      <div className="hero-in">
        <div className="hero-stage">
          <Photo id={H.video.poster} sizes="100vw" priority className="fill hero-poster" pos="50% 50%" posMobile="58% 50%" />
          <video ref={video} className="hero-video" muted loop playsInline preload="none" aria-label={H.video.label} />
        </div>
        <Spotlight />
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-dim" aria-hidden="true" />

        <div className="hero-copy wrap">
          <a href="#events" className="hero-next mono-sm" data-hero-fade style={next ? undefined : { visibility: 'hidden' }} aria-hidden={next ? undefined : true} tabIndex={next ? undefined : -1}>
            <span className="hero-next-dot" aria-hidden="true" />
            <span className="hero-next-full">{next ? `Ближайшая программа · ${dateText(next.date)} · ${nextWhere}` : ''}</span>
            <span className="hero-next-short">{next ? `${dateText(next.date)} · ${nextWhere}` : ''}</span>
            <span aria-hidden="true">→</span>
          </a>
          {/* строки заданы явно: подмена шрифта не меняет переносы и не сдвигает прижатый к низу блок (CLS) */}
          <p className="mono hero-kicker" data-hero-fade>
            <span>{kicker[0]}</span>
            <span className="hero-kicker-sep" aria-hidden="true"> · </span>
            <span>{kicker[1]}</span>
          </p>
          <h1 className="display hero-title" id="hero-title">
            {rows(H.title).map((t, i) => (
              <span className="ln" key={i}>
                {rich(t)}{' '}
              </span>
            ))}
          </h1>
          <p className="lead hero-lead" data-hero-fade>
            {H.lead}
          </p>
          <div className="hero-actions" data-hero-fade>
            <a href="#contacts" className="btn" data-magnet>
              {H.cta} <span className="arr">→</span>
            </a>
            <a href="#stars" className="link-u hero-watch">
              {HERO_WATCH} <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
        <VenuesTicker />
      </div>
      <div className="hero-veil" aria-hidden="true" />
    </section>
  );
}
