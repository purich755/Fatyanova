'use client';
// № 10 — «Поклон». Полноэкранный поклон всех участников; в последние ~100vh свет в зале гаснет —
// круг прожектора сужается к контактам.
import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, prefersReduced, PIN_QUERY } from '@/lib/gsap';
import { rows, useContacts, useContent } from '@/lib/content';
import { lines } from '@/lib/text';
import Photo from './Photo';

export default function CurtainCall() {
  const FINALE = useContent().c.finale;
  const SITE = useContacts();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const iris = el.querySelector<HTMLElement>('.cc-iris')!;
    const reduced = prefersReduced();
    el.dataset.live = '1';
    const ctx = gsap.context(() => {
      if (reduced) return;
      const mm = gsap.matchMedia();
      mm.add(PIN_QUERY, () => {
        // свет в зале гаснет: круг прожектора сужается к контактам (вместо закрывающегося занавеса)
        const r = { v: 120 };
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: '+=100%', pin: el.querySelector('.cc-pin'), scrub: 0.8 } });
        tl.to(r, { v: 44, ease: 'power2.inOut', duration: 1, onUpdate: () => iris.style.setProperty('--iris', r.v.toFixed(1) + '%') }, 0)
          .to(el.querySelector('.cc-photo'), { scale: 1.06, ease: 'none', duration: 1 }, 0)
          .to(el.querySelector('.cc-dim'), { opacity: 0.85, ease: 'none', duration: 1 }, 0)
          .fromTo(el.querySelector('.cc-light'), { opacity: 0.4 }, { opacity: 1, ease: 'none', duration: 1 }, 0);
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section className="cc stage" id="contacts" ref={ref} data-tone="stage" aria-labelledby="cc-title">
      <div className="cc-pin">
        <Photo id={FINALE.photo} sizes="100vw" className="fill cc-photo" pos="50% 40%" posMobile="42% 50%" />
        <div className="cc-dim" aria-hidden="true" />
        <div className="cc-light" aria-hidden="true" />
        <div className="cc-iris" aria-hidden="true" />
        <div className="cc-panel">
          <p className="no cc-no">Контакты</p>
          <h2 className="h2 cc-title" id="cc-title">
            {lines(rows(FINALE.title))}
          </h2>
          <a href={SITE.phoneHref} className="cc-phone">
            {SITE.phone}
          </a>
          <div className="cc-actions">
            <a href={SITE.vk} className="btn" target="_blank" rel="noopener noreferrer" data-magnet>
              {FINALE.vkLabel} <span className="arr">↗</span>
            </a>
            <a href={SITE.whatsapp} className="btn btn--ghost" target="_blank" rel="noopener noreferrer">
              {FINALE.waLabel} <span className="arr">↗</span>
            </a>
          </div>
          <p className="cc-alt mono-sm">
            {SITE.max} · <a href={`mailto:${SITE.email}`} className="link-u">{SITE.email}</a>
          </p>
          <p className="mono cc-city">{SITE.city}</p>
        </div>
      </div>
    </section>
  );
}
