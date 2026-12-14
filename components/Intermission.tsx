'use client';
// № 09 — «Антракт». Лёгкий бумажный лист: три шага и кнопка связи. Никаких форм. Тексты — из админки.
import { rows, useContent } from '@/lib/content';
import { lines } from '@/lib/text';

export default function Intermission() {
  const JOIN = useContent().c.join;
  return (
    <section className="join paper" id="join" data-tone="paper" aria-labelledby="join-title">
      <div className="wrap join-grid">
        <p className="join-k mono" data-rv>
          Антракт <span className="join-to">· {JOIN.to}</span>
        </p>
        <h2 className="h2 join-title" id="join-title" data-split>
          {lines(rows(JOIN.title))}
        </h2>
        <ol className="join-steps">
          {rows(JOIN.steps).map((s, i) => (
            <li key={`${s}~${i}`} data-rv>
              <span className="mono join-n">{i + 1})</span>
              <span className="join-s">{s}</span>
            </li>
          ))}
        </ol>
        <ul className="join-terms" aria-label="Условия работы" data-rv>
          {rows(JOIN.terms).map((t, i) => (
            <li key={`${t}~${i}`} className="mono-sm">
              {t}
            </li>
          ))}
        </ul>
        <p className="join-parents" data-rv>
          {JOIN.parents}
        </p>
        <div className="join-cta" data-rv>
          <a href="#contacts" className="btn btn--ink" data-magnet>
            {JOIN.cta} <span className="arr">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}
