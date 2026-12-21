import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Motion is deliberately isolated from inventory, Excel and Firebase logic.
export function installGsapMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pageContext;
  let frame = 0;

  const animatePage = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      pageContext?.revert();
      pageContext = undefined;

      // The legacy dashboard markup is mounted in .react-app-host.
      // Querying .page.active directly also supports its dynamically added pages.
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
            { autoAlpha: 0, y: 34, filter: 'blur(7px)' },
            { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.85, ease: 'power3.out' }
          );
        }

        if (cards.length) {
          gsap.fromTo(cards,
            { autoAlpha: 0, y: 48, scale: 0.94, rotateX: 7, transformPerspective: 800 },
            {
              autoAlpha: 1, y: 0, scale: 1, rotateX: 0,
              duration: 0.85, stagger: 0.11, delay: 0.08,
              ease: 'back.out(1.35)', overwrite: 'auto'
            }
          );
        }

        if (panels.length) {
          gsap.fromTo(panels,
            { autoAlpha: 0, y: 38, scale: 0.975 },
            {
              autoAlpha: 1, y: 0, scale: 1,
              duration: 0.8, stagger: 0.1, delay: 0.12,
              ease: 'power3.out', overwrite: 'auto'
            }
          );
        }

        if (tables.length) {
          gsap.fromTo(tables,
            { autoAlpha: 0, y: 24 },
            {
              autoAlpha: 1, y: 0,
              duration: 0.65, stagger: 0.08, delay: 0.18,
              ease: 'power2.out', overwrite: 'auto'
            }
          );
        }

        // Scroll-linked reveals for longer pages.
        page.querySelectorAll('.tablewrap, .panel').forEach((element) => {
          if (element.getBoundingClientRect().top < window.innerHeight * 0.9) return;
          gsap.fromTo(element,
            { y: 26, autoAlpha: 0.75 },
            {
              y: 0, autoAlpha: 1, duration: 0.65, ease: 'power2.out',
              scrollTrigger: { trigger: element, start: 'top 92%', once: true }
            }
          );
        });
      }, page);

      ScrollTrigger.refresh();
    });
  };

  const onPageChange = () => animatePage();
  const onPreferenceChange = () => animatePage();

  const onPointerOver = (event) => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const target = event.target instanceof Element
      ? event.target.closest('.stat, .panel, .btn, .stepper-pages button')
      : null;
    if (!target || target.contains(event.relatedTarget)) return;
    gsap.to(target, {
      y: -6,
      scale: target.matches('.btn, .stepper-pages button') ? 1.045 : 1.025,
      boxShadow: '0 22px 48px rgba(215, 95, 160, 0.18)',
      duration: 0.28,
      ease: 'power3.out',
      overwrite: 'auto'
    });
  };

  const onPointerOut = (event) => {
    const target = event.target instanceof Element
      ? event.target.closest('.stat, .panel, .btn, .stepper-pages button')
      : null;
    if (!target || target.contains(event.relatedTarget)) return;
    gsap.to(target, {
      y: 0, scale: 1, clearProps: 'boxShadow',
      duration: 0.38, ease: 'elastic.out(1, 0.55)', overwrite: 'auto'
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
