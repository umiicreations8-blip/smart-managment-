import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import legacyMarkup from './legacyMarkup.html?raw';
import legacyLogic from './legacy.js?raw';
import slowMovingMarkup from './slowMovingPage.html?raw';

function inferToastType(message) {
  const value = String(message || '').toLowerCase();
  if (/error|failed|not found|insufficient|already exists|valid quantity|allow pop-ups/.test(value)) return 'error';
  if (/delete|permanent|warning|waqai/.test(value)) return 'warning';
  if (/saved|success|complete|uploaded|issue saved|received record saved/.test(value)) return 'success';
  return 'info';
}

export default function App() {
  const [toasts, setToasts] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const pageSequence = [
    ['dashboard', 'Dashboard'], ['store', 'Store Inventory'], ['floor', 'Floor / WIP'],
    ['slow', 'Slow Moving'], ['items', 'Items Management'], ['pdfimports', 'PDF Upload'],
    ['lowstock', 'Low Stock'], ['issue', 'Issue Material'], ['received', 'Received Records'],
    ['history', 'History'], ['reports', 'Reports']
  ];
  const [activePage, setActivePage] = useState('dashboard');
  const [barExpanded, setBarExpanded] = useState(false);
  const touchStartX = useRef(null);
  const [waterRipple, setWaterRipple] = useState(null);
  const pageIndex = Math.max(0, pageSequence.findIndex(([id]) => id === activePage));

  useEffect(() => {
    const originalAlert = window.alert;
    const onPageChange = event => { setActivePage(event.detail?.id || 'dashboard'); setBarExpanded(true); };
    const onPointerMove = event => {
      if (event.pointerType !== 'mouse' || !window.matchMedia('(pointer:fine)').matches) return;
      const root = document.documentElement;
      root.style.setProperty('--cursor-x', event.clientX + 'px');
      root.style.setProperty('--cursor-y', event.clientY + 'px');
      const target = event.target instanceof Element ? event.target.closest('.btn,.nav button,.stat,.panel,.alert,tbody tr') : null;
      if (!target || target.closest('.liquid-toast-stack,.liquid-modal-backdrop,.page-stepper')) return;
      const rect = target.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / Math.max(1, rect.width) - .5;
      const ny = (event.clientY - rect.top) / Math.max(1, rect.height) - .5;
      const power = target.matches('.btn,.nav button') ? 5 : 2.2;
      target.classList.add('magnetic-item');
      target.style.setProperty('--mag-x', (nx * power) + 'px');
      target.style.setProperty('--mag-y', (ny * power) + 'px');
      target.style.setProperty('--spot-x', (event.clientX - rect.left) + 'px');
      target.style.setProperty('--spot-y', (event.clientY - rect.top) + 'px');
      if (window.__mtrMagneticTarget && window.__mtrMagneticTarget !== target) {
        window.__mtrMagneticTarget.style.removeProperty('--mag-x');
        window.__mtrMagneticTarget.style.removeProperty('--mag-y');
      }
      window.__mtrMagneticTarget = target;
    };
    const resetMagnet = event => {
      const target = event.target instanceof Element ? event.target.closest('.magnetic-item') : null;
      if (target && (!event.relatedTarget || !target.contains(event.relatedTarget))) {
        target.style.removeProperty('--mag-x');
        target.style.removeProperty('--mag-y');
        target.classList.remove('magnetic-item');
        if (window.__mtrMagneticTarget === target) window.__mtrMagneticTarget = null;
      }
    };
    window.addEventListener('mtr:pagechange', onPageChange);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', resetMagnet);
    const onToast = event => {
      const message = String(event.detail?.message || '');
      const type = event.detail?.type || inferToastType(message);
      const id = `${Date.now()}-${Math.random()}`;
      setToasts(items => [...items.slice(-2), { id, message, type }]);
      window.setTimeout(() => setToasts(items => items.filter(item => item.id !== id)), 4600);
    };
    window.addEventListener('mtr:toast', onToast);
    window.alert = message => window.dispatchEvent(new CustomEvent('mtr:toast', { detail: { message: String(message) } }));
    window.mtrNotify = (message, type = 'info') => window.dispatchEvent(new CustomEvent('mtr:toast', { detail: { message, type } }));
    window.mtrConfirm = message => new Promise(resolve => setConfirmation({ message: String(message), resolve }));

    const markup = legacyMarkup
      .replace('<button data-page="lowstock"><span>!</span> Low Stock Report</button>', '<button data-page="lowstock"><span>!</span> Low Stock Report</button><button data-page="slow"><span>◷</span> Slow Moving</button>')
      .replace('<section class="page" id="items">', slowMovingMarkup + '<section class="page" id="items">');
    const appHost = document.querySelector('.react-app-host');
    // Keep the dashboard focused on detected-row cards; remove the quantity KPI boxes.
    const dashboardMarkup = markup
      .replace(/<div class="stats" style="display:none">[\\s\\S]*?<div class="panel" style="margin:14px 0">/, '<div class="panel" style="margin:14px 0">')
      .replace('<div class="dashgrid" style="display:none">', '<div class="dashgrid dashboard-panels">');
    if (appHost) appHost.innerHTML = dashboardMarkup;
    const detectedRoutes = { Store: 'store', Inventory: 'items', Issue: 'issue', 'Slow Moving': 'slow' };
    const decorateDetectedRows = () => document.querySelectorAll('#pdfDetectedCounts .stat').forEach(card => {
      const label = card.querySelector('.stathead')?.textContent || '';
      const name = Object.keys(detectedRoutes).find(key => label.startsWith(key + ' detected'));
      if (!name) return;
      card.classList.add('dashboard-shortcut', 'detected-row-shortcut');
      card.dataset.page = detectedRoutes[name];
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'Open ' + name + ' page');
    });
    decorateDetectedRows();
    const detectedRowsObserver = new MutationObserver(decorateDetectedRows);
    const detectedRowsHost = document.getElementById('pdfDetectedCounts');
    if (detectedRowsHost) detectedRowsObserver.observe(detectedRowsHost, { childList: true, subtree: true });
    document.getElementById('inventoryBars')?.closest('.panel')?.classList.add('dashboard-shortcut');
    const inventoryPanel = document.getElementById('inventoryBars')?.closest('.panel');
    if (inventoryPanel) { inventoryPanel.dataset.page = 'store'; inventoryPanel.setAttribute('role','button'); inventoryPanel.setAttribute('tabindex','0'); }
    const alertPanel = document.getElementById('dashAlerts')?.closest('.panel');
    if (alertPanel) { alertPanel.classList.add('dashboard-shortcut'); alertPanel.dataset.page = 'lowstock'; alertPanel.setAttribute('role','button'); alertPanel.setAttribute('tabindex','0'); }
    const activateDashboardCard = event => {
      const card = event.target instanceof Element ? event.target.closest('.dashboard-shortcut[data-page]') : null;
      if (card && !event.target.closest('button,a,input,select,textarea')) window.go?.(card.dataset.page);
    };
    const keyboardDashboardCard = event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof Element && event.target.matches('.dashboard-shortcut[data-page]')) {
        event.preventDefault(); window.go?.(event.target.dataset.page);
      }
    };
    document.addEventListener('click', activateDashboardCard);
    document.addEventListener('keydown', keyboardDashboardCard);
    const globalWaterRipple = event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest('button,.btn,.dashboard-shortcut,.stepper-pages button,.toast-close') : null;
      if (!target || target.closest('.liquid-modal-backdrop') || target.classList.contains('stepper-center')) return;
      const rect = target.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'global-water-ripple';
      ripple.style.left = (event.clientX - rect.left) + 'px';
      ripple.style.top = (event.clientY - rect.top) + 'px';
      target.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    };
    document.addEventListener('pointerdown', globalWaterRipple, true);
    // Remove the legacy sidebar from the DOM entirely (CSS hiding alone was not reliable).
    const legacySidebar = document.getElementById('sidebar');
    if (legacySidebar) legacySidebar.remove();
    const legacyShell = appHost?.querySelector('.shell');
    if (legacyShell) legacyShell.classList.add('sidebar-free');

    const runtime = document.createElement('script');
    runtime.id = 'mtr-legacy-runtime';
    runtime.textContent = legacyLogic + `
      function renderSlowMoving(){
        const rows=(db.pdfImports&&Array.isArray(db.pdfImports.slow))?db.pdfImports.slow:[];
        const query=(document.getElementById('slowSearch')?.value||'').toLowerCase();
        const filtered=rows.filter(r=>[r.code,r.name,r.unit].join(' ').toLowerCase().includes(query));
        const body=document.getElementById('slowRows');
        if(body) body.innerHTML=filtered.map(r=>'<tr><td class="code">'+esc(r.code)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.unit)+'</td><td>'+Number(r.opening||0)+'</td><td>'+Number(r.issued||0)+'</td><td>'+Number(r.closing||0)+'</td></tr>').join('')||empty(6,rows.length?'No matching slow-moving materials':'No Slow Moving PDF imported yet. Upload it from PDF Upload Center.');
        const count=document.getElementById('slowCount'); if(count)count.textContent=rows.length.toLocaleString();
        const shown=document.getElementById('slowShown'); if(shown)shown.textContent=filtered.length.toLocaleString();
        const qty=document.getElementById('slowQty'); if(qty)qty.textContent=rows.reduce((sum,r)=>sum+Number(r.closing||0),0).toLocaleString();
      }
      document.getElementById('slowSearch')?.addEventListener('input',renderSlowMoving);
      const originalGo=window.go;
      window.go=function(id){originalGo(id);if(id==='slow'){document.getElementById('pageTitle').textContent='Slow Moving';renderSlowMoving();}};
      window.addEventListener('mtr:pagechange',e=>{if(e.detail?.id==='slow')renderSlowMoving();});
    `;
    document.body.appendChild(runtime);
    return () => {
      runtime.remove();
      detectedRowsObserver.disconnect();
      window.removeEventListener('mtr:toast', onToast);
      window.removeEventListener('mtr:pagechange', onPageChange);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', resetMagnet);
      document.removeEventListener('click', activateDashboardCard);
      document.removeEventListener('keydown', keyboardDashboardCard);
      document.removeEventListener('pointerdown', globalWaterRipple, true);
      window.alert = originalAlert;
      delete window.mtrNotify;
      delete window.mtrConfirm;
    };
  }, []);

  useEffect(() => {
    if (!barExpanded) return;
    const collapseTimer = window.setTimeout(() => setBarExpanded(false), 2800);
    return () => window.clearTimeout(collapseTimer);
  }, [barExpanded, activePage]);

  const finishConfirmation = accepted => {
    if (!confirmation) return;
    confirmation.resolve(accepted);
    setConfirmation(null);
  };

  return (
    <>
      <div className="ambient-scene" aria-hidden="true">
        <span className="ambient-blob blob-a" /><span className="ambient-blob blob-b" />
        <span className="ambient-blob blob-c" /><span className="ambient-grid" />
      </div>
      <div className="cursor-light" aria-hidden="true" />
      <div className="react-app-host" />
      <motion.nav className={`page-stepper${barExpanded ? ' is-expanded' : ''}`} aria-label="Page navigation" onPointerDown={event => { const rect = event.currentTarget.getBoundingClientRect(); setWaterRipple({ x: event.clientX - rect.left, y: event.clientY - rect.top, id: Date.now() }); }} onPointerEnter={event => { if (event.pointerType === 'mouse') setBarExpanded(true); }} onPointerLeave={event => { if (event.pointerType === 'mouse') setBarExpanded(false); }} onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { const start = touchStartX.current; const end = event.changedTouches[0]?.clientX; touchStartX.current = null; if (start == null || end == null) return; const delta = end - start; if (Math.abs(delta) < 42) return; const nextIndex = Math.min(pageSequence.length - 1, Math.max(0, pageIndex + (delta < 0 ? 1 : -1))); if (nextIndex !== pageIndex) window.go?.(pageSequence[nextIndex][0]); setBarExpanded(true); }} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .4, type: 'spring', stiffness: 220, damping: 24 }}>
        <div className="stepper-center" onClick={() => setBarExpanded(value => !value)} role="button" tabIndex={0} aria-label="Expand page navigation"><span className="stepper-label">WORKSPACE FLOW</span><motion.strong key={activePage} initial={{ opacity: 0, y: 9, filter: 'blur(7px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 330, damping: 24 }}>{pageSequence[pageIndex][1]}</motion.strong></div>
        {waterRipple && <motion.span key={waterRipple.id} className="stepper-water-ripple" style={{ left: waterRipple.x, top: waterRipple.y }} initial={{ opacity: .7, scale: .05 }} animate={{ opacity: 0, scale: 8 }} transition={{ duration: .85, ease: "easeOut" }} onAnimationComplete={() => setWaterRipple(current => current?.id === waterRipple.id ? null : current)} />}
        <div className="stepper-pages" aria-label="Choose a page">{pageSequence.map(([id, label], index) => <button key={id} className={id === activePage ? 'active' : ''} onClick={() => { window.go?.(id); setBarExpanded(true); }}>{index + 1}. {label}</button>)}</div>
      </motion.nav>
      <div className="liquid-toast-stack" aria-live="polite" aria-atomic="false"><AnimatePresence initial={false}>{toasts.map(toast => (
        <motion.div key={toast.id} className={`liquid-toast toast-${toast.type}`} initial={{ opacity: 0, y: -18, scale: .94, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 34, scale: .96, filter: 'blur(8px)' }} transition={{ type: 'spring', stiffness: 360, damping: 28 }} role="status">
          <span className="toast-orb" aria-hidden="true">{toast.type === 'success' ? '✓' : toast.type === 'error' ? '!' : toast.type === 'warning' ? '◇' : 'i'}</span><span className="toast-copy">{toast.message}</span><button className="toast-close" onClick={() => setToasts(items => items.filter(item => item.id !== toast.id))} aria-label="Dismiss notification">×</button><span className="toast-timer" />
        </motion.div>))}</AnimatePresence></div>
      <AnimatePresence>{confirmation && <motion.div className="liquid-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.section className="liquid-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" initial={{ opacity: 0, y: 24, scale: .94, filter: 'blur(12px)' }} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, y: 14, scale: .97, filter: 'blur(8px)' }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
          <div className="modal-glow" /><div className="modal-symbol">!</div><p className="modal-kicker">MTR MATERIAL CONTROL</p><h2 id="confirm-title">Confirm action</h2><p className="modal-message">{confirmation.message}</p><div className="modal-actions"><button className="btn soft" onClick={() => finishConfirmation(false)}>Cancel</button><button className="btn modal-danger" onClick={() => finishConfirmation(true)}>Yes, continue</button></div>
        </motion.section>
      </motion.div>}</AnimatePresence>
    </>
  );
}
