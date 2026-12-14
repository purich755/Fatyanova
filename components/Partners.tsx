'use client';
// «Партнёры» — как благодарности на последней странице программки. Список — из админки.
import { useContent } from '@/lib/content';
import { uploadSet, uploadSrc } from './Photo';

export default function Partners() {
  const PARTNERS = useContent().c.partners;
  return (
    <section className="partners paper" id="partners" data-tone="paper" aria-labelledby="partners-title">
      <div className="wrap partners-grid">
        <header className="partners-head">
          <p className="no" data-rv>
            № 06
          </p>
          <h2 className="h2" id="partners-title" data-split>
            Партнёры
          </h2>
        </header>
        <ul className="partners-list">
          {PARTNERS.map((p, i) => (
            <li className="partner" key={`${p.name}~${i}`} data-rv>
              <span className="partner-logo">
                {p.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={uploadSrc(p.logo.src)} srcSet={uploadSet(p.logo)} sizes={p.kind === 'wide' ? '200px' : '96px'} width={p.logo.w} height={p.logo.h} alt={p.kind === 'round' && !p.href ? `Фото: ${p.name}` : `Логотип: ${p.name}`} loading="lazy" className={`is-${p.kind}`} />
                ) : (
                  <span className="partner-mark" aria-hidden="true">
                    {p.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}
                  </span>
                )}
              </span>
              <span className="partner-text">
                <span className="partner-name">{p.name}</span>
                {(p.role || p.city) && <span className="partner-role">{[p.role, p.city].filter(Boolean).join(', ')}</span>}
              </span>
              {p.href && (
                <a href={p.href} className="link-u partner-link" target="_blank" rel="noopener noreferrer" aria-label={`${p.site || 'Сайт'}: ${p.name}`}>
                  {p.site || 'Сайт'} <span aria-hidden="true">↗</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
