import { preload } from 'react-dom';
import { MEDIA, type MediaId } from '@/lib/media';
import built from '@/public/content/site.json';
import { mediaSrc, uploadSrc } from '@/components/Photo';
import Preloader from '@/components/Preloader';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import ProgramIndex from '@/components/ProgramIndex';
import About from '@/components/About';
import Events from '@/components/Events';
import Partners from '@/components/Partners';
import Ribbon from '@/components/Ribbon';
import CaseSiberia from '@/components/CaseSiberia';
import PastShows from '@/components/PastShows';
import Services from '@/components/Services';
import ContactSheet from '@/components/ContactSheet';
import Intermission from '@/components/Intermission';
import CurtainCall from '@/components/CurtainCall';
import Footer from '@/components/Footer';
import Motion from '@/components/Motion';
import ContentGate from '@/components/ContentGate';

export default function Page() {
  // первый кадр сцены — главный кандидат LCP: AVIF с тем же srcset, что у <picture>
  // постер берём из содержимого сайта (его можно заменить в админке); загруженный — без AVIF
  const hero = built.hero.video.poster as unknown as MediaId | { src: string };
  if (typeof hero !== 'string') preload(uploadSrc(hero.src), { as: 'image', fetchPriority: 'high' });
  else preload(mediaSrc(hero, 800, 'avif'), {
    as: 'image',
    type: 'image/avif',
    fetchPriority: 'high',
    imageSizes: '100vw',
    imageSrcSet: MEDIA[hero].widths.map((w) => `${mediaSrc(hero, w, 'avif')} ${w}w`).join(', '),
  });
  return (
    <>
      <a href="#program" className="skip">
        К оглавлению
      </a>
      <Preloader />
      <ContentGate>
      <Header />
      <main>
        <Hero />
        <ProgramIndex />
        <About />
        <Events />
        <ContactSheet />
        <Ribbon id="a" variant="diag" />
        <CaseSiberia />
        <PastShows />
        <Ribbon id="b" variant="soft" />
        <Partners />
        <Services />
        <Intermission />
        <CurtainCall />
      </main>
      <Footer />
      <Motion />
      </ContentGate>
    </>
  );
}
