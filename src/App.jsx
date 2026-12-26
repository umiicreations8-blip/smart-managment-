import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import legacyMarkup from './legacyMarkup.html?raw';
import legacyLogic from './legacy.js?raw';
import slowMovingMarkup from './slowMovingPage.html?raw';
import { installGsapMotion } from './gsapMotion.js';
import DashboardGlassMounts from './components/DashboardGlassMounts.jsx';
import GlassButtonMounts from './components/GlassButtonMounts.jsx';
import { GlassActionButton, GlassButton } from '@/components/liquid-glass';
import { GlassSearch } from '@/components/liquid-glass/glass-search';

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
    ['dashboard', 'Dashboard'], ['all', 'ALL'], ['store', 'Store Inventory'], ['floor', 'Floor / WIP'],
    ['slow', 'Slow Moving'], ['itr', 'Unit 2 ITR'], ['items', 'Items Management'], ['pdfimports', 'Excel Upload'],
    ['lowstock', 'Low Stock'], ['issue', 'Issue Material'], ['received', 'Received Records'],
    ['history', 'History'], ['reports', 'Reports']
  ];
  const [activePage, setActivePage] = useState('dashboard');
  const [pageSearchHosts, setPageSearchHosts] = useState([]);
  const [barExpanded, setBarExpanded] = useState(false);
  const [barHovered, setBarHovered] = useState(false);
  const touchStartX = useRef(null);
  const stepperRef = useRef(null);
  const [waterRipple, setWaterRipple] = useState(null);
  const pageIndex = Math.max(0, pageSequence.findIndex(([id]) => id === activePage));

  useEffect(() => {
    // Install the Excel click handler before any legacy setup runs, so a startup
    // error elsewhere in the page cannot leave the upload buttons silently dead.
    const excelClickHandler = event => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest('#read_store,#read_inventory,#read_issue,#read_slow');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const type = button.id.replace('read_', '');
      const status = document.getElementById('result_' + type);
      if (status) status.textContent = 'Button is working — starting Excel reader...';
      if (typeof window.readExcelImport !== 'function') {
        if (status) status.textContent = 'Upload click received, but Excel module did not start. Runtime startup error detected; please send this message.';
        return;
      }
      Promise.resolve().then(() => window.readExcelImport(type)).catch(error => {
        if (status) status.textContent = 'Excel read error: ' + (error?.message || String(error));
      });
    };
    const legacyRuntimeError = event => {
      const message = event?.message || 'Unknown JavaScript startup error';
      ['store','inventory','issue','slow'].forEach(type => {
        const status = document.getElementById('result_' + type);
        if (status && !status.textContent.trim()) status.textContent = 'App startup error: ' + message;
      });
    };
    document.addEventListener('click', excelClickHandler, true);
    window.addEventListener('error', legacyRuntimeError);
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
      .replace('<section class="page" id="store">', '<section class="page" id="all"><div class="welcome"><div><h2>ALL — Overall Inventory</h2><p>Upload your separate ALL Excel report here. This data stays independent from Store, Floor/WIP, Issue and Slow Moving imports.</p></div></div><div class="panel"><h3 class="sectiontitle">ALL Excel Upload</h3><div class="field"><label>SELECT ALL EXCEL REPORT (.XLSX / .XLS)</label><input type="file" id="upload_all" accept=".xlsx,.xls,.xlsm"></div><div class="uploadactions"><button class="btn primary" type="button" id="read_all">Read ALL Excel</button><button class="btn dangerbtn" type="button" onclick="deleteOldImport(\'all\')">Delete old ALL data</button></div><div id="result_all" class="hint">No ALL Excel report imported yet.</div></div><div class="stats"><div class="stat"><div class="stathead">ALL Items</div><strong id="allCount">0</strong></div><div class="stat"><div class="stathead">Total Quantity</div><strong id="allQty">0</strong></div><div class="stat"><div class="stathead">Total Value</div><strong id="allValue">0</strong></div></div><div class="toolbar"><div class="search"><input id="allSearch" placeholder="Search ALL item code or description..."></div><button class="btn" type="button" onclick="exportAllExcel()">Export CSV</button></div><div class="tablewrap"><table><thead><tr><th>Subinventory</th><th>Locator</th><th>Item Code</th><th>Description</th><th>Unit</th><th>Quantity</th><th>Rate</th><th>Value</th></tr></thead><tbody id="allRows"><tr><td colspan="8" class="empty">Upload your separate ALL Excel report to view data.</td></tr></tbody></table></div></section><section class="page" id="store">')
      .replace('<section class="page" id="items">', slowMovingMarkup + "<section class=\"page\" id=\"itr\"><div class=\"welcome\"><div><h2>Unit 2 ITR Cost & Inventory</h2><p>Only Unit 2 ITR report data. Switch Gear records are excluded.</p></div><div class=\"uploadactions\"><button class=\"btn\" type=\"button\" id=\"itrExport\">Export CSV</button><button class=\"btn dangerbtn\" type=\"button\" id=\"itrClearBtn\">Clear old ITR data</button></div></div><div class=\"panel\"><div class=\"field\"><label>UPLOAD UNIT 2 ITR EXCEL REPORT (.XLSX / .XLS)</label><input type=\"file\" id=\"itrExcelFile\" accept=\".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel\"><p class=\"hint\">The importer reads only “WIP Stock Detail Unit2 ITR” and “WIP Summary ValueWise Unit2 ITR”.</p></div><div class=\"uploadactions\"><button class=\"btn primary\" type=\"button\" id=\"itrImportBtn\">Read & Import ITR Excel</button></div><div id=\"itrImportStatus\" class=\"hint\">No Unit 2 ITR Excel report imported yet.</div></div><div class=\"stats itr-kpis\"><div class=\"stat\"><div class=\"stathead\">Total ITR Items</div><strong id=\"itrItemCount\">0</strong></div><div class=\"stat\"><div class=\"stathead\">Total Quantity</div><strong id=\"itrTotalQty\">0</strong></div><div class=\"stat\"><div class=\"stathead\">Total ITR Cost (PKR)</div><strong id=\"itrTotalValue\">0</strong></div><div class=\"stat\"><div class=\"stathead\">Source Rows</div><strong id=\"itrSourceRows\">0</strong></div></div><div class=\"toolbar\"><div class=\"search\"><input id=\"itrSearch\" placeholder=\"Search ITR item code, description or location...\"></div></div><div class=\"tablewrap\"><table><thead><tr><th>Item Code</th><th>Description</th><th>Unit</th><th>Qty</th><th>Rate (PKR)</th><th>Total Cost (PKR)</th><th>Age (Days)</th><th>Location</th></tr></thead><tbody id=\"itrRows\"><tr><td colspan=\"8\" class=\"empty\">Upload the Unit 2 ITR Excel report to view details.</td></tr></tbody></table></div></section>" + '<section class="page" id="items">');
    const appHost = document.querySelector('.react-app-host');
    // Keep the dashboard focused on detected-row cards; remove the quantity KPI boxes.
    const dashboardMarkup = markup
      .replace('<div class="panel" style="margin:14px 0">', '<div class="panel itr-dashboard-card" role="button" tabindex="0" data-page="itr" onclick="go(\'itr\')"><div class="panelhead"><h3>Unit 2 ITR Total Cost</h3><small>Open ITR detail</small></div><strong id="itrDashboardValue" class="itr-dashboard-value">PKR 0</strong><p class="hint">Upload the Unit 2 ITR Excel report to calculate item-wise cost.</p></div><div class="stats dashboard-cost-stats"><div class="stat"><div class="stathead">Store Total Value</div><strong id="dashboardStoreValue">PKR 0</strong></div><div class="stat"><div class="stathead">Floor / WIP Total Value</div><strong id="dashboardFloorValue">PKR 0</strong></div></div><div class="panel" style="margin:14px 0">')
      .replace(/<div class="stats" style="display:none">[\s\S]*?<div class="panel itr-dashboard-card"/, '<div class="panel itr-dashboard-card"')
      .replace('<div class="dashgrid" style="display:none">', '<div class="dashgrid dashboard-panels">');
    if (appHost) appHost.innerHTML = dashboardMarkup;
    const searchProxyInputs = [];
    const searchHosts = Array.from(document.querySelectorAll('.toolbar .search')).map((host, index) => {
      const input = host.querySelector('input');
      if (!input) return null;
      const mount = document.createElement('div');
      mount.className = 'page-glass-search-mount';
      mount.dataset.searchIndex = String(index);
      // Keep the old input only as an invisible compatibility proxy for legacy filters.
      // It must not remain inside the visible search wrapper, where old CSS can style it.
      host.classList.remove('search');
      host.classList.add('has-glass-search', 'toolbar-glass-search');
      input.classList.add('legacy-search-input-hidden');
      input.hidden = true;
      input.setAttribute('aria-hidden', 'true');
      input.setAttribute('data-legacy-search-proxy', '');
      input.tabIndex = -1;
      input.style.display = 'none';
      searchProxyInputs.push(input);
      // The visible wrapper contains exactly one control: the new GlassSearch mount.
      host.replaceChildren(mount);
      document.body.appendChild(input);
      return { mount, input, label: input.getAttribute('aria-label') || input.placeholder || 'Search inventory' };
    }).filter(Boolean);
    setPageSearchHosts(searchHosts);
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
        const rows=Array.isArray(db.excelImports?.slow)?db.excelImports.slow:(db.pdfImports&&Array.isArray(db.pdfImports.slow)?db.pdfImports.slow:[]);
        const query=(document.getElementById('slowSearch')?.value||'').toLowerCase();
        const filtered=rows.filter(r=>[r.code,r.legacyCode,r.name,r.unit,r.location,r.days,r.daysRec].join(' ').toLowerCase().includes(query));
        const money=n=>Number(n||0).toLocaleString('en-PK',{maximumFractionDigits:2});
        const body=document.getElementById('slowRows');
        if(body) body.innerHTML=filtered.map(r=>'<tr><td class="code">'+esc(r.code)+'</td><td>'+esc(r.legacyCode||'—')+'</td><td class="slow-description">'+esc(r.name)+'</td><td>'+esc(r.unit)+'</td><td class="num">'+money(r.stock)+'</td><td class="num slow-rate">'+money(r.rate)+'</td><td class="num">'+money(r.value)+'</td><td class="num">'+money(r.days)+'</td><td class="num">'+money(r.daysRec)+'</td><td>'+esc(r.lastReceived||'—')+'</td><td>'+esc(r.lastIssued||'—')+'</td><td>'+esc(r.location||'—')+'</td></tr>').join('')||empty(12,rows.length?'No matching slow-moving materials':'No Slow Moving report imported yet. Upload the Oracle Slow Moving Inventory Status report.');
        const count=document.getElementById('slowCount'); if(count)count.textContent=rows.length.toLocaleString();
        const shown=document.getElementById('slowShown'); if(shown)shown.textContent=filtered.length.toLocaleString();
        const qty=document.getElementById('slowQty'); if(qty)qty.textContent=money(rows.reduce((sum,r)=>sum+Number(r.stock||0),0));
        const value=document.getElementById('slowValue'); if(value)value.textContent='PKR '+money(rows.reduce((sum,r)=>sum+Number(r.value||0),0));
      }
      document.getElementById('slowSearch')?.addEventListener('input',renderSlowMoving);
      document.getElementById('slowExportBtn')?.addEventListener('click',()=>{
        const rows=db.excelImports?.slow||[];
        if(!rows.length){window.alert('No Slow Moving report data to export.');return;}
        const header=['Item Code','Legacy Code','Item Description','UOM','Stock','Rate (PKR)','Value (PKR)','Days','Days (Rec.)','Last Received','Last Issued','Location'];
        const csv=[header,...rows.map(r=>[r.code,r.legacyCode,r.name,r.unit,r.stock,r.rate,r.value,r.days,r.daysRec,r.lastReceived,r.lastIssued,r.location])].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\\r\\n');
        const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
        const a=document.createElement('a');a.href=url;a.download='PEL-Slow-Moving-Inventory-Status.csv';a.click();URL.revokeObjectURL(url);
      });
      const originalGo=window.go;
      window.go=function(id){try{originalGo(id);}finally{if(id==='itr'){document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));const page=document.getElementById('itr');if(page)page.classList.add('active');const title=document.getElementById('pageTitle');if(title)title.textContent='Unit 2 ITR';renderItrPage();window.dispatchEvent(new CustomEvent('mtr:pagechange',{detail:{id:'itr'}}));window.scrollTo({top:0,behavior:'smooth'});}else if(id==='slow'){const title=document.getElementById('pageTitle');if(title)title.textContent='Slow Moving';renderSlowMoving();}}};
      window.addEventListener('mtr:pagechange',e=>{if(e.detail?.id==='slow')renderSlowMoving();});
    `;
    runtime.textContent += "\n      const itrFmt = n => Number(n||0).toLocaleString('en-PK',{maximumFractionDigits:2});\n      function renderItrPage(){\n        const report=db.itrReport||null, rows=report?.rows||[];\n        const query=(document.getElementById('itrSearch')?.value||'').toLowerCase();\n        const filtered=rows.filter(r=>[r.code,r.name,r.unit,r.location].join(' ').toLowerCase().includes(query));\n        const body=document.getElementById('itrRows');\n        if(body) body.innerHTML=filtered.map(r=>'<tr><td class=\"code\">'+esc(r.code)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.unit)+'</td><td>'+itrFmt(r.qty)+'</td><td>'+itrFmt(r.rate)+'</td><td><b>'+itrFmt(r.value)+'</b></td><td>'+itrFmt(r.age)+'</td><td>'+esc(r.location)+'</td></tr>').join('')||empty(8,rows.length?'No matching ITR items':'Upload the Unit 2 ITR Excel report to view details.');\n        const totals=report?.totals||{};\n        [['itrItemCount',rows.length],['itrTotalQty',itrFmt(totals.qty)],['itrTotalValue',itrFmt(totals.value)],['itrSourceRows',totals.sourceRows||0]].forEach(([id,v])=>{const el=document.getElementById(id);if(el)el.textContent=v;});\n        const dash=document.getElementById('itrDashboardValue');if(dash)dash.textContent='PKR '+itrFmt(totals.value);\n      }\n      document.getElementById('itrSearch')?.addEventListener('input',renderItrPage);\n      document.getElementById('itrClearBtn')?.addEventListener('click',async()=>{\n        const status=document.getElementById('itrImportStatus');\n        if(!db.itrReport?.rows?.length){status.textContent='There is no old Unit 2 ITR data to clear.';return;}\n        if(!(await window.mtrConfirm('Clear all previously imported Unit 2 ITR data? This will also reset the dashboard ITR total.')))return;\n        try{delete db.itrReport;save();if(window.mtrCloud?.ready){await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});}status.textContent='✓ Old Unit 2 ITR data cleared. You can upload a fresh report now.';const input=document.getElementById('itrExcelFile');if(input)input.value='';renderItrPage();window.mtrNotify?.('Old Unit 2 ITR data cleared.','success');}\n        catch(err){status.textContent='Clear failed: '+err.message;window.mtrNotify?.('ITR clear failed: '+err.message,'error');}\n      });\n      document.getElementById('itrImportBtn')?.addEventListener('click',async()=>{\n        const file=document.getElementById('itrExcelFile')?.files?.[0], status=document.getElementById('itrImportStatus');\n        if(!file){status.textContent='Please select the Unit 2 ITR Excel file first.';return;}\n        try{\n          if(!window.XLSX)throw Error('Excel reader load nahi hua. Internet connection check karein.');\n          status.textContent='Excel file read ho rahi hai...';\n          const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});\n          const detail=wb.Sheets['WIP Stock Detail Unit2 ITR'];\n          const summary=wb.Sheets['WIP Summary ValueWise Unit2 ITR'];\n          if(!detail||!summary)throw Error('Required Unit 2 ITR sheets nahi milin. Correct report upload karein.');\n          const raw=XLSX.utils.sheet_to_json(detail,{range:1,defval:''});\n          const grouped=new Map();\n          raw.forEach(r=>{\n            const code=String(r.ITEM||'').trim();if(!code)return;\n            const qty=Number(r.QTY)||0,value=Number(r.VAL)||0,rate=Number(r.RATE)||0,age=Number(r.AGE)||0;\n            const key=code;let x=grouped.get(key);\n            if(!x){x={code,name:String(r.DESCR||r.DESCRIPTION||'').trim(),unit:String(r.UNIT||'').trim(),qty:0,value:0,age:0,locations:new Set()};grouped.set(key,x);}\n            x.qty+=qty;x.value+=value;x.age=Math.max(x.age,age);if(!x.name)x.name=String(r.DESCRIPTION||'').trim();if(r.LOCATOR_NAME)x.locations.add(String(r.LOCATOR_NAME).trim());\n          });\n          const rows=[...grouped.values()].map(x=>({code:x.code,name:x.name,unit:x.unit||'—',qty:x.qty,value:x.value,rate:x.qty?x.value/x.qty:0,age:x.age,location:[...x.locations].join(', ')})).sort((a,b)=>a.code.localeCompare(b.code));\n          const qty=rows.reduce((s,r)=>s+r.qty,0),value=rows.reduce((s,r)=>s+r.value,0);\n          db.itrReport={fileName:file.name,importedAt:new Date().toISOString(),asOf:'2026-11-17',rows,totals:{qty,value,sourceRows:raw.length}};\n          save();\n          if(window.mtrCloud?.ready){await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});}\n          status.textContent='✓ '+raw.length+' Unit 2 ITR rows read; '+rows.length+' unique item codes imported. Switch Gear excluded.';\n          renderItrPage();window.mtrNotify?.('Unit 2 ITR Excel imported successfully.','success');\n        }catch(err){status.textContent='Import failed: '+err.message;window.mtrNotify?.('ITR import failed: '+err.message,'error');}\n      });\n      document.getElementById('itrExport')?.addEventListener('click',()=>{\n        const rows=db.itrReport?.rows||[];if(!rows.length){window.alert('No ITR data to export.');return;}\n        const header=['Item Code','Description','Unit','Quantity','Rate PKR','Total Cost PKR','Age Days','Location'];\n        const csv=[header,...rows.map(r=>[r.code,r.name,r.unit,r.qty,r.rate,r.value,r.age,r.location])].map(row=>row.map(v=>'\"'+String(v??'').replace(/\"/g,'\"\"')+'\"').join(',')).join('\\\\r\\\\n');\n        const a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='Unit-2-ITR-Cost-Detail.csv';a.click();URL.revokeObjectURL(url);\n      });\n      const baseRender=window.render;window.render=function(){baseRender?.();renderItrPage();};\n      renderItrPage();\n      window.addEventListener('mtr:pagechange',e=>{if(e.detail?.id==='itr')renderItrPage();});\n";
    document.body.appendChild(runtime);
    const cleanupGsapMotion = installGsapMotion();
    return () => {
      cleanupGsapMotion();
      searchProxyInputs.forEach(input => input.remove());
      document.removeEventListener('click', excelClickHandler, true);
      window.removeEventListener('error', legacyRuntimeError);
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
    const nav = stepperRef.current;
    if (!nav) return;
    const handleWheel = event => {
      const pages = nav.querySelector('.stepper-pages');
      if (!pages) return;
      event.preventDefault();
      pages.scrollBy({ left: Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY, behavior: 'smooth' });
      setBarExpanded(true);
    };
    nav.addEventListener('wheel', handleWheel, { passive: false });
    return () => nav.removeEventListener('wheel', handleWheel);
  }, []);

  useEffect(() => {
    if (!barExpanded || barHovered) return;
    const collapseTimer = window.setTimeout(() => setBarExpanded(false), 2800);
    return () => window.clearTimeout(collapseTimer);
  }, [barExpanded, barHovered, activePage]);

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
      <div className="react-app-host" /><DashboardGlassMounts /><GlassButtonMounts />
      {pageSearchHosts.map(({ mount, input, label }, index) => createPortal(
        <GlassSearch
          key={index}
          label="Search"
          placeholder={label}
          className="page-glass-search-field w-full"
          material="clear"
          tint={0}
          blur={3.5}
          tempo="quick"
          limit={0}
          layers={[]}
          onQueryChange={(query) => {
            if (input.value === query) return;
            input.value = query;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('keyup', { bubbles: true }));
          }}
        />,
        mount,
        `page-search-${index}`
      ))}
      <motion.nav ref={stepperRef} className={`page-stepper${barExpanded ? ' is-expanded' : ''}`} aria-label="Page navigation" onClick={event => { const pageButton = event.target instanceof Element ? event.target.closest('.stepper-pages button') : null; if (pageButton) { const id = pageButton.dataset.page; if (id) window.go?.(id); setBarExpanded(true); return; } setBarExpanded(true); }} onPointerDown={event => { const rect = event.currentTarget.getBoundingClientRect(); setWaterRipple({ x: event.clientX - rect.left, y: event.clientY - rect.top, id: Date.now() }); }} onPointerEnter={event => { if (event.pointerType === 'mouse') { setBarHovered(true); setBarExpanded(true); } }} onPointerLeave={event => { if (event.pointerType === 'mouse') setBarHovered(false); }} onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { const start = touchStartX.current; const end = event.changedTouches[0]?.clientX; touchStartX.current = null; if (start == null || end == null) return; const delta = end - start; if (Math.abs(delta) < 42) return; const nextIndex = Math.min(pageSequence.length - 1, Math.max(0, pageIndex + (delta < 0 ? 1 : -1))); if (nextIndex !== pageIndex) window.go?.(pageSequence[nextIndex][0]); setBarExpanded(true); }} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0, type: 'spring', stiffness: 760, damping: 42, mass: 0.55 }}>
        <GlassActionButton type="button" className="stepper-center glass-nav-trigger" material="tinted" glassDisabled icon={<span aria-hidden="true" />} size="lg" pendingLabel="Opening pages…" successLabel="Pages ready" resetAfter={850} aria-label={barExpanded ? "Page navigation expanded" : "Expand page navigation"} aria-expanded={barExpanded} onAction={async () => { setBarExpanded(value => !value); await Promise.resolve(); }}>{pageSequence[pageIndex][1]}</GlassActionButton>
        {waterRipple && <motion.span key={waterRipple.id} className="stepper-water-ripple" style={{ left: waterRipple.x, top: waterRipple.y }} initial={{ opacity: .7, scale: .05 }} animate={{ opacity: 0, scale: 8 }} transition={{ duration: .09, ease: "easeOut" }} onAnimationComplete={() => setWaterRipple(current => current?.id === waterRipple.id ? null : current)} />}
        <div className="stepper-pages" aria-label="Choose a page">{pageSequence.map(([id, label], index) => <GlassButton type="button" material="clear" data-page={id} key={id} className={`stepper-page-link${id === activePage ? ' active' : ''}`}>{index + 1}. {label}</GlassButton>)}</div>
      </motion.nav>
      <div className="liquid-toast-stack" aria-live="polite" aria-atomic="false"><AnimatePresence initial={false}>{toasts.map(toast => (
        <motion.div key={toast.id} className={`liquid-toast toast-${toast.type}`} initial={{ opacity: 0, y: -18, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 34, scale: .96 }} transition={{ type: 'spring', stiffness: 820, damping: 42, mass: 0.55 }} role="status">
          <span className="toast-orb" aria-hidden="true">{toast.type === 'success' ? '✓' : toast.type === 'error' ? '!' : toast.type === 'warning' ? '◇' : 'i'}</span><span className="toast-copy">{toast.message}</span><button className="toast-close" onClick={() => setToasts(items => items.filter(item => item.id !== toast.id))} aria-label="Dismiss notification">×</button><span className="toast-timer" />
        </motion.div>))}</AnimatePresence></div>
      <AnimatePresence>{confirmation && <motion.div className="liquid-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.section className="liquid-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" initial={{ opacity: 0, y: 24, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: .97 }} transition={{ type: 'spring', stiffness: 820, damping: 42, mass: 0.55 }}>
          <div className="modal-glow" /><div className="modal-symbol">!</div><p className="modal-kicker">MTR MATERIAL CONTROL</p><h2 id="confirm-title">Confirm action</h2><p className="modal-message">{confirmation.message}</p><div className="modal-actions"><button className="btn soft" onClick={() => finishConfirmation(false)}>Cancel</button><button className="btn modal-danger" onClick={() => finishConfirmation(true)}>Yes, continue</button></div>
        </motion.section>
      </motion.div>}</AnimatePresence>
    </>
  );
}
