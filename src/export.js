import * as XLSX from 'xlsx';
import { dateFrom } from './save.js';

const COLS = ['Date', 'Description', 'Ticket number', 'Status of today',
  'Last Updated', 'Last assigned', 'Progress', 'Ticket status'];
const WIDTHS = [12, 45, 14, 16, 18, 18, 80, 14];

const ist = (iso) => {
  const d = new Date(iso);
  if (!iso || isNaN(d) || d.getFullYear() < 2000) return '';
  return d.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16);
};

function table(rows) {
  const day = rows.map((r) => dateFrom(r.date)).find(Boolean) || '';
  const body = rows.map((r) => [day, r.description, r.ticketNo, r.todayStatus,
    ist(r.lastUpdated), r.assignee, r.progress, r.status]);
  return { day, aoa: [COLS, ...body] };
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function initExport(getSrc) {
  const css = document.createElement('style');
  css.textContent = `.ex{position:relative;display:inline-block}
.ex-menu{position:absolute;right:0;top:calc(100% + 6px);min-width:160px;z-index:40;padding:6px;display:flex;flex-direction:column;gap:4px}
.ex-menu[hidden]{display:none}
.ex-menu button{background:none;border:0;color:var(--tx);text-align:left;padding:8px 10px;border-radius:8px;font:inherit;cursor:pointer}
.ex-menu button:hover{background:var(--line)}`;
  document.head.append(css);

  const wrap = document.createElement('span');
  wrap.className = 'ex';
  wrap.innerHTML = `<button class="btn" id="exBtn">Export</button>
    <div class="card ex-menu" id="exMenu" hidden>
      <button data-f="xlsx">Excel (.xlsx)</button><button data-f="csv">CSV (.csv)</button></div>`;
  const bar = document.querySelector('.ctl');
  bar.insertBefore(wrap, document.getElementById('reset'));

  const menu = wrap.querySelector('#exMenu');
  wrap.querySelector('#exBtn').onclick = (e) => {
    e.stopPropagation();
    if (!getSrc().rows.length) { alert('Nothing to export. Load or upload a report first.'); return; }
    menu.hidden = !menu.hidden;
  };
  document.addEventListener('click', () => { menu.hidden = true; });

  menu.onclick = (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    menu.hidden = true;
    const { day, aoa } = table(getSrc().rows);
    const name = `Ticket_Report_${day || 'export'}.${f}`;
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    if (f === 'csv') {
      download(new Blob(['\uFEFF' + XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' }), name);
    } else {
      ws['!cols'] = WIDTHS.map((wch) => ({ wch }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Report');
      XLSX.writeFile(wb, name);
    }
  };
}