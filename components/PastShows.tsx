'use client';
// № 05 — «Выступления со звёздами» (просьба Анны 22.11.2026: «такую вкладку, как прошедшие… семь выступлений
// со звёздами, выезды в Музей Победы… даты не пишем, просто год»). Сверху — созвездие из восьми звёзд:
// наведение / нажатие открывает карточку с годом и фактом, ссылка ведёт к фото. Ниже — архив:
// у каждого события год, название и ровно три кадра («чтобы у всех было одинаково»), кадры открываются в лайтбоксе.
import { useEffect, useRef, useState } from 'react';
import { gsap, prefersReduced } from '@/lib/gsap';
import { archive, starLayout, useContent, type StarEvent } from '@/lib/content';
import { imgKey } from '@/lib/content';
import { imgSize } from './Photo';
import Photo from './Photo';
import StarsCanvas from './StarsCanvas';
import Lightbox from './Lightbox';

// линия созвездия в координатах 1000×600 (x, y звёзд — проценты)
const VB = { w: 1000, h: 600 };
type Past = StarEvent & { name: string };

function highlight(id: string) {
  const row = document.getElementById(`past-${id}`);
  if (!row) return;
  row.classList.remove('is-hl');
  void row.offsetWidth;
  row.classList.add('is-hl');
}

export default function PastShows() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [lb, setLb] = useState<{ past: Past; i: number; origin: HTMLElement | null } | null>(null);
  // звёзды и выступления — из админки (public/content/site.json)
  const { c } = useContent();
  const STARS = starLayout(c.stars);
  const PAST = archive(c.stars);
  const LINE = 'M' + STARS.map((s) => `${(s.x / 100) * VB.w} ${(s.y / 100) * VB.h}`).join('L');

  useEffect(() => {
    const el = ref.current!;
    const line = el.querySelector<SVGPathElement>('.sky-line');
    if (!line || prefersReduced()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: el.querySelector('.sky'), start: 'top 80%', end: 'center 45%', scrub: 0.8 } });
      gsap.from(el.querySelectorAll('.star'), { autoAlpha: 0, scale: 0.4, stagger: 0.1, duration: 0.8, ease: 'back.out(2)', scrollTrigger: { trigger: el.querySelector('.sky'), start: 'top 75%', once: true } });
    }, el);
    return () => ctx.revert();
  }, []);

  // открытая карточка — выезд сбоку
  useEffect(() => {
    const card = ref.current?.querySelector<HTMLElement>('.sky-card');
    if (!card || prefersReduced()) return;
    gsap.fromTo(card, { x: 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
  }, [active, open]);

  const show = (i: number) => {
    setActive(i);
    setOpen(true);
  };
  const s = STARS[Math.min(active, STARS.length - 1)];

  return (
    <section className="sky-sec stage" id="stars" ref={ref} data-tone="stage" aria-labelledby="stars-title">
      <StarsCanvas mode="field" className="sky-field" />
      <div className="wrap sky-head">
        <p className="no" data-rv>
          № 05
        </p>
        <h2 className="h2" id="stars-title" data-split>
          Выступления <em>со звёздами</em>
        </h2>
      </div>

      {/* десктоп: созвездие и карточка */}
      <div className="wrap sky-wrap">
        <div className="sky">
          <svg className="sky-svg" viewBox={`0 0 ${VB.w} ${VB.h}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="sky-line" d={LINE} pathLength={1} />
          </svg>
          {STARS.map((st, i) => (
            <button
              key={st.id}
              type="button"
              className="star"
              style={{ left: `${st.x}%`, top: `${st.y}%` }}
              aria-expanded={open && active === i}
              aria-controls="sky-card"
              data-on={active === i ? '1' : '0'}
              onMouseEnter={() => show(i)}
              onFocus={() => show(i)}
              onClick={() => show(i)}
            >
              <span className="star-dot" aria-hidden="true" />
              <span className="star-name">{st.name}</span>
              {st.years && <span className="star-year mono-sm">{st.years}</span>}
            </button>
          ))}
        </div>
        <aside className="sky-card paper" id="sky-card" aria-live="polite">
          <p className="mono-sm sky-card-k">
            Звезда № {active + 1} из {STARS.length}
            {s.years ? ` · ${s.years}` : ''}
          </p>
          <h3 className="h3 sky-card-name">{s.name}</h3>
          {s.title && <p className="sky-card-title">{s.title}</p>}
          <p className="sky-card-fact">{s.fact}</p>
          {s.past ? (
            <a href={`#past-${s.past}`} className="link-u sky-card-link" onClick={() => highlight(s.past!)}>
              Фото с выступления <span aria-hidden="true">↓</span>
            </a>
          ) : (
            <p className="mono-sm sky-card-soon">Фото добавим</p>
          )}
        </aside>
      </div>

      {/* мобильные: строки программы вместо неба */}
      <ol className="wrap star-list" aria-label="Звёзды, с которыми выступали коллективы центра">
        {STARS.map((st) => (
          <li key={st.id} className="star-row">
            <span className="star-row-y mono-sm">{st.years || '✦'}</span>
            <span className="star-row-main">
              <span className="star-row-name">{st.name}</span>
              {st.title && <span className="star-row-title">{st.title}</span>}
              <span className="star-row-fact">{st.fact}</span>
            </span>
            {st.past && (
              <a href={`#past-${st.past}`} className="star-row-link mono-sm" onClick={() => highlight(st.past!)} aria-label={`Фото: ${st.name}`}>
                фото ↓
              </a>
            )}
          </li>
        ))}
      </ol>

      {/* архив */}
      <div className="wrap past">
        <ol className="past-list">
          {PAST.map((p) => (
            <li className="past-item" id={`past-${p.id}`} key={p.id} data-rv>
              <span className="past-year">{p.year || <span aria-hidden="true">✦</span>}</span>
              <div className="past-text">
                <h3 className="past-title">{p.name}</h3>
                <p className="past-sub">{p.caption}</p>
                {p.place && <p className="past-place mono-sm">{p.place}</p>}
              </div>
              <ul className="past-photos">
                {p.photos.map((id, i) => (
                  <li key={`${imgKey(id)}~${i}`}>
                    <button type="button" className="past-ph" onClick={(e) => setLb({ past: p, i, origin: e.currentTarget })} aria-label={`Открыть фото ${i + 1} из ${p.photos.length}: ${imgSize(id).alt}`}>
                      <Photo id={id} sizes="(max-width: 767px) 78vw, (max-width: 1099px) 30vw, 21vw" className="fill" />
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>

      {lb && (
        <Lightbox
          items={lb.past.photos.map((id) => ({ id, caption: [lb.past.name, lb.past.year].filter(Boolean).join(' · ') }))}
          index={lb.i}
          origin={lb.origin}
          onClose={() => setLb(null)}
          onIndex={(i) => setLb({ ...lb, i })}
        />
      )}
    </section>
  );
}
