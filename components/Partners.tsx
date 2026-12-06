// «Партнёры» — как благодарности на последней странице программки.
import { PARTNERS } from '@/lib/data';
import { asset } from '@/lib/base';

export default function Partners() {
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
          {PARTNERS.map((p) => (
            <li className="partner" key={p.name} data-rv>
              <span className="partner-logo">
                {p.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset(p.logo.src)} width={p.logo.w} height={p.logo.h} alt={p.logo.kind === 'round' && !p.href ? `Фото: ${p.name}` : `Логотип: ${p.name}`} loading="lazy" className={`is-${p.logo.kind}`} />
                ) : (
                  <span className="partner-mark" aria-hidden="true">
                    {p.mark}
                  </span>
                )}
              </span>
              <span className="partner-text">
                <span className="partner-name">{p.name}</span>
                {(p.role || p.city) && <span className="partner-role">{[p.role, p.city].filter(Boolean).join(', ')}</span>}
              </span>
              {p.href && (
                <a href={p.href} className="link-u partner-link" target="_blank" rel="noopener noreferrer" aria-label={`${p.site}: ${p.name}`}>
                  {p.site} <span aria-hidden="true">↗</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
