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

  const hoverSelector = '.stat, .panel, .btn, .stepper-pages button';
  const tiltSelector = '.dashboard-kpis > .stat, .dashboard-import-stats > .stat, .dashboard-cost-stats > .stat, .dashboard-charts > .panel, .itr-dashboard-card';

  const onPointerMove = (event) => {
    if (reduced.matches || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const target = event.target instanceof Element ? event.target.closest(tiltSelector) : null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const x = (event.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const y = (event.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    gsap.to(target, {
      rotationX: gsap.utils.clamp(-4.5, 4.5, -y * 9),
      rotationY: gsap.utils.clamp(-6, 6, x * 12),
      transformPerspective: 950,
      transformOrigin: 'center center',
      duration: 0.24,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const resetTilt = (target) => {
    if (!target || !target.matches(tiltSelector)) return;
    gsap.to(target, {
      rotationX: 0,
      rotationY: 0,
      duration: 0.42,
      ease: 'power3.out',
      overwrite: 'auto'
    });
  };

  const onPointerOver = (event) => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const target = event.target instanceof Element
      ? event.target.closest(hoverSelector)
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
      ? event.target.closest(hoverSelector)
      : null;
    if (!target || target.contains(event.relatedTarget)) return;
    gsap.to(target, {
      y: 0, scale: 1,
      duration: 0.18, ease: 'power2.out', overwrite: 'auto'
    });
    resetTilt(target);
  };

  window.addEventListener('mtr:pagechange', onPageChange);
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerover', onPointerOver);
  document.addEventListener('pointerout', onPointerOut);
  reduced.addEventListener?.('change', onPreferenceChange);
  animatePage();

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('mtr:pagechange', onPageChange);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('pointerout', onPointerOut);
    reduced.removeEventListener?.('change', onPreferenceChange);
    pageContext?.revert();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  };
}
