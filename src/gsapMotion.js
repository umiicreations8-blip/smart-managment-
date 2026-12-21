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

  // Subtle desktop-only lift for glass cards and controls; touch users keep
  // the existing tap/ripple behavior without hover-driven movement.
  const onPointerOver = (event) => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const target = event.target instanceof Element
      ? event.target.closest('.stat, .panel, .btn, .stepper-pages button')
      : null;
    if (!target || target.contains(event.relatedTarget)) return;
    gsap.to(target, {
      y: -3,
      scale: target.matches('.btn, .stepper-pages button') ? 1.025 : 1.012,
      duration: 0.24,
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
      y: 0,
      scale: 1,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  window.addEventListener('mtr:pagechange', onPageChange);
  document.addEventListener('pointerover', onPointerOver);
  document.addEventListener('pointerout', onPointerOut);
  reduceMotion.addEventListener?.('change', onMotionPreferenceChange);
  animateActivePage();

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('mtr:pagechange', onPageChange);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('pointerout', onPointerOut);
    reduceMotion.removeEventListener?.('change', onMotionPreferenceChange);
    pageContext?.revert();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  };
}
