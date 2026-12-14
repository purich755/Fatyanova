'use client';
// «События» — афиши. Сами события (дата, название, место, текст, афиша) Анна ведёт в админке:
// public/content/site.json → events. Прошедшие уходят с сайта сами на следующий день.
// У события 2 мая 2027 (details: 'pobeda') ниже — доводы, режиссёр-постановщик и ролик из файла Анны.
import { Fragment, useState } from 'react';
import { NEXT } from '@/lib/data';
import { dateParts, dateText, plain, upcoming, useContacts, useContent, type EventItem, type Img } from '@/lib/content';
import { lines } from '@/lib/text';
import Lightbox from './Lightbox';
import Photo from './Photo';
import VideoCard from './VideoCard';

export default function Events() {
  const content = useContent();
  const list = upcoming(content);
  const SITE = useContacts();
  const [lb, setLb] = useState<{ img: Img; caption: string; origin: HTMLElement } | null>(null);

  return (
    <section className="events paper" id="events" data-tone="paper" aria-labelledby="events-title">
      <div className="wrap">
        <header className="events-head">
          <p className="no" data-rv>
            № 02
          </p>
          <h2 className="h2" id="events-title" data-split>
            События
          </h2>
        </header>

        {list.length === 0 && (
          <div className="events-empty" data-rv>
            <p className="events-empty-t">Новые афиши готовим — скоро расскажем.</p>
            <p>
              Следите за новостями{' '}
              <a href={SITE.vk} className="link-u" target="_blank" rel="noopener noreferrer">
                во ВКонтакте
              </a>{' '}
              или напишите Анне — расскажет о ближайших проектах.
            </p>
          </div>
        )}

        {list.map((e) => (
          <Fragment key={e.id}>
            <EventCard e={e} onPoster={(origin) => e.poster && setLb({ img: e.poster, caption: `Афиша · ${dateText(e.date)}`, origin })} />
            {e.details === 'pobeda' && <Pobeda />}
          </Fragment>
        ))}
      </div>
      {lb && <Lightbox items={[{ id: lb.img, caption: lb.caption }]} index={0} origin={lb.origin} onClose={() => setLb(null)} onIndex={() => {}} />}
    </section>
  );
}

function EventCard({ e, onPoster }: { e: EventItem; onPoster: (origin: HTMLElement) => void }) {
  const SITE = useContacts();
  const d = dateParts(e.date);
  const paras = e.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <article className={`next-card paper${e.poster ? '' : ' next-card--noposter'}`} data-rv aria-labelledby={`ev-${e.id}`}>
      <div className="next-date" role="img" aria-label={dateText(e.date)}>
        <span className="next-day" aria-hidden="true">
          {d.day}
        </span>
        <span className="next-month" aria-hidden="true">
          {d.month} <span className="next-year">{d.year}</span>
        </span>
        <span className="next-place mono-sm" aria-hidden="true">
          {[e.city, e.venue].filter(Boolean).join(' · ')}
        </span>
      </div>
      <div className="next-body">
        <h3 className="h2 next-title" id={`ev-${e.id}`}>
          {/* после точки — новая строка: «Из Сибири с любовью. / *День Победы*» */}
          {lines(e.title.split(/(?<=\.)\s+/))}
        </h3>
        {e.headline && <p className="next-headline">{e.headline}</p>}
        {paras.map((p, i) => (
          <p className="next-lead" key={i}>
            {p}
          </p>
        ))}
        <div className="next-actions">
          <a href="#contacts" className="btn btn--ink" data-magnet>
            {NEXT.cta} <span className="arr">→</span>
          </a>
          <a href={SITE.whatsapp} className="link-u next-wa" target="_blank" rel="noopener noreferrer">
            {NEXT.wa} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      {e.poster && (
        <div className="next-poster">
          <button type="button" className="next-poster-btn" onClick={(ev) => onPoster(ev.currentTarget)} aria-label={`Открыть афишу крупно: ${plain(e.title)}`}>
            <Photo id={e.poster} sizes="(max-width: 899px) 90vw, 30vw" className="fill" />
          </button>
        </div>
      )}
    </article>
  );
}

/** Доводы, режиссёр-постановщик и ролик — только у концерта 2 мая 2027 (файл Анны и чат 03.12.2026). */
function Pobeda() {
  const P = useContent().c.pobeda;
  return (
    <div className="why">
      <VideoCard video={P.video} sizes="(max-width: 899px) 80vw, 28vw" className="why-video" />
      <div className="why-text">
        <h3 className="why-title" data-rv>
          {P.whyTitle}
        </h3>
        <dl className="why-list">
          {P.why.map((w, i) => (
            <Fragment key={`${w.k}~${i}`}>
              {/* режиссёр — перед последним доводом (по просьбе Анны 03.12: перед «Профессиональной поддержкой») */}
              {i === P.why.length - 1 && P.director.name && (
                <div className="why-row why-dir" data-rv>
                  <dt>{P.director.k}</dt>
                  <dd>
                    <figure className="dir">
                      <span className="dir-ph">
                        <Photo id={P.director.photo} sizes="(max-width: 899px) 30vw, 150px" className="fill" />
                      </span>
                      <figcaption>
                        <span className="dir-name">{P.director.name}</span>
                        <span className="dir-short">{P.director.short}</span>
                      </figcaption>
                    </figure>
                    <p className="dir-bio">{P.director.bio}</p>
                  </dd>
                </div>
              )}
              <div className="why-row" data-rv>
                <dt>{w.k}</dt>
                <dd>{w.v}</dd>
              </div>
            </Fragment>
          ))}
        </dl>
        <p className="why-close" data-rv>
          {P.closing}
        </p>
      </div>
    </div>
  );
}
