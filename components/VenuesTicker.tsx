'use client';
// Бесконечная моно-строка площадок внизу сцены. Чистый CSS: две одинаковые половины, сдвиг на -50%. Список — из админки.
import { rows, useContent } from '@/lib/content';

export default function VenuesTicker() {
  const VENUES = rows(useContent().c.venues);
  const row = (hidden: boolean) => (
    <span className="tick-row" aria-hidden={hidden || undefined}>
      {VENUES.map((v, i) => (
        <span key={`${v}~${i}`} className="tick-item">
          {v}
          <span className="tick-dot" aria-hidden="true">
            ·
          </span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="tick mono" role="marquee" aria-label={`Площадки: ${VENUES.join(', ')}`}>
      <div className="tick-track">
        {row(true)}
        {row(true)}
        {row(true)}
        {row(true)}
      </div>
    </div>
  );
}
