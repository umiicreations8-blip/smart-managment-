import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { GlassLayer } from './liquid-glass/glass-layer';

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
    const mounted = new Set();
    let frame = 0;

    const sync = () => {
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
          <GlassLayer material="clear" tint={0.3} blur={0} live={false} swell={false} pull={false} />,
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
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      root.unmount();
      mounted.clear();
    };
  }, []);
  return null;
}
