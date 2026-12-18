
const KEY='mtr-control-center-v1';let db;try{db=JSON.parse(localStorage.getItem(KEY))||{items:[],tx:[]}}catch(e){db={items:[],tx:[]}};db.items=db.items||[];db.tx=db.tx||[];db.pdfImports=db.pdfImports||{};
const $=id=>document.getElementById(id),today=new Date().toISOString().slice(0,10);$('today').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
['issueDate','receivedDate'].forEach(id=>$(id).value=today);
const thresholds={KGS:100,NOS:500,MTR:500,SET:100,PAD:100};
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render();if(window.mtrCloud&&window.mtrCloud.ready){window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()}).catch(e=>console.error('Cloud sync failed',e));}}
function getItem(code){return db.items.find(i=>i.code.toLowerCase()===String(code||'').trim().toLowerCase())}
function issued(code){return db.tx.filter(t=>t.type==='Issue'&&t.code===code).reduce((a,t)=>a+t.qty,0)}
function fmtMoney(n){return Number(n||0).toLocaleString('en-PK',{maximumFractionDigits:2});}
function costSources(i){const code=String(i.code||'').trim().toLowerCase(),same=r=>String(r.code||'').trim().toLowerCase()===code,slow=(db.excelImports?.slow||db.pdfImports?.slow||[]).find(same),itr=(db.itrReport?.rows||[]).find(same),slowRate=Number(slow?.rate||(Number(slow?.closing)>0&&Number(slow?.value)>0?Number(slow.value)/Number(slow.closing):0)),itrRate=Number(itr?.rate||(Number(itr?.qty)>0&&Number(itr?.value)>0?Number(itr.value)/Number(itr.qty):0));return {slowRate,itrRate,slow,itr,conflict:slowRate>0&&itrRate>0&&Math.abs(slowRate-itrRate)>Math.max(.01,Math.max(slowRate,itrRate)*.0001)};}
function itemRate(i){const src=costSources(i);if(i.costSource==='slow'&&src.slowRate>0)return src.slowRate;if(i.costSource==='itr'&&src.itrRate>0)return src.itrRate;if(src.slowRate>0)return src.slowRate;if(src.itrRate>0)return src.itrRate;return Number(i.storeRate||i.floorRate||i.rate||0);}
function costSourceControl(i){const s=costSources(i);if(!s.conflict)return '<span class="hint">'+(s.itrRate>0?'Unit 2 ITR':s.slowRate>0?'Slow Moving':Number(i.storeRate||i.floorRate||i.rate||0)>0?'Existing item rate':'No rate')+'</span>';const selected=i.costSource==='itr'?'itr':'slow';return '<select class="cost-source-select" data-cost-code="'+esc(i.code)+'" aria-label="Choose cost source for '+esc(i.code)+'"><option value="itr" '+(selected==='itr'?'selected':'')+'>Unit 2 ITR · '+fmtMoney(s.itrRate)+'</option><option value="slow" '+(selected==='slow'?'selected':'')+'>Slow Moving · '+fmtMoney(s.slowRate)+'</option></select>';}
function storeQty(i){return Number(i.opening||0)-issued(i.code)}
function floorQty(i){return Number(i.floorOpening||0)+issued(i.code)}
function isLow(i,qty){return qty<thresholds[i.unit]}
function alertItems(){return db.items.flatMap(i=>[{i,area:'Store',qty:storeQty(i)},{i,area:'Floor',qty:floorQty(i)}]).filter(x=>isLow(x.i,x.qty))}
function go(id){const page=$(id);if(!page)return;document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===id));page.classList.add('active');$('pageTitle').textContent=({dashboard:'Dashboard overview',all:'ALL — Overall Inventory',store:'Store Inventory',floor:'Floor Inventory / WIP',items:'Items Management',issue:'Issue Material',received:'Received Records',history:'Transaction History',reports:'Reports & Export',pdfimports:'PDF Upload Center',lowstock:'Low Stock Report',slow:'Slow Moving',itr:'Unit 2 ITR'})[id];$('sidebar')?.classList.remove('open');render();window.dispatchEvent(new CustomEvent('mtr:pagechange',{detail:{id}}));const resetPageScroll=()=>{window.scrollTo({top:0,left:0,behavior:'instant'});document.documentElement.scrollTop=0;document.body.scrollTop=0;};resetPageScroll();requestAnimationFrame(()=>requestAnimationFrame(resetPageScroll));}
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
let q=$('storeSearch')?.value||'';$('storeRows').innerHTML=db.items.filter(i=>(i.code+' '+i.name).toLowerCase().includes(q.toLowerCase())).map(i=>'<tr><td class="code">'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+i.opening+'</td><td>'+issued(i.code)+'</td><td class="'+(isLow(i,storeQty(i))?'low':'stockgood')+'">'+storeQty(i)+'</td><td>'+fmtMoney(itemRate(i))+'</td><td>'+costSourceControl(i)+'</td><td><span class="pill">'+(isLow(i,storeQty(i))?'LOW STOCK':'HEALTHY')+'</span></td></tr>').join('')||empty(9,'No materials found');
q=$('floorSearch')?.value||'';$('floorRows').innerHTML=db.items.filter(i=>(i.code+' '+i.name).toLowerCase().includes(q.toLowerCase())).map(i=>'<tr><td class="code">'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+issued(i.code)+'</td><td class="'+(isLow(i,floorQty(i))?'low':'stockgood')+'">'+floorQty(i)+'</td><td>'+fmtMoney(itemRate(i))+'</td><td>'+costSourceControl(i)+'</td><td><span class="pill">'+(isLow(i,floorQty(i))?'LOW STOCK':'HEALTHY')+'</span></td></tr>').join('')||empty(8,'No materials found');
q=$('itemsSearch')?.value||'';$('itemsRows').innerHTML=db.items.filter(i=>(i.code+' '+i.name).toLowerCase().includes(q.toLowerCase())).map(i=>'<tr><td class="code">'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td>'+i.unit+'</td><td>'+i.opening+'</td><td>'+storeQty(i)+'</td><td>'+floorQty(i)+'</td><td>'+fmtMoney(itemRate(i))+'</td><td>'+costSourceControl(i)+'</td></tr>').join('')||empty(8,'No items added yet');
q=$('receivedSearch')?.value||'';let rec=db.tx.filter(t=>t.type==='Received'&&matches(t,q));$('receivedRows').innerHTML=rec.map(t=>'<tr><td>'+esc(t.date)+'</td><td class="code">'+esc(t.code)+'</td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td><td>'+voucher(t.voucher)+'</td></tr>').join('')||empty(6,'No received records yet');
q=$('historySearch')?.value||'';let type=$('historyType')?.value||'';$('historyRows').innerHTML=db.tx.filter(t=>(!type||t.type===type)&&matches(t,q)).map(t=>'<tr><td>'+esc(t.date)+'</td><td><span class="pill '+t.type.toLowerCase()+'">'+t.type+'</span></td><td class="code">'+esc(t.code)+'</td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td><td>'+voucher(t.voucher)+'</td></tr>').join('')||empty(7,'No transactions yet');
const countFor=t=>{const key=String(t||'').toLowerCase(),dataRows=db.excelImports?.[key]||db.pdfImports?.[key];if(Array.isArray(dataRows)&&dataRows.length)return dataRows.length;const aliases={ALL:['ALL'],STORE:['STORE'],INVENTORY:['INVENTORY'],ISSUE:['ISSUE'],SLOW:['SLOW','SLOW MOVING','SLOW_MOVING']};const rec=(pdfRecords||[]).find(x=>(aliases[String(t).toUpperCase()]||[String(t).toUpperCase()]).includes(String(x.type||'').trim().toUpperCase()));return rec?Number(rec.rows||0):Array.isArray(dataRows)?dataRows.length:0;};
const detected=[['ALL',countFor('ALL')],['Store',countFor('STORE')],['Inventory',countFor('INVENTORY')],['Issue',countFor('ISSUE')],['Slow Moving',countFor('SLOW')]];
const detectedEl=$('pdfDetectedCounts');if(detectedEl)detectedEl.innerHTML=detected.map(x=>'<div class="stat"><div class="stathead">'+x[0]+' detected rows</div><strong>'+Number(x[1]).toLocaleString()+'</strong></div>').join('');
$('lowStockRows').innerHTML=alertItems().map(x=>'<tr><td>'+x.area+'</td><td class="code">'+esc(x.i.code)+'</td><td>'+esc(x.i.name)+'</td><td>'+x.i.unit+'</td><td>'+x.qty+'</td><td>'+thresholds[x.i.unit]+'</td></tr>').join('')||empty(6,'No low-stock materials');
const storeTotal=db.items.reduce((a,i)=>a+storeQty(i),0),floorTotal=db.items.reduce((a,i)=>a+floorQty(i),0),storeValue=db.items.reduce((a,i)=>a+storeQty(i)*itemRate(i),0),floorValue=db.items.reduce((a,i)=>a+floorQty(i)*itemRate(i),0),alerts=alertItems();
const storeAlerts=alerts.filter(x=>x.area==='Store').length,floorAlerts=alerts.filter(x=>x.area==='Floor').length,healthy=Math.max(0,db.items.length*2-alerts.length);
[['dashboardStoreValue','PKR '+fmtMoney(storeValue)],['dashboardFloorValue','PKR '+fmtMoney(floorValue)],['dashboardTotalValue','PKR '+fmtMoney(storeValue+floorValue)]].forEach(([id,value])=>{const el=$(id);if(el)el.textContent=value;});
[['sItems',db.items.length],['sStore',fmtMoney(storeTotal)],['sFloor',fmtMoney(floorTotal)],['sAlerts',alerts.length]].forEach(([id,value])=>{const el=$(id);if(el)el.textContent=value;});
const barChart=(id,items,totalLabel,format)=>{const el=$(id);if(!el)return;const vals=items.map(x=>Math.max(0,Number(x.value)||0)),max=Math.max(1,...vals);const colors=['#5578ee','#22b8a5','#f0ad4e','#e47791','#9276df'];el.innerHTML='<div class="modern-bars-wrap"><div class="modern-bars-total"><strong>'+format(vals.reduce((a,b)=>a+b,0))+'</strong><span>'+esc(totalLabel)+'</span></div><div class="modern-bars">'+items.map((x,i)=>'<div class="modern-bar-row"><div class="modern-bar-meta"><span>'+esc(x.label)+'</span><b>'+format(x.value)+'</b></div><div class="modern-bar-track"><i style="width:'+Math.max(x.value>0?2:0,Number(x.value||0)/max*100)+'%;background:linear-gradient(90deg,'+colors[i%colors.length]+','+colors[i%colors.length]+'99)"></i></div></div>').join('')+'</div></div>';};
barChart('valueChart',[{label:'Store Value',value:storeValue},{label:'Floor / WIP Value',value:floorValue}],'Total Inventory Value',v=>'PKR '+fmtMoney(v));
barChart('quantityChart',[{label:'Store Quantity',value:storeTotal},{label:'Floor / WIP Quantity',value:floorTotal}],'Total Inventory Qty',v=>fmtMoney(v));
barChart('detectedChart',detected.map(x=>({label:x[0],value:x[1]})),'Detected Rows',v=>Number(v).toLocaleString());
barChart('healthChart',[{label:'Store Alerts',value:storeAlerts},{label:'Floor Alerts',value:floorAlerts},{label:'Healthy Records',value:healthy}],'Stock Health',v=>Number(v).toLocaleString());
const trendEl=$('trendChart');
if(trendEl){
 const days=Array.from({length:7},(_,n)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(6-n));return d;});
 const labels=days.map(d=>d.toLocaleDateString('en',{day:'2-digit',month:'short'}));
 const totals=days.map(d=>({issue:0,received:0}));
 db.tx.forEach(t=>{const d=new Date(String(t.date||'')+'T00:00:00');if(Number.isNaN(d.getTime()))return;const ix=days.findIndex(x=>x.toDateString()===d.toDateString());if(ix>=0&&totals[ix][t.type.toLowerCase()]!==undefined)totals[ix][t.type.toLowerCase()]+=Number(t.qty)||0;});
 const max=Math.max(1,...totals.flatMap(x=>[x.issue,x.received]));
 const pts=key=>totals.map((x,i)=>({x:42+i*116,y:146-(x[key]/max)*112}));
 const path=arr=>arr.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' ');
 const dots=(arr,color)=>arr.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="3.5" fill="'+color+'" stroke="#090909" stroke-width="2"/>').join('');
 const issuePts=pts('issue'),receivedPts=pts('received');
 trendEl.innerHTML='<div class="trend-summary"><div><span class="trend-dot issue-dot"></span>Issued <b>'+fmtMoney(totals.reduce((s,x)=>s+x.issue,0))+'</b></div><div><span class="trend-dot received-dot"></span>Received <b>'+fmtMoney(totals.reduce((s,x)=>s+x.received,0))+'</b></div></div><svg class="trend-svg" viewBox="0 0 740 190" role="img" aria-label="Daily issued and received quantities for the last seven days" preserveAspectRatio="none"><defs><linearGradient id="trendIssueFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#af50ff" stop-opacity=".25"/><stop offset="1" stop-color="#af50ff" stop-opacity="0"/></linearGradient></defs>'+[34,90,146].map(y=>'<line x1="36" y1="'+y+'" x2="720" y2="'+y+'" class="trend-gridline"/>').join('')+'<path d="'+path(issuePts)+' L '+issuePts[6].x+' 146 L '+issuePts[0].x+' 146 Z" fill="url(#trendIssueFill)"/><path d="'+path(issuePts)+'" class="trend-line issue-line"/><path d="'+path(receivedPts)+'" class="trend-line received-line"/>'+dots(issuePts,'#af50ff')+dots(receivedPts,'#e1bdff')+labels.map((l,i)=>'<text x="'+(42+i*116)+'" y="174" text-anchor="middle" class="trend-axis">'+l+'</text>').join('')+'</svg>'+(db.tx.length?'':'<p class="trend-empty">No transactions recorded in the last 7 days yet.</p>');
}

