'use client';
// Ролик по клику: до нажатия стоит кадр (ничего не грузится), после — видео со звуком и обычными кнопками.
import { useState } from 'react';
import { asset } from '@/lib/base';
import type { MediaId } from '@/lib/media';
import Photo from './Photo';

export default function VideoCard({ video, sizes, className = '' }: { video: { src: string; poster: MediaId; label: string }; sizes: string; className?: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className={`vcard ${className}`}>
      <div className="vcard-frame">
        <Photo id={video.poster} sizes={sizes} className="fill" alt="" />
        {on ? (
          <video className="vcard-video" src={asset(video.src)} controls autoPlay playsInline aria-label={video.label} />
        ) : (
          <button type="button" className="vcard-play" onClick={() => setOn(true)} aria-label={`Смотреть: ${video.label}`}>
            <span className="vcard-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                <path d="M8 5.2v13.6a.6.6 0 0 0 .92.5l10.4-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2Z" />
              </svg>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
