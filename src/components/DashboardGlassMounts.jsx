import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { GlassLayer } from './liquid-glass/glass-layer';

// Apply the original WebGL liquid-glass layer to dashboard surfaces only.
const CARD_SELECTOR = [
  '.dashboard-kpis > .stat',
  '.dashboard-import-stats > .stat',
  '.dashboard-cost-stats > .stat',
  '.dashboard-charts > .panel',
  '.itr-dashboard-card'
].join(',');

export default function DashboardGlassMounts() {
  useEffect(() => {
    const host = document.querySelector('.react-app-host');
    if (!host) return undefined;

    const portalHost = document.createElement('div');
    const root = createRoot(portalHost);
    const mounted = new WeakSet();
    let frame = 0;
    let disposed = false;

    const sync = () => {
      frame = 0;
      if (disposed) return;
      const portals = [];
      host.querySelectorAll(CARD_SELECTOR).forEach((card, index) => {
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
            tint={0.16}
            blur={0}
            live={false}
            swell={false}
            pull={false}
            optics={{
              refraction: 1.32,
              dispersion: 0.12,
              rim: 1.2,
              reflection: 1.08,
              bevel: 1.12,
              saturation: 1.12
            }}
          />,
          card,
          'dashboard-glass-' + index
        ));
      });
      root.render(portals);
    };

    const schedule = () => {
      if (frame || disposed) return;
      frame = requestAnimationFrame(sync);
    };

    sync();
    const observer = new MutationObserver(records => {
      const relevant = records.some(record =>
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node.nodeType === 1 &&
          (node.matches?.(CARD_SELECTOR) || node.querySelector?.(CARD_SELECTOR))
        )
      );
      if (relevant) schedule();
    });
    observer.observe(host, { childList: true, subtree: true });

    return () => {
      disposed = true;
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      root.unmount();
    };
  }, []);

  return null;
}
