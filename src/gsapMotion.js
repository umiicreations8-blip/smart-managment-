import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Presentation-only motion layer. It never reads or writes inventory/Firebase data.
export function installGsapMotion() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pageContext = null;
  let frame = 0;

  const animateActivePage = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      pageContext?.revert();
      pageContext = null;

      const page = document.querySelector('.react-app-host .page.active');
      if (!page || reduceMotion.matches) {
        ScrollTrigger.refresh();
        return;
      }

      pageContext = gsap.context(() => {
        const targets = page.querySelectorAll(
          ':scope > .welcome, :scope > .stats > .stat, :scope > .panel, :scope > .toolbar, :scope > .tablewrap, :scope > .dashgrid > .panel'
        );

        targets.forEach((element) => {
          gsap.fromTo(
            element,
            { autoAlpha: 0, y: 22, scale: 0.985, filter: 'blur(5px)' },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              filter: 'blur(0px)',
              duration: 0.68,
              ease: 'power3.out',
              overwrite: 'auto',
              scrollTrigger: {
                trigger: element,
                start: 'top 92%',
                once: true
              }
            }
          );
        });
      }, page);

      ScrollTrigger.refresh();
    });
  };

  const onPageChange = () => animateActivePage();
  const onMotionPreferenceChange = () => animateActivePage();

  window.addEventListener('mtr:pagechange', onPageChange);
  reduceMotion.addEventListener?.('change', onMotionPreferenceChange);
  animateActivePage();

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('mtr:pagechange', onPageChange);
    reduceMotion.removeEventListener?.('change', onMotionPreferenceChange);
    pageContext?.revert();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  };
}
