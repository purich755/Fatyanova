// Фото из public/media: <picture> с AVIF + WebP. Атрибуты <img> (lazy, decoding, fetchPriority,
// без blur-заглушки: она раздувала HTML на ~50 КБ, у рамок и так тёмный/бумажный фон) даёт next/image через getImageProps, srcset — свой, из реально собранных ширин.
import { getImageProps } from 'next/image';
import type { CSSProperties } from 'react';
import { MEDIA, type MediaId } from '@/lib/media';
import { BASE } from '@/lib/base';
import type { Img, Upload } from '@/lib/content';

export const mediaSrc = (id: MediaId, w: number, ext: 'avif' | 'webp' = 'webp') => `${BASE}/media/${id}-${w}.${ext}`;

/** ближайшая собранная ширина не меньше нужной */
export function pickWidth(id: MediaId, want: number) {
  const ws = MEDIA[id].widths;
  return ws.find((w) => w >= want) ?? ws[ws.length - 1];
}

const srcSet = (id: MediaId, ext: 'avif' | 'webp') => MEDIA[id].widths.map((w) => `${mediaSrc(id, w, ext)} ${w}w`).join(', ');

type Props = {
  /** встроенное фото (MediaId) или загруженное через админку */
  id: Img;
  sizes: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  alt?: string;
  /** object-position кадра; на мобильных можно переопределить через --pos-m */
  pos?: string;
  posMobile?: string;
  style?: CSSProperties;
  draggable?: boolean;
};

/** адрес загруженного файла (в JSON путь от корня сайта: content/uploads/…) */
export const uploadSrc = (src: string) => `${BASE}/${src.replace(/^\/+/, '')}`;
export const uploadSet = (u: Upload) => (u.set?.length ? u.set.map(([w, s]) => `${uploadSrc(s)} ${w}w`).join(', ') : undefined);
/** самый крупный вариант — для лайтбокса */
export const imgLarge = (img: Img) => (typeof img === 'string' ? mediaSrc(img, MEDIA[img].widths[MEDIA[img].widths.length - 1]) : uploadSrc(img.src));
export const imgSize = (img: Img) => (typeof img === 'string' ? { w: MEDIA[img].w, h: MEDIA[img].h, alt: MEDIA[img].alt } : { w: img.w, h: img.h, alt: img.alt });
/** миниатюра для постера видео и т. п. */
export const imgThumb = (img: Img, want: number) => (typeof img === 'string' ? mediaSrc(img, pickWidth(img, want)) : uploadSrc((img.set?.find(([w]) => w >= want) ?? [0, img.src])[1]));

export default function Photo({ id, sizes, className, imgClassName, priority, alt, pos, posMobile, style, draggable }: Props) {
  if (typeof id !== 'string') return <UploadPhoto u={id} sizes={sizes} className={className} imgClassName={imgClassName} alt={alt} pos={pos} posMobile={posMobile} style={style} draggable={draggable} />;
  const m = MEDIA[id];
  const { props } = getImageProps({
    src: id,
    alt: alt ?? m.alt,
    width: m.w,
    height: m.h,
    sizes,
    priority,
    loader: ({ width }) => mediaSrc(id, pickWidth(id, Math.max(width, 1200))),
  });
  const { srcSet: _ignored, style: phStyle, ...img } = props; // eslint-disable-line @typescript-eslint/no-unused-vars
  const vars = { ...(pos ? { '--pos': pos } : {}), ...(posMobile ? { '--pos-m': posMobile } : {}) } as CSSProperties;
  return (
    <picture className={className} style={{ ...vars, ...style }}>
      <source type="image/avif" srcSet={srcSet(id, 'avif')} sizes={sizes} />
      <img {...img} srcSet={srcSet(id, 'webp')} className={imgClassName} style={phStyle} draggable={draggable} fetchPriority={priority ? "high" : undefined} />
    </picture>
  );
}

function UploadPhoto({ u, sizes, className, imgClassName, alt, pos, posMobile, style, draggable }: Omit<Props, 'id' | 'priority'> & { u: Upload }) {
  const vars = { ...(pos ? { '--pos': pos } : {}), ...(posMobile ? { '--pos-m': posMobile } : {}) } as CSSProperties;
  return (
    <picture className={className} style={{ ...vars, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={uploadSrc(u.src)} srcSet={uploadSet(u)} sizes={sizes} width={u.w} height={u.h} alt={alt ?? u.alt} loading="lazy" decoding="async" className={imgClassName} draggable={draggable} />
    </picture>
  );
}