const dashAlerts=$('dashAlerts');if(dashAlerts)dashAlerts.innerHTML=alerts.slice(0,6).map(x=>'<div class="alert"><span><b>'+x.area+'</b> · '+esc(x.i.name)+' ('+esc(x.i.code)+')</span><strong>'+x.qty+' '+x.i.unit+'</strong></div>').join('')||'<div class="alert good"><span><b>All clear</b> · No low-stock alerts</span><strong>✓</strong></div>';
const recentTable=$('recentTable');if(recentTable)recentTable.innerHTML='<div class="tablewrap"><table><thead><tr><th>Date</th><th>Type</th><th>Material</th><th>Qty</th><th>Person</th></tr></thead><tbody>'+db.tx.slice(0,6).map(t=>'<tr><td>'+esc(t.date)+'</td><td><span class="pill '+t.type.toLowerCase()+'">'+t.type+'</span></td><td>'+esc(t.name)+'</td><td>'+t.qty+' '+t.unit+'</td><td>'+esc(t.person)+'</td></tr>').join('')+(db.tx.length?'':empty(5,'No activity yet'))+'</tbody></table></div>';
 renderAll();
}
['storeSearch','floorSearch','itemsSearch','receivedSearch','historySearch','historyType'].forEach(id=>$(id).addEventListener('input',render));
document.addEventListener('change',e=>{const select=e.target.closest?.('.cost-source-select');if(!select)return;const item=getItem(select.dataset.costCode);if(!item)return;item.costSource=select.value;save();window.mtrNotify?.('Cost source updated for '+item.code+'.','success');});
function renderAll(){const rows=db.excelImports?.all||[],q=$('allSearch')?.value||'',filtered=rows.filter(r=>(r.code+' '+r.name+' '+r.subinventory+' '+r.locator).toLowerCase().includes(q.toLowerCase()));const body=$('allRows');if(body)body.innerHTML=filtered.map(r=>'<tr><td>'+esc(r.subinventory||'')+'</td><td>'+esc(r.locator||r.location||'')+'</td><td class="code">'+esc(r.code)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.unit)+'</td><td>'+Number(r.qty??r.closing??0)+'</td><td>'+Number(r.rate||0)+'</td><td>'+Number(r.value||0)+'</td></tr>').join('')||empty(8,rows.length?'No matching ALL records':'Upload your separate ALL Excel report to view data.');const count=$('allCount'),qty=$('allQty'),value=$('allValue');if(count)count.textContent=rows.length.toLocaleString();if(qty)qty.textContent=rows.reduce((s,r)=>s+Number(r.qty??r.closing??0),0).toLocaleString();if(value)value.textContent=rows.reduce((s,r)=>s+Number(r.value||0),0).toLocaleString();}
function exportAllExcel(){const rows=db.excelImports?.all||[];if(!rows.length)return alert('No ALL data to export.');const header=['Subinventory','Locator','Item Code','Description','Unit','Quantity','Rate','Value'];const csv=[header,...rows.map(r=>[r.subinventory,r.locator||r.location,r.code,r.name,r.unit,r.qty??r.closing,r.rate,r.value])].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\\n');download('ALL-inventory.csv',csv,'text/csv');}
$('allSearch')?.addEventListener('input',renderAll);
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
  const qs=await window.mtrCloud.db.collection('mtrExcelUploads').get();
  pdfRecords=qs.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(b.uploadedAt||'').localeCompare(a.uploadedAt||''));
  localStorage.setItem(pdfStoreKey,JSON.stringify(pdfRecords));showPdfHistory();render();
  cloudLabel('✓ Firebase cloud connected — online sync active.');
 }catch(e){cloudLabel('Firebase access error: '+e.message+' — Firestore rules check karein.');}
}
function showPdfHistory(){const el=$('pdf_history');if(!el)return;el.innerHTML=pdfRecords.map(p=>'<div class="alert good" style="margin:7px 0"><span><b>'+esc(p.type)+'</b> · '+esc(p.name)+'</span><small>'+Number(p.rows||0)+' rows · '+new Date(p.uploadedAt).toLocaleString()+'</small></div>').join('')||'<p class="hint">No Excel reports uploaded yet.</p>';}
function normHead(v){return String(v??'').toLowerCase().replace(/[^a-z0-9]/g,'');}
async function loadExcelWorkbook(file){
 const buffer=await file.arrayBuffer(),sample=new TextDecoder().decode(buffer.slice(0,512)).replace(/^\uFEFF/,'').trimStart();
 if(/^<(?:!doctype\s+html|html)/i.test(sample)){
  const html=new TextDecoder().decode(buffer),doc=new DOMParser().parseFromString(html,'text/html'),tables=[...doc.querySelectorAll('table')];let headerTable=-1,headerIndex=-1,header=[];
  for(let ti=0;ti<tables.length&&headerTable<0;ti++){const trs=[...tables[ti].querySelectorAll('tr')];for(let ri=0;ri<trs.length;ri++){const cells=[...trs[ri].querySelectorAll('th,td')].map(x=>x.textContent.trim()),h=cells.map(normHead);if(h.some(x=>['itemcode','materialcode'].includes(x))&&h.some(x=>['itemdescription','description','descr'].includes(x))){headerTable=ti;headerIndex=ri;header=cells;break;}}}
  if(headerTable<0)throw Error('Oracle report mein Item Code aur Item Description ke headers nahi mile.');
  const matrix=[header];
  for(let ti=headerTable;ti<tables.length;ti++){const trs=[...tables[ti].querySelectorAll('tr')];for(let ri=ti===headerTable?headerIndex+1:0;ri<trs.length;ri++){const cells=[...trs[ri].querySelectorAll('th,td')].map(x=>x.textContent.trim());if(cells.length&&cells.some(Boolean))matrix.push(cells);}}
  const name='Oracle Subinventory Report';return {SheetNames:[name],Sheets:{[name]:XLSX.utils.aoa_to_sheet(matrix)}};
 }
 return XLSX.read(buffer,{type:'array',cellDates:true});
}
async function parseSlowMovingOracleHtml(file){
 const source=await file.text();
 if(!/<html[\s>]/i.test(source)||!/Generated by Oracle BI Publisher/i.test(source))return null;
 const doc=new DOMParser().parseFromString(source,'text/html');
 const tables=[...doc.querySelectorAll('table')];
 const dataTable=tables.find(table=>[...table.querySelectorAll('tr')].some(tr=>{
  const cells=[...tr.querySelectorAll('th,td')].map(c=>String(c.textContent||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim());
  return cells.length>=13&&/^\d+$/.test(cells[0])&&/^[A-Z0-9]+(?:-[A-Z0-9]+)+$/i.test(cells[1]||'');
 }));
 if(!dataTable)throw Error('Oracle Slow Moving report ki item detail table nahi mili.');
 const rows=[];
 for(const tr of dataTable.querySelectorAll('tr')){
  const cells=[...tr.querySelectorAll('th,td')].map(c=>String(c.textContent||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim());
  if(cells.length<13||!/^\d+$/.test(cells[0])||!cells[1])continue;
  const number=v=>{const n=Number(String(v||'').replace(/,/g,'').trim());return Number.isFinite(n)?n:0;};
  rows.push({code:cells[1],legacyCode:cells[2],name:cells[3],unit:cells[4]||'—',stock:number(cells[5]),rate:number(cells[6]),value:number(cells[7]),days:number(cells[8]),daysRec:number(cells[9]),lastReceived:cells[10],lastIssued:cells[11],location:cells[12]});
 }
 if(!rows.length)throw Error('Oracle report mein koi valid item rows nahi milin.');
 return rows;
}
function parseExcelRows(wb,type){
 const sheetName=wb.SheetNames.find(n=>/unit.?2.?itr/i.test(n))||wb.SheetNames[0],sheet=wb.Sheets[sheetName],matrix=XLSX.utils.sheet_to_json(sheet,{header:1,defval:''});
 const aliases={code:['item','itemcode','materialcode','code','partno','material'],name:['descr','description','materialdescription','itemdescription','materialname','name'],unit:['unit','uom','baseunit'],subinventory:['subinventory','subinv'],locator:['locator','locatorname','location','store','warehouse','bin'],opening:['opening','openingqty','openingstock','opnqty','opn'],received:['received','receivedqty','receiptqty','recqty'],issued:['issued','issuedqty','issueqty','issqty'],closing:['closing','closingqty','closingstock','balance','qty','quantity','stockqty'],qty:['qty','quantity','stockqty','closingqty'],rate:['rate','unitrate','costrate','price','unitprice','avgcost'],value:['val','value','totalvalue','amount','totalcost','stockvalue','inventoryvalue','extendedvalue','totalamount','closingvalue','valuepkr','valueinrs','valueinr'],age:['age','agedays','days'],location:['locatorname','location','store','warehouse','bin']};
 let hi=-1,cols={};for(let i=0;i<Math.min(matrix.length,30);i++){const h=matrix[i].map(normHead),ci=h.findIndex(x=>aliases.code.includes(x)),di=h.findIndex(x=>aliases.name.includes(x));if(ci>=0&&(di>=0||h.some(x=>['qty','quantity','closingqty','val','value'].includes(x)))){hi=i;Object.keys(aliases).forEach(k=>cols[k]=h.findIndex(x=>aliases[k].includes(x)));break;}}
 if(hi<0)throw Error('Item Code aur Description/Quantity headers nahi mile. Sheet: '+sheetName);
 const get=(r,k)=>cols[k]>=0?r[cols[k]]:'',num=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0;},rows=[];
 for(const r of matrix.slice(hi+1)){const code=String(get(r,'code')??'').trim();if(!code)continue;const name=String(get(r,'name')??'').trim(),unit=String(get(r,'unit')||'NOS').trim(),subinventory=String(get(r,'subinventory')||'').trim(),locator=String(get(r,'locator')||get(r,'location')||'').trim(),opening=num(get(r,'opening')),received=num(get(r,'received')),issued=num(get(r,'issued')),qty=num(get(r,'qty')),closing=cols.closing>=0?num(get(r,'closing')):qty,rawValue=num(get(r,'value')),rawRate=num(get(r,'rate')),costRate=rawRate||(closing>0&&rawValue>0?rawValue/closing:0);
  if(type==='store'||type==='inventory')rows.push({code,name,unit,subinventory,locator,opening:cols.opening>=0?opening:closing,received,issued,closing,rate:costRate,value:rawValue});
  else if(type==='slow')rows.push({code,name,unit,subinventory,locator,opening,issued,closing,rate:costRate,value:rawValue});
  else rows.push({code,name,unit,subinventory,locator,qty:qty||closing,rate:num(get(r,'rate')),value:num(get(r,'value')),date:'',person:'Excel Import'});
 }
 const map=new Map();rows.forEach(r=>{if(!map.has(r.code))map.set(r.code,r);else if(type==='store'||type==='inventory'){const p=map.get(r.code);['opening','received','issued','closing','value'].forEach(k=>p[k]+=Number(r[k]||0));}});return [...map.values()];
}
async function readExcelImport(type){
 const file=$('upload_'+type)?.files?.[0],out=$('result_'+type);if(!file)return alert('Pehle '+type+' Excel select karein.');
 try{if(!window.XLSX)throw Error('Excel library load nahi hui. Internet connection check karke page refresh karein.');out.textContent='Reading Excel workbook locally...';let rows,sourceSheet='';if(type==='slow'){const oracleRows=await parseSlowMovingOracleHtml(file);if(oracleRows){rows=oracleRows;sourceSheet='Oracle BI Publisher HTML table';}}if(!rows){const wb=await loadExcelWorkbook(file);rows=parseExcelRows(wb,type);sourceSheet=wb.SheetNames[0];}if(!rows.length)throw Error('Excel sheet se valid item rows nahi milin.');
 window.pendingExcel=window.pendingExcel||{};window.pendingExcel=window.pendingExcel||{};window.pendingExcel[type]={name:file.name,sheet:sourceSheet,rows};
 if(type==='slow'){
  const money=n=>Number(n||0).toLocaleString('en-PK',{maximumFractionDigits:2});
  const preview=rows.slice(0,100).map(r=>'<tr><td>'+esc(r.code)+'</td><td>'+esc(r.legacyCode||'—')+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.unit)+'</td><td>'+money(r.stock)+'</td><td>'+money(r.rate)+'</td><td>'+money(r.value)+'</td><td>'+money(r.days)+'</td><td>'+money(r.daysRec)+'</td><td>'+esc(r.lastReceived||'—')+'</td><td>'+esc(r.lastIssued||'—')+'</td><td>'+esc(r.location||'—')+'</td></tr>').join('');
  out.innerHTML='<b>'+rows.length+' item rows detected · preview first '+Math.min(100,rows.length)+' · '+esc(sourceSheet)+'</b><div class="tablewrap previewtable" style="margin:10px 0"><table><thead><tr><th>Item Code</th><th>Legacy Code</th><th>Item Description</th><th>UOM</th><th>Stock</th><th>Rate</th><th>Value</th><th>Days</th><th>Days (Rec.)</th><th>Last Received</th><th>Last Issued</th><th>Location</th></tr></thead><tbody>'+preview+'</tbody></table></div><p class="hint">Opening, Issued aur Closing is report mein nahi hain. Rate column Store aur Floor rate lookup ke liye use hoga.</p><button class="btn primary" type="button" id="importexcel_'+type+'">Confirm & Import Excel</button>';
 }else{
  const preview=rows.slice(0,100).map(r=>'<tr><td>'+esc(r.subinventory||'')+'</td><td>'+esc(r.locator||'')+'</td><td>'+esc(r.code)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.unit)+'</td><td>'+Number(r.opening??r.qty??0)+'</td><td>'+Number(r.received||0)+'</td><td>'+Number(r.issued||0)+'</td><td>'+Number(r.closing??0)+'</td><td>'+Number(r.rate||0).toLocaleString('en-PK',{maximumFractionDigits:2})+'</td></tr>').join('');
  out.innerHTML='<b>'+rows.length+' rows detected · preview first '+Math.min(100,rows.length)+' · sheet: '+esc(sourceSheet)+'</b><div class="tablewrap previewtable" style="margin:10px 0"><table><thead><tr><th>Subinventory</th><th>Locator</th><th>Code</th><th>Description</th><th>Unit</th><th>Opening</th><th>Received</th><th>Issued</th><th>Closing</th><th>Cost / Unit (PKR)</th></tr></thead><tbody>'+preview+'</tbody></table></div><p class="hint">Verify the preview before importing. Existing records update by item code.</p><button class="btn primary" type="button" id="importexcel_'+type+'">Confirm & Import Excel</button>';
 }
 $('importexcel_'+type).onclick=()=>importExcelRows(type);
 }catch(err){out.textContent='Excel read failed: '+err.message;}
}
async function importExcelRows(type){
 const p=window.pendingExcel?.[type];if(!p)return;const out=$('result_'+type);
 try{if(!window.mtrCloud?.ready)throw Error('Excel preview read ho gaya hai, lekin save karne ke liye Firebase abhi connect nahi. Thori dair baad dobara Confirm & Import karein.');out.textContent='Saving '+p.rows.length+' rows...';if(type==='store'||type==='inventory'){const field=type==='store'?'opening':'floorOpening';p.rows.forEach(r=>{let i=getItem(r.code);if(!i){i={code:r.code,name:r.name,unit:r.unit,opening:0,floorOpening:0};db.items.push(i);}i.name=r.name||i.name;i.unit=r.unit||i.unit;if(r.subinventory)i.subinventory=r.subinventory;if(r.locator)i.locator=r.locator;i[field]=type==='store'?Number(r.closing||0)+issued(i.code):Number(r.closing||0)-issued(i.code);if(Number(r.rate)>0){if(type==='store')i.storeRate=Number(r.rate);else i.floorRate=Number(r.rate);}i.rate=Number(i.storeRate||i.floorRate||r.rate||i.rate||0);i.value=Number(r.value||i.value||0);});save();}
 else{db.excelImports=db.excelImports||{};db.excelImports[type]=p.rows;if(type==='slow'){p.rows.forEach(r=>{const i=getItem(r.code);if(i&&Number(r.rate)>0){i.rate=Number(r.rate);i.slowRate=Number(r.rate);}});}}
 await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
 const meta={type:type.toUpperCase(),name:p.name,rows:p.rows.length,uploadedAt:new Date().toISOString(),mode:'excel'},id='excel-'+type+'-'+Date.now();await window.mtrCloud.db.collection('mtrExcelUploads').doc(id).set(meta);pdfRecords.unshift(Object.assign({id},meta));localStorage.setItem(pdfStoreKey,JSON.stringify(pdfRecords));localStorage.setItem(KEY,JSON.stringify(db));delete window.pendingExcel[type];out.textContent='✓ '+p.rows.length+' Excel rows saved successfully.';showPdfHistory();render();
 }catch(err){out.textContent='Import failed: '+err.message;}
}
async function deleteOldImport(type){
 const label=type.toUpperCase();if(!(await window.mtrConfirm('Delete imported '+label+' records? This cannot be undone.')))return;
 try{if(!window.mtrCloud?.ready)throw Error('Firebase cloud connect nahi hai.');if(type==='store'||type==='inventory'){db.items=[];db.tx=[];db.excelImports=db.excelImports||{};db.excelImports.store=[];db.excelImports.inventory=[];}else{db.excelImports=db.excelImports||{};db.excelImports[type]=[];}
 await window.mtrCloud.db.collection('mtrData').doc('main').set({data:db,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});const snap=await window.mtrCloud.db.collection('mtrExcelUploads').where('type','==',label).get();for(const d of snap.docs)await d.ref.delete();pdfRecords=pdfRecords.filter(p=>String(p.type).toUpperCase()!==label);localStorage.setItem(KEY,JSON.stringify(db));localStorage.setItem(pdfStoreKey,JSON.stringify(pdfRecords));showPdfHistory();render();$('result_'+type).textContent='✓ Old '+label+' Excel data deleted.';
 }catch(err){$('result_'+type).textContent='Delete failed: '+err.message;}
}
window.readExcelImport=readExcelImport;window.importExcelRows=importExcelRows;window.deleteOldImport=deleteOldImport;
['store','inventory','issue','slow','all'].forEach(type=>{const btn=$('read_'+type);if(btn){btn.onclick=(ev)=>{ev.preventDefault();readExcelImport(type);};}});

function setupScrollReveal(){
 const targets=document.querySelectorAll('.page.active .stat,.page.active .panel,.page.active .welcome,.page.active .tablewrap,.page.active .toolbar');
 if(!('IntersectionObserver' in window)){targets.forEach(el=>el.classList.add('scroll-revealed'));return;}
 if(!window.mtrRevealObserver)window.mtrRevealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('scroll-revealed');window.mtrRevealObserver.unobserve(entry.target);}}),{threshold:.08,rootMargin:'0px 0px -24px 0px'});
 targets.forEach(el=>{if(!el.dataset.revealBound){el.dataset.revealBound='1';el.classList.add('scroll-reveal');window.mtrRevealObserver.observe(el);}});
}
window.addEventListener('mtr:pagechange',()=>requestAnimationFrame(setupScrollReveal));
setupScrollReveal();
showPdfHistory();
syncCloudOnStart();
render();
