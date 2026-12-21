import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { GlassLayer } from './liquid-glass/glass-layer';

// Apply the original WebGL liquid-glass layer to the dashboard's actual surfaces.
// Keep this visual-only: the existing cards and their data/handlers remain in place.
const CARD_SELECTOR = [
  '.dashboard-kpis > .stat',
  '.dashboard-import-stats > .stat',
  '.dashboard-cost-stats > .stat',
  '.dashboard-charts > .panel',
  '.itr-dashboard-card'
].join(',');

export default function DashboardGlassMounts() {
  useEffect(() => {
    const portalHost = document.createElement('div');
    const root = createRoot(portalHost);
    const mounted = new WeakSet();
    let frame = 0;
    let disposed = false;

    const sync = () => {
      if (disposed) return;
      const portals = [];
      document.querySelectorAll(CARD_SELECTOR).forEach((card, index) => {
        if (!mounted.has(card)) {
          mounted.add(card);
          card.setAttribute('data-glass-host', '');
          card.style.position = card.style.position || 'relative';
          card.style.isolation = 'isolate';
          card.style.overflow = 'hidden';
        }
        portals.push(createPortal(
          <GlassLayer
            material="clear"
            tint={0.22}
            blur={0}
            live={false}
            swell={false}
            pull={false}
            optics={{
              refraction: 1.25,
              dispersion: 0.1,
              rim: 1.15,
              reflection: 1.1,
              bevel: 1.08,
              saturation: 1.08
            }}
          />,
          card,
          'dashboard-glass-' + index
        ));
      });
      root.render(portals);
    };

    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };

    sync();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      disposed = true;
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      root.unmount();
    };
  }, []);

  return null;
}
