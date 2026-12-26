import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { GlassLayer } from './liquid-glass/glass-layer';

// Enhance legacy upload action buttons in place. Keeping the original button nodes
// preserves Excel readers, delegated click handlers, inline actions and form semantics.
const BUTTON_SELECTOR = '.react-app-host .uploadactions button.btn:not([data-no-glass]):not([data-glass-host])';

export default function GlassButtonMounts() {
  useEffect(() => {
    const portalHost = document.createElement('div');
    const root = createRoot(portalHost);
    const mounted = new WeakSet();
    let frame = 0;
    let disposed = false;

    const sync = () => {
      if (disposed) return;
      const portals = [];
      document.querySelectorAll(BUTTON_SELECTOR).forEach((button, index) => {
        if (!mounted.has(button)) {
          mounted.add(button);
          button.setAttribute('data-glass-host', '');
          button.style.position = button.style.position || 'relative';
          button.style.isolation = 'isolate';
          button.style.overflow = 'hidden';
        }
        portals.push(createPortal(
          <GlassLayer
            material="clear"
            tint={0.18}
            blur={0}
            live={false}
            swell={true}
            pull={true}
            optics={{
              refraction: 1.35,
              dispersion: 0.12,
              rim: 1.2,
              reflection: 1.15,
              bevel: 1.12,
              saturation: 1.08
            }}
          />,
          button,
          'liquid-glass-upload-button-' + index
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
