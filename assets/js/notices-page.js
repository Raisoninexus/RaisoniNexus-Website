(function () {
  const NX = window.NX; const { esc } = NX; const host = document.getElementById('nList'); if (!host) return; let all = []; let cat = '';
  const draw = () => {
    const rows = all.filter((n) => !cat || (n.category || 'Notice') === cat);
    document.getElementById('nChips').innerHTML = ['', ...new Set(all.map((n) => n.category || 'Notice'))].map((c) => `<button type="button" class="chip chip-btn ${c === cat ? 'active' : ''}" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(c || 'All')}</button>`).join('');
    if (!rows.length) return NX.state(host, { icon: 'megaphone', title: 'No notices right now', text: 'New announcements will appear here.' });
    NX.done(host);
    host.innerHTML = rows.map((n) => { const d = new Date(n.created_at); const hi = /high|urgent|important/i.test(n.priority || ''); return `<article class="list-item" style="align-items:start"><div class="datebox"><b>${d.getDate()}</b><span>${d.toLocaleString('en', { month: 'short' })}</span></div><div class="grow"><strong style="white-space:normal">${esc(n.title)}</strong>${n.description ? `<p class="small" style="margin:4px 0 0">${esc(n.description)}</p>` : ''}${n.expiry_date ? `<span class="xs muted">Valid until ${NX.fmtDate(n.expiry_date)}</span>` : ''}</div><div class="chip-row" style="justify-content:flex-end">${hi ? '<span class="badge b-red">Important</span>' : ''}<span class="badge b-orange">${esc(n.category || 'Notice')}</span></div></article>`; }).join('');
  };
  async function load() {
    NX.skeleton(host, 4, 'sk-row'); await NX.ready;
    if (!NX.client) return NX.state(host, { icon: 'alert', title: 'Notices are unavailable', error: true });
    const { data, error } = await NX.client.from('notices').select('id,title,description,category,priority,expiry_date,created_at').eq('published', true).order('created_at', { ascending: false });
    if (error) return NX.errorState(host, load);
    const today = NX.todayISO(); all = (data || []).filter((n) => !n.expiry_date || n.expiry_date >= today); draw();
  }
  document.getElementById('nChips').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; draw(); } });
  load();
})();
