
const KEY='mtr-control-center-v1';let db;try{db=JSON.parse(localStorage.getItem(KEY))||{items:[],tx:[]}}catch(e){db={items:[],tx:[]}};db.items=db.items||[];db.tx=db.tx||[];db.pdfImports=db.pdfImports||{};
const $=id=>document.getElementById(id),today=new Date().toISOString().slice(0,10);$('today').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
['issueDate','receivedDate'].forEach(id=>$(id).value=today);
const thresholds={KGS:100,NOS:500,MTR:500,SET:100,PAD:100};
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render();if(window.mtrCloud&&window.mtrCloud.ready){window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()}).catch(e=>console.error('Cloud sync failed',e));}}
function getItem(code){return db.items.find(i=>i.code.toLowerCase()===String(code||'').trim().toLowerCase())}
function issued(code){return db.tx.filter(t=>t.type==='Issue'&&t.code===code).reduce((a,t)=>a+t.qty,0)}
function storeQty(i){return Number(i.opening||0)-issued(i.code)}
function floorQty(i){return Number(i.floorOpening||0)+issued(i.code)}
function isLow(i,qty){return qty<thresholds[i.unit]}
function alertItems(){return db.items.flatMap(i=>[{i,area:'Store',qty:storeQty(i)},{i,area:'Floor',qty:floorQty(i)}]).filter(x=>isLow(x.i,x.qty))}
function go(id){const page=$(id);if(!page)return;document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===id));page.classList.add('active');$('pageTitle').textContent=({dashboard:'Dashboard overview',store:'Store Inventory',floor:'Floor Inventory / WIP',items:'Items Management',issue:'Issue Material',received:'Received Records',history:'Transaction History',reports:'Reports & Export',pdfimports:'PDF Upload Center',lowstock:'Low Stock Report',slow:'Slow Moving',itr:'Unit 2 ITR'})[id];$('sidebar')?.classList.remove('open');render();window.dispatchEvent(new CustomEvent('mtr:pagechange',{detail:{id}}));window.scrollTo({top:0,behavior:'smooth'});}
document.querySelectorAll('.nav button').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));$('menuBtn').onclick=()=>$('sidebar').classList.toggle('open');
function sync(prefix){let i=getItem($(prefix+'Code').value);$(prefix+'Name').value=i?i.name:'';if(prefix==='issue')$('issueAvailable').value=i?storeQty(i)+' '+i.unit:'No matching item'}
['issue','received'].forEach(p=>$(p+'Code').addEventListener('input',()=>sync(p)));
async function getVoucher(id){let f=$(id).files[0];if(!f)return null;if(f.size>1500000)throw Error('Voucher must be smaller than 1.5 MB');return {name:f.name,data:await new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)})}}
$('itemForm').onsubmit=e=>{e.preventDefault();let code=$('itemCode').value.trim();if(getItem(code))return alert('This item code already exists.');db.items.push({code,name:$('itemName').value.trim(),unit:$('itemUnit').value,opening:Number($('itemOpening').value)});e.target.reset();$('itemOpening').value=0;save();alert('Material saved successfully.')};
$('issueForm').onsubmit=async e=>{e.preventDefault();let i=getItem($('issueCode').value),qty=Number($('issueQty').value);if(!i)return alert('Item code not found. Add it in Items Management first.');if(qty<=0||qty>storeQty(i))return alert('Insufficient store stock. Available: '+storeQty(i)+' '+i.unit);try{let voucher=await getVoucher('issueVoucher');db.tx.unshift({id:Date.now(),type:'Issue',code:i.code,name:i.name,unit:i.unit,qty,person:$('issuePerson').value.trim(),date:$('issueDate').value,voucher});e.target.reset();$('issueDate').value=today;save();alert('Issue saved. Store stock decreased and Floor WIP increased.')}catch(err){alert(err.message)}};
$('receivedForm').onsubmit=async e=>{e.preventDefault();let i=getItem($('receivedCode').value),qty=Number($('receivedQty').value);if(!i)return alert('Item code not found. Add it in Items Management first.');if(qty<=0)return alert('Enter a valid quantity.');try{let voucher=await getVoucher('receivedVoucher');db.tx.unshift({id:Date.now(),type:'Received',code:i.code,name:i.name,unit:i.unit,qty,person:$('receivedPerson').value.trim(),date:$('receivedDate').value,voucher});e.target.reset();$('receivedDate').value=today;save();alert('Received record saved. Inventory balances were not changed.')}catch(err){alert(err.message)}};
function voucher(v){return v?'<a href="'+v.data+'" download="'+esc(v.name)+'">Open</a>':'—'}
function matches(t,q){return !q||[t.code,t.name,t.person,t.date,t.type].join(' ').toLowerCase().includes(q.toLowerCase())}
function empty(n,msg){return '<tr><td colspan="'+n+'" class="empty">'+msg+'</td></tr>'}
function render(){let codes=db.items.map(i=>'<option value="'+esc(i.code)+'">'+esc(i.name)+'</option>').join('');$('codes').innerHTML=codes;
let q=$('storeSearch')?.value||'';$('storeRows').innerHTML=db.items.filter(i=>(i.code+' '+i.name).toLowerCase().includes(q.toLowerCase())).map(i=>'<tr><td class="code">'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+i.opening+'</td><td>'+issued(i.code)+'</td><td class="'+(isLow(i,storeQty(i))?'low':'stockgood')+'">'+storeQty(i)+'</td><td><span class="pill">'+(isLow(i,storeQty(i))?'LOW STOCK':'HEALTHY')+'</span></td></tr>').join('')||empty(7,'No materials found');
q=$('floorSearch')?.value||'';$('floorRows').innerHTML=db.items.filter(i=>(i.code+' '+i.name).toLowerCase().includes(q.toLowerCase())).map(i=>'<tr><td class="code">'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+issued(i.code)+'</td><td class="'+(isLow(i,floorQty(i))?'low':'stockgood')+'">'+floorQty(i)+'</td><td><span class="pill">'+(isLow(i,floorQty(i))?'LOW STOCK':'HEALTHY')+'</span></td></tr>').join('')||empty(6,'No materials found');
q=$('itemsSearch')?.value||'';$('itemsRows').innerHTML=db.items.filter(i=>(i.code+' '+i.name).toLowerCase().includes(q.toLowerCase())).map(i=>'<tr><td class="code">'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+i.opening+'</td><td>'+storeQty(i)+'</td><td>'+floorQty(i)+'</td></tr>').join('')||empty(6,'No items added yet');
q=$('receivedSearch')?.value||'';let rec=db.tx.filter(t=>t.type==='Received'&&matches(t,q));$('receivedRows').innerHTML=rec.map(t=>'<tr><td>'+esc(t.date)+'</td><td class="code">'+esc(t.code)+'</td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td><td>'+voucher(t.voucher)+'</td></tr>').join('')||empty(6,'No received records yet');
q=$('historySearch')?.value||'';let type=$('historyType')?.value||'';$('historyRows').innerHTML=db.tx.filter(t=>(!type||t.type===type)&&matches(t,q)).map(t=>'<tr><td>'+esc(t.date)+'</td><td><span class="pill '+t.type.toLowerCase()+'">'+t.type+'</span></td><td class="code">'+esc(t.code)+'</td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td><td>'+voucher(t.voucher)+'</td></tr>').join('')||empty(7,'No transactions yet');
const countFor=t=>{const rec=(pdfRecords||[]).find(x=>String(x.type||'').toUpperCase()===t);return rec?Number(rec.rows||0):0;};
$('pdfDetectedCounts').innerHTML=[['Store',countFor('STORE')],['Inventory',countFor('INVENTORY')],['Issue',countFor('ISSUE')],['Slow Moving',countFor('SLOW')]].map(x=>'<div class="stat"><div class="stathead">'+x[0]+' detected rows</div><strong>'+x[1]+'</strong></div>').join('');
$('lowStockRows').innerHTML=alertItems().map(x=>'<tr><td>'+x.area+'</td><td class="code">'+esc(x.i.code)+'</td><td>'+esc(x.i.name)+'</td><td>'+x.i.unit+'</td><td>'+x.qty+'</td><td>'+thresholds[x.i.unit]+'</td></tr>').join('')||empty(6,'No low-stock materials');
$('sItems').textContent=db.items.length;$('sStore').textContent=db.items.reduce((a,i)=>a+storeQty(i),0);$('sFloor').textContent=db.items.reduce((a,i)=>a+floorQty(i),0);let alerts=alertItems();$('sAlerts').textContent=alerts.length;
let total=Math.max(1,Number($('sStore').textContent)+Number($('sFloor').textContent));$('inventoryBars').innerHTML='<div class="barrow"><b>Store</b><div class="bartrack"><div class="barfill" style="width:'+($('sStore').textContent/total*100)+'%"></div></div><span class="barvalue">'+$('sStore').textContent+'</span></div><div class="barrow"><b>Floor / WIP</b><div class="bartrack"><div class="barfill" style="width:'+($('sFloor').textContent/total*100)+'%;background:linear-gradient(90deg,#43bdc9,#67d6bc)"></div></div><span class="barvalue">'+$('sFloor').textContent+'</span></div>';
$('dashAlerts').innerHTML=alerts.slice(0,6).map(x=>'<div class="alert"><span><b>'+x.area+'</b> · '+esc(x.i.name)+' ('+esc(x.i.code)+')</span><strong>'+x.qty+' '+x.i.unit+'</strong></div>').join('')||'<div class="alert good"><span><b>All clear</b> · No low-stock alerts</span><strong>✓</strong></div>';
$('recentTable').innerHTML='<div class="tablewrap"><table><thead><tr><th>Date</th><th>Type</th><th>Material</th><th>Qty</th><th>Person</th></tr></thead><tbody>'+db.tx.slice(0,6).map(t=>'<tr><td>'+esc(t.date)+'</td><td><span class="pill '+t.type.toLowerCase()+'">'+t.type+'</span></td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td></tr>').join('')+(db.tx.length?'':empty(5,'No activity yet'))+'</tbody></table></div>';
}
['storeSearch','floorSearch','itemsSearch','receivedSearch','historySearch','historyType'].forEach(id=>$(id).addEventListener('input',render));
function report(type){let title=type==='inventory'?'MTR Inventory Report':'MTR Transaction Report',rows=type==='inventory'?db.items.map(i=>'<tr><td>'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+i.opening+'</td><td>'+issued(i.code)+'</td><td>'+storeQty(i)+'</td><td>'+floorQty(i)+'</td></tr>').join(''):db.tx.map(t=>'<tr><td>'+esc(t.date)+'</td><td>'+t.type+'</td><td>'+esc(t.code)+'</td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td></tr>').join('');let w=window.open('','_blank');if(!w)return alert('Please allow pop-ups to export PDF.');w.document.write('<html><head><title>'+title+'</title><style>body{font:12px Arial;padding:28px;color:#172238}h1{font-size:20px}p{color:#667}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccd3df;padding:8px;text-align:left}th{background:#edf1f7}</style></head><body><h1>'+title+'</h1><p>Generated: '+new Date().toLocaleString()+'</p><table><thead><tr>'+(type==='inventory'?'<th>Code</th><th>Material</th><th>Unit</th><th>Opening</th><th>Issued</th><th>Store closing</th><th>Floor WIP</th>':'<th>Date</th><th>Type</th><th>Code</th><th>Material</th><th>Qty</th><th>Person</th>')+'</tr></thead><tbody>'+rows+'</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>');w.document.close()}
function reportLowStock(){let rows=alertItems().map(x=>'<tr><td>'+x.area+'</td><td>'+esc(x.i.code)+'</td><td>'+esc(x.i.name)+'</td><td>'+x.i.unit+'</td><td>'+x.qty+'</td><td>'+thresholds[x.i.unit]+'</td></tr>').join('');let w=window.open('','_blank');if(!w)return alert('Please allow pop-ups to export PDF.');w.document.write('<html><head><title>MTR Low Stock Report</title><style>body{font:12px Arial;padding:28px;color:#172238}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccd3df;padding:8px;text-align:left}th{background:#edf1f7}</style></head><body><h1>MTR Low Stock Report</h1><p>Generated: '+new Date().toLocaleString()+'</p><table><thead><tr><th>Area</th><th>Item Code</th><th>Description</th><th>Unit</th><th>Closing Qty</th><th>Minimum</th></tr></thead><tbody>'+rows+'</tbody></table><script>window.onload=()=>window.print()<\\/script></body></html>');w.document.close()}
function csvExport(){let rows=[['Date','Type','Code','Material','Quantity','Unit','Person'],...db.tx.map(t=>[t.date,t.type,t.code,t.name,t.qty,t.unit,t.person])];let csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n');download('mtr-transactions.csv',csv,'text/csv')}
function backup(){download('mtr-backup.json',JSON.stringify(db,null,2),'application/json')}
function download(name,data,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
const pdfStoreKey='mtr-pdf-imports-v1';
let pdfRecords=[];try{pdfRecords=JSON.parse(localStorage.getItem(pdfStoreKey))||[]}catch(e){}
function cloudLabel(msg){const el=$('cloud_status');if(el)el.textContent=msg;}
const progressJobs={};
function fmtEta(sec){sec=Math.max(0,Math.ceil(sec));if(sec<60)return sec+' sec';return Math.floor(sec/60)+' min '+(sec%60)+' sec';}
function setProgress(type,n,etaText){n=Math.max(0,Math.min(100,Math.round(n)));const bar=$('progress_'+type),done=$('progress_text_'+type),left=$('progress_left_'+type),eta=$('progress_eta_'+type);if(bar){bar.style.width=n+'%';if(n>=100)bar.classList.add('done');else bar.classList.remove('done');}if(done)done.textContent=n+'% complete';if(left)left.textContent=(100-n)+'% remaining';if(eta&&etaText)eta.textContent=etaText;}
function startEta(type,estimateSeconds,start=86,end=98){if(progressJobs[type])clearInterval(progressJobs[type]);const started=Date.now(),duration=Math.max(8,estimateSeconds)*1000;progressJobs[type]=setInterval(()=>{const elapsed=Date.now()-started,ratio=Math.min(.97,elapsed/duration),pct=Math.min(end,start+(end-start)*ratio);setProgress(type,pct,'Estimated time: '+fmtEta(Math.max(1,(duration-elapsed)/1000))+' remaining — saving to cloud...');},350);}
function stopEta(type){if(progressJobs[type])clearInterval(progressJobs[type]);delete progressJobs[type];}
async function syncCloudOnStart(){
 if(!window.mtrCloud){cloudLabel('Firebase initialize nahi hua.');return;}
 try{await window.mtrCloud.authReady;if(!window.mtrCloud.ready)throw Error(window.mtrCloud.error||'Firebase sign-in failed');
  const snap=await window.mtrCloud.db.collection('mtrData').doc('main').get();
  if(snap.exists&&snap.data().data){db=snap.data().data;db.items=db.items||[];db.tx=db.tx||[];localStorage.setItem(KEY,JSON.stringify(db));render();}else{await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});}
  const qs=await window.mtrCloud.db.collection('mtrPdfUploads').get();
  pdfRecords=qs.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(b.uploadedAt||'').localeCompare(a.uploadedAt||''));
  localStorage.setItem(pdfStoreKey,JSON.stringify(pdfRecords));showPdfHistory();
  cloudLabel('✓ Firebase cloud connected — online sync active.');
 }catch(e){cloudLabel('Firebase access error: '+e.message+' — Firestore rules check karein.');}
}
function showPdfHistory(){const el=$('pdf_history');if(!el)return;el.innerHTML=pdfRecords.map(p=>'<div class="alert good" style="margin:7px 0"><span><b>'+esc(p.type)+'</b> · '+esc(p.name)+'</span><small>'+p.pages+' pages</small></div>').join('')||'<p class="hint">No PDFs uploaded yet.</p>';}

