import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { GlassLayer } from './liquid-glass/glass-layer';

// Use the same clear-glass material and default hover/pull behaviour as the
// floating navigation's GlassButton, while preserving the legacy button nodes
// and their existing Excel upload / delete event handlers.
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
        // These are the exact defaults used inside the floating bar's GlassButton:
        // clear material, 0.6 tint, live hover swelling and elastic pointer pull.
        portals.push(createPortal(
          <GlassLayer material="clear" />,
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
