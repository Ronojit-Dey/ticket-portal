export function initHistory(setData) {
  const $ = (id) => document.getElementById(id);
  const bar = document.querySelector('.ctl');
  const box = document.createElement('span');
  box.style.cssText = 'display:inline-flex;gap:6px;align-items:center';
  box.innerHTML = `<input type="date" id="hDate" class="pill" style="background:transparent;color:var(--tx);font:inherit;color-scheme:dark light">
    <button class="btn" id="hLoad">Load saved</button>`;
  bar.insertBefore(box, bar.querySelector('label.btn'));

  const dlg = document.createElement('div');
  dlg.className = 'sv-back';
  dlg.hidden = true;
  dlg.innerHTML = `<div class="card sv-box"><h2>View saved reports</h2>
    <label class="mono">Password</label><input id="hPw" type="password" autocomplete="off">
    <p class="sv-msg" id="hMsg"></p>
    <div class="sv-row"><button class="btn g" id="hCancel">Cancel</button><button class="btn" id="hGo">View</button></div></div>`;
  document.body.append(dlg);

  let pw = '';
  const msg = (t, cls = '') => { $('hMsg').textContent = t; $('hMsg').className = 'sv-msg ' + cls; };

  async function run() {
    msg('Loading...');
    let res, data;
    try {
      res = await fetch('/api/snapshots', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw, date: $('hDate').value || undefined }),
      });
      data = await res.json().catch(() => ({}));
    } catch (e) { msg('Network error. Try again.', 'err'); dlg.hidden = false; return; }
    if (res.status === 401) { pw = ''; msg('Wrong password.', 'err'); dlg.hidden = false; return; }
    if (!res.ok) { msg(data.error || `Failed (${res.status})`, 'err'); dlg.hidden = false; return; }
    dlg.hidden = true;
    if (!data.rows.length) { alert($('hDate').value ? 'No saved report for that date.' : 'Nothing saved yet.'); return; }
    $('hDate').value = data.date;
    if (data.dates.length) $('hDate').max = data.dates[0];
    const rows = data.rows.map((r) => ({
      date: r.snapshot_date, description: r.description || '', ticketNo: r.ticket_number,
      todayStatus: r.status_today || '', lastUpdated: r.last_updated || new Date(0).toISOString(),
      assignee: r.last_assigned || 'Unassigned', progress: r.progress || '',
      status: r.ticket_status === 'Closed' ? 'Closed' : 'Open',
    }));
    const endOfDay = new Date(`${data.date}T23:59:59+05:30`).getTime();
    setData(rows, `Saved ${data.date}`, Math.min(endOfDay, Date.now()));
  }

  $('hLoad').onclick = () => { if (pw) run(); else { msg(''); $('hPw').value = ''; dlg.hidden = false; $('hPw').focus(); } };
  $('hGo').onclick = () => { pw = $('hPw').value; if (!pw) { msg('Enter the password.', 'err'); return; } run(); };
  $('hPw').onkeydown = (e) => { if (e.key === 'Enter') $('hGo').click(); };
  $('hCancel').onclick = () => { dlg.hidden = true; };
}