function pdfLines(items){
 const sorted=items.filter(it=>it.str&&it.str.trim()).map(it=>({x:it.transform[4],y:it.transform[5],s:it.str.trim()})).sort((a,b)=>b.y-a.y||a.x-b.x);
 const rows=[];for(const it of sorted){let row=rows.find(r=>Math.abs(r.y-it.y)<=2.5);if(!row){row={y:it.y,parts:[]};rows.push(row);}row.parts.push(it);}
 return rows.sort((a,b)=>b.y-a.y).map(r=>r.parts.sort((a,b)=>a.x-b.x).map(p=>p.s).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean);
}
function parseInventoryItems(pages){
 const out=[],codeRe=/\b[A-Z]{2,3}\d{3,4}-\d{4,10}-\d{2}-\d{3}\b/g,unitRe=/\b(KGS|NOS|MTR|SET|PAD|GLN)\b/i;
 for(const page of pages){
  const items=(page.items||[]).filter(it=>it.str&&it.str.trim()).map(it=>({x:it.transform[4],y:it.transform[5],s:it.str.trim()}));
  const codes=[];
  // PDF.js sometimes splits the last part of WIP codes onto the next text line
  // (for example "WIP005-0100000084-10-" + "026"). Rebuild code candidates
  // from nearby fragments in the same item-code column before matching.
  const codePattern=/\b[A-Z]{2,3}\d{3,4}-\d{4,10}-\d{2}-\d{3}\b/g;
  for(const it of items){
   const candidates=[it.s];
   const neighbors=items.filter(other=>Math.abs(other.x-it.x)<=4&&Math.abs(other.y-it.y)<=18)
    .sort((a,b)=>b.y-a.y);
   if(neighbors.length>1)candidates.push(neighbors.map(x=>x.s).join('').replace(/\s+/g,''));
   for(const candidate of candidates){
    const m=candidate.match(codePattern);
    if(m){codes.push({x:it.x,y:it.y,code:m[0]});break;}
   }
  }
  const codeMap=new Map();codes.forEach(c=>codeMap.set(c.code+'|'+Math.round(c.x),c));
  codes.splice(0,codes.length,...codeMap.values());
  for(const c of codes){
   const near=items.filter(it=>Math.abs(it.y-c.y)<=2.8);
   const descParts=items.filter(it=>it.x>=305&&it.x<505&&Math.abs(it.y-c.y)<=8.5)
    .filter(it=>{const nearest=codes.reduce((best,x)=>Math.abs(x.y-it.y)<Math.abs(best.y-it.y)?x:best,codes[0]);return nearest===c;})
    .sort((a,b)=>b.y-a.y||a.x-b.x);
   const name=descParts.map(it=>it.s).join(' ').replace(/\s+/g,' ').trim();
   const unitItem=near.find(it=>it.x>=500&&it.x<560&&unitRe.test(it.s));
   if(!unitItem||!name)continue;
   const getNum=(lo,hi)=>{const found=near.filter(it=>it.x>=lo&&it.x<hi).sort((a,b)=>a.x-b.x).map(it=>it.s.match(/-?\d[\d,]*(?:\.\d+)?/)).filter(Boolean);return found.length?Number(found[0][0].replace(/,/g,'')):NaN;};
   const vals=[getNum(560,635),getNum(635,715),getNum(715,780),getNum(780,850)];
   if(vals.some(v=>!Number.isFinite(v)))continue;
   out.push({code:c.code,name,unit:(unitItem.s.match(unitRe)||[])[0].toUpperCase(),opening:vals[0],received:vals[1],issued:vals[2],closing:vals[3]});
  }
 }
 // Same item code can appear under multiple locators in the source PDF.
 // Combine those stock rows instead of silently keeping only the last one.
 const unique=new Map();
 out.forEach(r=>{
  const key=r.code+'|'+r.unit,prev=unique.get(key);
  if(!prev)unique.set(key,{...r});
  else{
   prev.opening+=r.opening;prev.received+=r.received;
   prev.issued+=r.issued;prev.closing+=r.closing;
   if(r.name.length>prev.name.length)prev.name=r.name;
  }
 });
 return [...unique.values()];
}
async function readImport(type){
 const file=$('upload_'+type).files[0],out=$('result_'+type);if(!file)return alert('Pehle '+type+' PDF select karein.');
 out.textContent='1% — PDF file load ho rahi hai...';setProgress(type,1,'Estimated time: calculating from PDF size...');
 try{
  if(!window.mtrCloud||!window.mtrCloud.ready)throw Error('Firebase connect nahi hua. Page refresh karein.');
  if(!window.pdfjsLib)throw Error('PDF reader load nahi hua. Internet check karein.');
  const started=Date.now(),bytes=new Uint8Array(await file.arrayBuffer());setProgress(type,2,'Estimated time: PDF load ho gayi, pages count ho rahe hain...');
  const pdf=await pdfjsLib.getDocument({data:bytes}).promise;let lines=[],pageItems=[];
  const estimate=Math.max(12,Math.ceil(pdf.numPages*1.8+bytes.length/350000));
  for(let n=1;n<=pdf.numPages;n++){const pg=await pdf.getPage(n),tc=await pg.getTextContent();pageItems.push({page:n,items:tc.items});lines.push(...pdfLines(tc.items));const pct=Math.round(3+67*n/pdf.numPages),elapsed=(Date.now()-started)/1000,remaining=Math.max(1,estimate-elapsed);setProgress(type,pct,'Estimated time: '+fmtEta(remaining)+' remaining — reading page '+n+'/'+pdf.numPages);}
  setProgress(type,72,'Estimated time: '+fmtEta(Math.max(2,estimate*.2))+' — parsing material rows...');
  const rows=parseInventoryItems(pageItems);setProgress(type,84,'Estimated time: a few seconds — preparing full preview...');
  if(!rows.length)throw Error('PDF ka text mila, lekin item code/stock columns identify nahi huay. Data import nahi kiya gaya.');
  window.pendingPdfText=window.pendingPdfText||{};window.pendingPdfText[type]={name:file.name,pages:pdf.numPages,rows};
  const preview=rows.map(r=>'<tr><td>'+esc(r.code)+'</td><td class="desc-cell" title="Tap to expand" onclick="this.classList.toggle(\'expanded\')">'+esc(r.name)+'</td><td>'+r.unit+'</td><td>'+r.opening+'</td><td>'+r.issued+'</td><td>'+r.closing+'</td></tr>').join('');
  out.innerHTML='<b>'+rows.length+' records detect huay · '+pdf.numPages+' pages read · '+lines.length+' text lines</b><div class="tablewrap previewtable" style="margin:10px 0"><table><thead><tr><th>Code</th><th>Material</th><th>Unit</th><th>Opening</th><th>Issued</th><th>Closing</th></tr></thead><tbody>'+preview+'</tbody></table></div><p class="hint">Tamam '+rows.length+' detected rows preview mein hain. Description par tap karein to poori description khul jayegi. Import se pehle neeche scroll karke verify karein. Agar purana data hatana hai to pehle upar Delete old data button dabayein. Phir Import dabayein.</p><div class="uploadactions"><button class="btn primary" type="button" id="importpdf_'+type+'">Import data</button></div>';
  setProgress(type,90,'Scan complete. Preview ready — press Import data to continue to 100%.');$('importpdf_'+type).onclick=()=>importPdfRows(type);
 }catch(err){stopEta(type);out.textContent=err.message;setProgress(type,0,'Estimated time unavailable — please retry.');}
}
async function importPdfRows(type){
 const p=window.pendingPdfText&&window.pendingPdfText[type];if(!p)return;const out=$('result_'+type);
 try{
  const estimated=Math.max(10,Math.ceil(p.rows.length/35)+8);startEta(type,estimated,90,98);out.textContent='90% — '+p.rows.length+' rows cloud mein save ho rahi hain...';
  if(type==='store'||type==='inventory'){
   const field=type==='store'?'opening':'floorOpening';
   p.rows.forEach(r=>{let i=getItem(r.code);if(!i){i={code:r.code,name:r.name,unit:r.unit,opening:0,floorOpening:0};db.items.push(i);}i.name=r.name||i.name;i.unit=r.unit||i.unit;i[field]=type==='store'?r.closing+issued(i.code):r.closing-issued(i.code);});
   save();
  }else{
   db.pdfImports=db.pdfImports||{};if(!Array.isArray(db.pdfImports[type]))db.pdfImports[type]=[];
   const map=new Map(db.pdfImports[type].map(r=>[r.code,r]));p.rows.forEach(r=>map.set(r.code,r));db.pdfImports[type]=[...map.values()];
  }
  await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  localStorage.setItem(KEY,JSON.stringify(db));
  setProgress(type,98,'Estimated time: almost done — confirming upload history...');out.textContent='98% — Data saved, upload history confirm ho rahi hai...';
  const meta={type:type.toUpperCase(),name:p.name,pages:p.pages,rows:p.rows.length,uploadedAt:new Date().toISOString(),mode:'import'},id=type+'-'+Date.now();
  await window.mtrCloud.db.collection('mtrPdfUploads').doc(id).set(meta);pdfRecords.unshift(Object.assign({id},meta));localStorage.setItem(pdfStoreKey,JSON.stringify(pdfRecords));
  delete window.pendingPdfText[type];stopEta(type);setProgress(type,100,'✓ Upload complete — all rows saved successfully.');out.textContent='✓ '+p.rows.length+' records Firestore mein save ho gaye.';showPdfHistory();render();
 }catch(e){stopEta(type);out.textContent='Import failed: '+e.message;setProgress(type,0,'Upload failed — check connection and retry.');}
}
async function deleteOldPdf(type){
 const label=type.toUpperCase();
 const warning=(type==='store'||type==='inventory')
  ? 'WARNING: Is action se tamam material master list (Item Codes, Descriptions, Store/Floor balances) aur un se linked Issue/Received history delete ho jayegi. Kya aap waqai sab purana material data delete karna chahte hain?'
  : 'Kya '+label+' ka tamam imported data aur upload history permanently delete karna hai?';
 if(!(await window.mtrConfirm(warning)))return;
 try{
  if(!window.mtrCloud||!window.mtrCloud.ready)throw Error('Firebase cloud connect nahi hai. Page refresh karke dobara try karein.');
  await window.mtrCloud.authReady;
  if(type==='store'||type==='inventory'){
   // Store and Floor share one material master. Clear the complete old material dataset.
   db.items=[];
   db.tx=[];
   db.pdfImports=db.pdfImports||{};
   db.pdfImports.store=[];
   db.pdfImports.inventory=[];
  }else{
   db.pdfImports=db.pdfImports||{};
   db.pdfImports[type]=[];
  }
  // Persist the cleared dataset to Firestore before reporting success.
  await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  const types=(type==='store'||type==='inventory')?['STORE','INVENTORY']: [label];
  for(const t of types){
   const snap=await window.mtrCloud.db.collection('mtrPdfUploads').where('type','==',t).get();
   for(const d of snap.docs)await d.ref.delete();
  }
  pdfRecords=pdfRecords.filter(p=>!types.includes(String(p.type||'').toUpperCase()));
  localStorage.setItem(KEY,JSON.stringify(db));
  localStorage.setItem(pdfStoreKey,JSON.stringify(pdfRecords));
  showPdfHistory();render();
  $('result_'+type).textContent='✓ Purana '+label+' data Firestore aur website dono se delete ho gaya.';
  setProgress(type,0,'Old data deleted successfully.');
  alert('Purana '+label+' data successfully delete ho gaya.');
 }catch(e){
  $('result_'+type).textContent='Delete failed: '+e.message;
  alert('Delete error: '+e.message);
 }
}
['store','inventory','issue','slow'].forEach(type=>{$('read_'+type).addEventListener('click',()=>readImport(type));});
showPdfHistory();
syncCloudOnStart();
render();
