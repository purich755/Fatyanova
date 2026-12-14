'use client';
// Когда с сервера пришла более свежая версия content/site.json (Анна что-то поменяла в админке),
// страница под шапкой собирается заново: у pin-сцен GSAP могло поменяться число кадров,
// и пересоздать их чище, чем латать на лету. Пока версия та же, что в сборке, ничего не происходит.
import { Fragment, type ReactNode } from 'react';
import { useContentKey } from '@/lib/content';

export default function ContentGate({ children }: { children: ReactNode }) {
  return <Fragment key={useContentKey()}>{children}</Fragment>;
}
