import type { Ticket } from './types';

const COLS = ['Date', 'Description', 'Ticket number', 'Status of today', 'Last Updated', 'Last assigned', 'Progress', 'Ticket status'];
const WIDTHS = [12, 45, 14, 16, 18, 18, 80, 14];

// Written as IST text so Excel can never shift the date
const ist = (iso: string) => {
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime()) || d.getFullYear() < 2000) return '';
  return d.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16);
};

export async function exportReport(rows: Ticket[], day: string, fmt: 'xlsx' | 'csv') {
  const XLSX = await import('xlsx');
  const aoa = [
    COLS,
    ...rows.map((t) => [day, t.description, t.ticketNo, t.todayStatus, ist(t.lastUpdated), t.assignee, t.progress, t.status]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const name = `Ticket_Report_${day || 'export'}.${fmt}`;

  if (fmt === 'csv') {
    const blob = new Blob(['\uFEFF' + XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  ws['!cols'] = WIDTHS.map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, name);
}
