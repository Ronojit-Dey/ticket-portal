import * as XLSX from 'xlsx';
import './style.css';
import { initSave } from './save.js';

/* ---------- 1. CONFIG: change behaviour here, not in the renderers ---------- */
const CONFIG={staleDays:3,range:'ALL',ranges:{TODAY:1,'3D':3,'7D':7,ALL:Infinity},
 // Excel header -> internal field. Add aliases here if the sheet headers drift.
 columns:{date:['date'],description:['description'],ticketNo:['ticket number','ticket no','ticket'],todayStatus:['status of today','today status'],
  lastUpdated:['last updated'],assignee:['last assigned','assignee'],progress:['progress'],status:['ticket status','status']}};

/* ---------- 2. DATA LAYER: swap the source (Excel -> Supabase) without touching the UI ---------- */
const H=36e5,ago=h=>new Date(Date.now()-h*H).toISOString();
const DUMMY=[
[7332,'Update Card Email-Trans HTML','New Update',.5,'Ratan Jaiswal','Help Center link updation on going. Following the mobile alignment fixes.','Open'],
[7345,'Youtube Latest cards section','New Update',17,'Ranajit Dey','Production rollout complete. Swapan Paul has updated and executed the script.','Open'],
[7347,'Mobile UI & Ad Optimization','New Update',19,'Ranajit Dey','Homepage sections reordered. The Latest addition cards block has been moved.','Closed'],
[6183,'Category Redirection','New Update',19,'Ranajit Dey','Eid-ul-Fitr sub-categories synchronized. Swapan Paul has executed the cron job.','Closed'],
[7346,'Navigation UI Update Homepage calendar icon','New Update',19,'Ranajit Dey','Production rollout complete. Partha Sarkar and Swapan Paul replaced the icon.','Closed'],
[7315,'Google rich Desktop card pageSchema Fix','New Update',72,'Partha Sarkar','Live reflection in progress. The updated JSON-LD structure is reflecting.','Closed'],
[7317,'Image optimization LCP, CLS Optimization & SEO Crawlability Update','No new Update',72,'Ratan Jaiswal','New SEO requirement added. The Lighthouse audit flagged uncrawlable links.','Open'],
[7341,'UI Revamp and Modernization of info.123greetings.com','New Update',144,'Ranajit Dey','Dev Server Setup Initiated. Following the delivery of the React/Tailwind front-end.','Open'],
[7338,'Front-End Development & UI Revamp of Connect System','No new Update',480,'Ratan Jaiswal','Initiated the migration of the legacy Connect system to a modernized HTML5 stack.','Open'],
[7295,'Ad unit replacement','No new Update',648,'Sajal Basu','Developers confirmed that active homepage templates are clean of old code.','Open']
].map(r=>({date:ago(r[3]).slice(0,10),ticketNo:r[0],description:r[1],todayStatus:r[2],lastUpdated:ago(r[3]),assignee:r[4],progress:r[5],status:r[6]}));

const DataSource={
  async load(){return{rows:DUMMY,name:'dashboard_testing.xlsx'}}, // later: fetch from Supabase
  async fromFile(f){
    const wb=XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:true});
    const raw=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
    return{rows:raw.map(normalize),name:f.name,fromFile:true};
  }
};
function normalize(r){
  const k={};Object.keys(r).forEach(h=>k[h.trim().toLowerCase()]=r[h]);
  const o={};for(const f in CONFIG.columns){const key=CONFIG.columns[f].find(a=>a in k);o[f]=key?k[key]:''}
  const d=new Date(o.lastUpdated);o.lastUpdated=isNaN(d)?new Date(0).toISOString():d.toISOString();
  o.status=/clos|done|resolv/i.test(o.status)?'Closed':'Open';
  return o;
}

/* ---------- 3. SELECTORS: pure functions over rows ---------- */
const idle=r=>(Date.now()-new Date(r.lastUpdated))/864e5;
const isStale=r=>r.status!=='Closed'&&idle(r)>CONFIG.staleDays;
const inRange=r=>idle(r)<=CONFIG.ranges[CONFIG.range];
function stats(rows){
  const closed=rows.filter(r=>r.status==='Closed').length,stale=rows.filter(isStale).length,open=rows.length-closed;
  return{total:rows.length,open,closed,stale,active:open-stale,today:rows.filter(r=>idle(r)<=1).length,
    rate:rows.length?Math.round(closed/rows.length*100):0};
}
const rel=r=>{const h=idle(r)*24;return h<1?Math.round(h*60)+' minutes ago':h<48?Math.round(h)+' hours ago':h<24*14?Math.round(h/24)+' days ago':Math.round(h/168)+' weeks ago'};
const ini=n=>String(n).split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $=id=>document.getElementById(id);

