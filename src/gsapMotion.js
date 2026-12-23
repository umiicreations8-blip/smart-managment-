import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Keep motion lightweight: animate transforms and opacity, avoiding expensive blur/shadow filters.
export function installGsapMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pageContext;
  let frame = 0;

  const animatePage = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      pageContext?.revert();
      pageContext = undefined;

      const page = document.querySelector('.react-app-host .page.active')
        || document.querySelector('.page.active');
      if (!page || reduced.matches) {
        ScrollTrigger.refresh();
        return;
      }

      pageContext = gsap.context(() => {
        const intro = page.querySelector('.welcome');
        const cards = page.querySelectorAll('.stats .stat');
        const panels = page.querySelectorAll('.panel');
        const tables = page.querySelectorAll('.toolbar, .tablewrap');

        if (intro) {
          gsap.fromTo(intro,
            { autoAlpha: 0, y: 18 },
            { autoAlpha: 1, y: 0, duration: 0.42, ease: 'power2.out', overwrite: 'auto' }
          );
        }

        if (cards.length) {
          gsap.fromTo(cards,
            { autoAlpha: 0, y: 22, scale: 0.985 },
            {
              autoAlpha: 1, y: 0, scale: 1,
              duration: 0.46, stagger: 0.055, delay: 0.025,
              ease: 'power2.out', overwrite: 'auto'
            }
          );
        }

        if (panels.length) {
          gsap.fromTo(panels,
            { autoAlpha: 0, y: 18 },
            {
              autoAlpha: 1, y: 0,
              duration: 0.42, stagger: 0.05, delay: 0.04,
              ease: 'power2.out', overwrite: 'auto'
            }
          );
        }

        if (tables.length) {
          gsap.fromTo(tables,
            { autoAlpha: 0, y: 12 },
            {
              autoAlpha: 1, y: 0,
              duration: 0.34, stagger: 0.035, delay: 0.05,
              ease: 'power2.out', overwrite: 'auto'
            }
          );
        }

        // Short, one-time reveals for content further down the page.
        page.querySelectorAll('.tablewrap, .panel').forEach((element) => {
          if (element.getBoundingClientRect().top < window.innerHeight * 0.9) return;
          gsap.fromTo(element,
            { y: 14, autoAlpha: 0.88 },
            {
              y: 0, autoAlpha: 1, duration: 0.38, ease: 'power2.out',
              scrollTrigger: { trigger: element, start: 'top 94%', once: true }
            }
          );
        });
      }, page);

      ScrollTrigger.refresh();
    });
  };

  const onPageChange = animatePage;
  const onPreferenceChange = animatePage;

  const onPointerOver = (event) => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const target = event.target instanceof Element
      ? event.target.closest('.stat, .panel, .btn, .stepper-pages button')
      : null;
    if (!target || target.contains(event.relatedTarget)) return;
    gsap.to(target, {
      y: -3,
      scale: target.matches('.btn, .stepper-pages button') ? 1.02 : 1.012,
      duration: 0.16,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const onPointerOut = (event) => {
    const target = event.target instanceof Element
      ? event.target.closest('.stat, .panel, .btn, .stepper-pages button')
      : null;
    if (!target || target.contains(event.relatedTarget)) return;
    gsap.to(target, {
      y: 0, scale: 1,
      duration: 0.18, ease: 'power2.out', overwrite: 'auto'
    });
  };

  window.addEventListener('mtr:pagechange', onPageChange);
  document.addEventListener('pointerover', onPointerOver);
  document.addEventListener('pointerout', onPointerOut);
  reduced.addEventListener?.('change', onPreferenceChange);
  animatePage();

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('mtr:pagechange', onPageChange);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('pointerout', onPointerOut);
    reduced.removeEventListener?.('change', onPreferenceChange);
    pageContext?.revert();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  };
}
