'use client';
// «О нас» — текст и ролик из файла Анны «для сайта» (02.12.2026), подпись прописью. Тексты — из админки.
import { rows, useContent } from '@/lib/content';
import Signature from './Signature';
import VideoCard from './VideoCard';

export default function About() {
  const ABOUT = useContent().c.about;
  return (
    <section className="about paper" id="about" data-tone="paper" aria-labelledby="about-title">
      <div className="wrap about-grid">
        <header className="about-head">
          <p className="no" data-rv>
            № 01
          </p>
          <h2 className="h2" id="about-title" data-split>
            О <em>нас</em>
          </h2>
        </header>
        <p className="about-intro" data-rv>
          {ABOUT.intro}
        </p>
        <div className="about-video" data-rv>
          <div className="mat">
            <VideoCard video={ABOUT.video} sizes="(max-width: 899px) 92vw, 52vw" />
          </div>
        </div>
        <div className="about-text">
          <p data-rv>{ABOUT.text}</p>
          <p className="about-offer-t" data-rv>
            {ABOUT.offerTitle}
          </p>
          <ul className="about-offer">
            {rows(ABOUT.offer).map((o) => (
              <li key={o} data-rv>
                {o}
              </li>
            ))}
          </ul>
        </div>
        <div className="about-close" data-rv>
          <p>{ABOUT.closing}</p>
          <Signature />
        </div>
      </div>
    </section>
  );
}
