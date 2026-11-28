const p = (n) => String(n).padStart(2, '0');

export function dateFrom(v) {
     if (v instanceof Date && !isNaN(v)) {
    const d = new Date(v.getTime() + 12 * 3600e3); // lands mid-day, so a slight shift can't change the date
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  return m ? `${m[3]}-${p(m[2])}-${p(m[1])}` : null;
}

function toRows(src) {
  const date = src.rows.map((r) => dateFrom(r.date)).find(Boolean);
  if (!date) return null;
  const rows = src.rows.map((r) => ({
    snapshot_date: date,
    ticket_number: r.ticketNo,
    description: r.description,
    status_today: r.todayStatus,
    last_updated: r.lastUpdated && new Date(r.lastUpdated).getFullYear() > 2000 ? r.lastUpdated : null,
    last_assigned: r.assignee,
    progress: r.progress,
    ticket_status: r.status,
  }));
  return { date, rows };
}

const CSS = `
.sv-back{position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:50;padding:16px}
.sv-back[hidden]{display:none}
.sv-box{width:100%;max-width:400px;display:flex;flex-direction:column;gap:8px}
.sv-box input{background:transparent;border:1px solid var(--line);color:var(--tx);border-radius:10px;padding:9px 10px;font:inherit}
.sv-info{color:var(--mut);margin:4px 0 8px}
.sv-msg{min-height:20px;margin:4px 0;font-size:13px}
.sv-msg.err{color:#fb7185}.sv-msg.ok{color:var(--ok)}
.sv-row{display:flex;gap:8px;justify-content:flex-end}`;

export function initSave(getSrc) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const btn = document.createElement('button');
  btn.className = 'btn';
  btn.textContent = 'Send to database';
  document.querySelector('.ctl').insertBefore(btn, document.getElementById('reset'));

  const dlg = document.createElement('div');
  dlg.className = 'sv-back';
  dlg.hidden = true;
  dlg.innerHTML = `<div class="card sv-box"><h2>Send to database</h2>
    <p class="sv-info" id="svInfo"></p>
    <label class="mono">Your name</label><input id="svName" autocomplete="name">
    <label class="mono">Password</label><input id="svPw" type="password" autocomplete="off">
    <p class="sv-msg" id="svMsg"></p>
    <div class="sv-row"><button class="btn g" id="svCancel">Cancel</button><button class="btn" id="svSend">Send</button></div></div>`;
  document.body.append(dlg);

  const $ = (id) => document.getElementById(id);
  const msg = (t, cls = '') => { $('svMsg').textContent = t; $('svMsg').className = 'sv-msg ' + cls; };
  let payload = null;

  btn.onclick = () => {
    const src = getSrc();
    if (!src.fromFile) { alert('Upload an Excel report first. Sample data cannot be sent.'); return; }
    payload = toRows(src);
    if (!payload) { alert('Could not read the Date column in this file.'); return; }
    $('svInfo').textContent = `Send ${payload.rows.length} tickets dated ${payload.date}? Sending the same date again replaces that day.`;
    try { $('svName').value = localStorage.getItem('tc_name') || ''; } catch (e) {}
    $('svPw').value = '';
    msg('');
    $('svSend').disabled = false;
    dlg.hidden = false;
    ($('svName').value ? $('svPw') : $('svName')).focus();
  };
  $('svCancel').onclick = () => { dlg.hidden = true; };
  $('svPw').onkeydown = (e) => { if (e.key === 'Enter') $('svSend').click(); };

  $('svSend').onclick = async () => {
    const name = $('svName').value.trim(), password = $('svPw').value;
    if (name.length < 2 || !password) { msg('Enter your name and the password.', 'err'); return; }
    $('svSend').disabled = true;
    msg('Sending...');
    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password, rows: payload.rows, source_file: getSrc().name }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) { msg(out.error || `Failed (${res.status})`, 'err'); $('svSend').disabled = false; return; }
      try { localStorage.setItem('tc_name', name); } catch (e) {}
      $('svPw').value = '';
      msg(`Saved ${out.saved} tickets for ${payload.date}.`, 'ok');
    } catch (e) {
      msg('Network error. Try again.', 'err');
      $('svSend').disabled = false;
    }
  };
}