/* ---------- 4. VIEW: one small renderer per widget ---------- */
let SRC={rows:[],name:''};
function render(){
  const rows=SRC.rows.filter(inRange),s=stats(rows);
  $('meta').textContent=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})+' · '+SRC.name;
  $('kpis').innerHTML=[['Total tickets',s.total,'Across the report',''],['Open',s.open,(s.total?Math.round(s.open/s.total*100):0)+'% of pipeline',''],
   ['Closed',s.closed,'Close-rate '+s.rate+'%',''],['Updated today',s.today,'Active engagement',''],['Stale > '+CONFIG.staleDays+'d',s.stale,'Needs CEO attention','warn']]
   .map(k=>`<div class="card kpi ${k[3]}"><div class="mono">${k[0]}</div><div class="n">${k[1]}</div><div class="s">${k[2]}</div></div>`).join('');
  renderDonut(s);renderBars(rows);renderStale(rows);renderLedger(rows);renderPulse(rows);
}
function renderDonut(s){
  const parts=[[s.active,'var(--ok)','Open'],[s.stale,'var(--bad)','Stale'],[s.closed,'var(--slate)','Closed']],R=105,C=2*Math.PI*R;let off=0;
  const arcs=s.total?parts.map(p=>{const l=p[0]/s.total*C,e=`<circle r="${R}" cx="130" cy="130" fill="none" stroke="${p[1]}" stroke-width="30" stroke-dasharray="${l} ${C-l}" stroke-dashoffset="${-off}" transform="rotate(-90 130 130)"/>`;off+=l;return e}).join(''):'';
  $('donut').innerHTML=`<div class="donut"><svg width="260" height="260" viewBox="0 0 260 260">${arcs}</svg><div class="c"><span class="mono">Total</span><b>${s.total}</b></div></div>
  <div class="leg">${parts.map(p=>`<span><i style="background:${p[1]}"></i>${p[2]} ${p[0]}</span>`).join('')}</div>`;
}
function renderBars(rows){
  const m={};rows.forEach(r=>{const a=r.assignee||'Unassigned';(m[a]=m[a]||{o:0,c:0})[r.status==='Closed'?'c':'o']++});
  const max=Math.max(1,...Object.values(m).map(v=>v.o+v.c));
  $('bars').innerHTML=Object.entries(m).sort((a,b)=>(b[1].o+b[1].c)-(a[1].o+a[1].c)).map(([n,v])=>
   `<div class="bar"><span>${esc(n)}</span><div class="t"><span style="width:${v.o/max*100}%;background:var(--ok)"></span><span style="width:${v.c/max*100}%;background:var(--slate)"></span></div></div>`).join('')||'<div class="empty">No data</div>';
}
function renderStale(rows){
  const st=rows.filter(isStale).sort((a,b)=>idle(b)-idle(a));
  $('sc').textContent=st.length+' flagged';$('thv').textContent=CONFIG.staleDays;
  $('stale').innerHTML=st.map(r=>`<div class="alert"><div><div>${esc(r.description)}</div><div class="mono">${r.ticketNo} · ${esc(r.assignee)}</div></div><div style="text-align:right"><b>${Math.floor(idle(r))}d</b><div class="mono">Idle</div></div></div>`).join('')||'<div class="empty">Nothing stale</div>';
}
function renderLedger(rows){
  const q=$('q').value.toLowerCase(),fs=$('fs').value,fa=$('fa').value;
  let out=rows.filter(r=>(!fs||fs==='All status'||r.status===fs)&&(!fa||fa==='All assignees'||r.assignee===fa)&&(!q||[r.ticketNo,r.description,r.assignee,r.progress].join(' ').toLowerCase().includes(q)));
  out.sort((a,b)=>$('so').value==='recent'?idle(a)-idle(b):idle(b)-idle(a));
  $('lc').textContent=out.length+' of '+rows.length+' tickets';
  $('rows').innerHTML=out.map(r=>`<tr><td class="tk">${r.ticketNo}</td><td>${esc(r.description)}<small>${esc(r.progress)}</small></td><td class="tag ${/^new/i.test(r.todayStatus)?'up':''}">${esc(r.todayStatus)}</td><td class="tag">${rel(r)}</td><td><span class="av">${ini(r.assignee)}</span>${esc(r.assignee)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No matching tickets</td></tr>';
}
function renderPulse(rows){
  const p=rows.filter(r=>/^new/i.test(r.todayStatus)).sort((a,b)=>idle(a)-idle(b)).slice(0,6);
  $('pc').textContent=p.length+' live';
  $('pulse').innerHTML=p.map(r=>`<div class="pulse"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(r.description)}</b><span class="tk">${r.ticketNo}</span></div><small>${esc(r.progress)}</small><small class="mono">${rel(r)}</small></div>`).join('')||'<div class="empty">No updates</div>';
}
function fillFilters(){
  const opt=(id,all,vals)=>{const c=$(id).value;$(id).innerHTML=[all,...vals].map(v=>`<option>${esc(v)}</option>`).join('');if([all,...vals].includes(c))$(id).value=c};
  opt('fs','All status',['Open','Closed']);opt('fa','All assignees',[...new Set(SRC.rows.map(r=>r.assignee).filter(Boolean))]);
}
function drawRange(){$('range').innerHTML=Object.keys(CONFIG.ranges).map(k=>`<button class="${k===CONFIG.range?'on':''}" data-k="${k}">${k}</button>`).join('')}

/* ---------- 5. WIRING ---------- */
async function boot(){SRC=await DataSource.load();$('th').value=CONFIG.staleDays;drawRange();fillFilters();render()}
$('range').onclick=e=>{if(e.target.dataset.k){CONFIG.range=e.target.dataset.k;drawRange();render()}};
$('th').oninput=e=>{CONFIG.staleDays=+e.target.value;render()};
['q','fs','fa','so'].forEach(id=>$(id).addEventListener('input',()=>renderLedger(SRC.rows.filter(inRange))));
$('reset').onclick=boot;
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{SRC=await DataSource.fromFile(f);fillFilters();render()}catch(err){alert('Could not read this file.')}e.target.value=''};
boot()
initSave(() => SRC);
