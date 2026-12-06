'use client';
// «События» — концерт 2 мая 2027: афиша, ролик и текст из файла Анны (02.12.2026).
// Это приглашение коллективам, а не продажа билетов: кнопка ведёт к контактам.
import { Fragment, useState } from 'react';
import { NEXT, SITE } from '@/lib/data';
import { lines } from '@/lib/text';
import Lightbox from './Lightbox';
import Photo from './Photo';
import VideoCard from './VideoCard';

export default function Events() {
  const [origin, setOrigin] = useState<HTMLElement | null>(null);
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

        <article className="next-card paper" data-rv aria-labelledby="next-title">
          <div className="next-date" role="img" aria-label={`${NEXT.day} ${NEXT.month} ${NEXT.year}`}>
            <span className="next-day" aria-hidden="true">
              {NEXT.day}
            </span>
            <span className="next-month" aria-hidden="true">
              {NEXT.month} <span className="next-year">{NEXT.year}</span>
            </span>
            <span className="next-place mono-sm" aria-hidden="true">
              {NEXT.place}
            </span>
          </div>
          <div className="next-body">
            <h3 className="h2 next-title" id="next-title">
              {lines(NEXT.title)}
            </h3>
            <p className="next-headline">{NEXT.headline}</p>
            <p className="next-lead">{NEXT.text}</p>
            <div className="next-actions">
              <a href="#contacts" className="btn btn--ink" data-magnet>
                {NEXT.cta} <span className="arr">→</span>
              </a>
              <a href={SITE.whatsapp} className="link-u next-wa" target="_blank" rel="noopener noreferrer">
                {NEXT.wa} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          <div className="next-poster">
            <button type="button" className="next-poster-btn" onClick={(e) => setOrigin(e.currentTarget)} aria-label="Открыть афишу крупно">
              <Photo id={NEXT.poster} sizes="(max-width: 899px) 90vw, 30vw" className="fill" />
            </button>
          </div>
        </article>

        <div className="why">
          <VideoCard video={NEXT.video} sizes="(max-width: 899px) 80vw, 28vw" className="why-video" />
          <div className="why-text">
            <h3 className="why-title" data-rv>
              {NEXT.whyTitle}
            </h3>
            <dl className="why-list">
              {NEXT.why.map((w) => (
                <Fragment key={w.k}>
                  {w.k === 'Профессиональная поддержка' && (
                    <div className="why-row why-dir" data-rv>
                      <dt>{NEXT.director.k}</dt>
                      <dd>
                        <figure className="dir">
                          <span className="dir-ph">
                            <Photo id={NEXT.director.photo} sizes="(max-width: 899px) 30vw, 150px" className="fill" />
                          </span>
                          <figcaption>
                            <span className="dir-name">{NEXT.director.name}</span>
                            <span className="dir-short">{NEXT.director.short}</span>
                          </figcaption>
                        </figure>
                        <p className="dir-bio">{NEXT.director.bio}</p>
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
              {NEXT.closing}
            </p>
          </div>
        </div>
      </div>
      {origin && <Lightbox items={[{ id: NEXT.poster, caption: 'Афиша · 2 мая 2027' }]} index={0} origin={origin} onClose={() => setOrigin(null)} onIndex={() => {}} />}
    </section>
  );
}
