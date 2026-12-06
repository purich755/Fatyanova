import { preload } from 'react-dom';
import { MEDIA } from '@/lib/media';
import { HERO } from '@/lib/data';
import { mediaSrc } from '@/components/Photo';
import Preloader from '@/components/Preloader';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import ProgramIndex from '@/components/ProgramIndex';
import About from '@/components/About';
import Events from '@/components/Events';
import Partners from '@/components/Partners';
import StageSteps from '@/components/StageSteps';
import Ribbon from '@/components/Ribbon';
import CaseSiberia from '@/components/CaseSiberia';
import PastShows from '@/components/PastShows';
import Services from '@/components/Services';
import ContactSheet from '@/components/ContactSheet';
import Intermission from '@/components/Intermission';
import CurtainCall from '@/components/CurtainCall';
import Footer from '@/components/Footer';
import Motion from '@/components/Motion';

export default function Page() {
  // первый кадр сцены — главный кандидат LCP: AVIF с тем же srcset, что у <picture>
  const hero = HERO.poster;
  preload(mediaSrc(hero, 800, 'avif'), {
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
      <Header />
      <main>
        <Hero />
        <ProgramIndex />
        <About />
        <StageSteps />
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
    </>
  );
}
