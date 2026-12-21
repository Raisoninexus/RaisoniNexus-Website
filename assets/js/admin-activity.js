document.addEventListener('DOMContentLoaded', async () => {
  const body = document.getElementById('logBody');
  if (!body) return;
  const profile = await AK.ready(); if (!profile) return;
  const PAGE = 50; let rows = [], more = false, names = {};
  const search = document.getElementById('logSearch'), type = document.getElementById('logType'), moreBtn = document.getElementById('logMore');
  async function load(append) {
    if (!append) AK.msgRow(body, 'Loading…', 5);
    const from = append ? rows.length : 0;
    const { data, error } = await NX.client.from('admin_audit_logs').select('id, actor_id, action, resource_type, resource_id, details, created_at').order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    if (error) { AK.msgRow(body, error.message || 'Could not load the audit log.', 5); return; }
    rows = append ? rows.concat(data) : data; more = data.length === PAGE;
    const ids = [...new Set(rows.map((r) => r.actor_id).filter((i) => i && !names[i]))];
    if (ids.length) { const p = await NX.client.from('profiles').select('id, name, email').in('id', ids); (p.data || []).forEach((x) => { names[x.id] = x.name || x.email; }); }
    const types = [...new Set(rows.map((r) => r.resource_type).filter(Boolean))].sort(); const cur = type.value;
    type.innerHTML = '<option value="">All resource types</option>' + types.map((t) => `<option ${t === cur ? 'selected' : ''}>${NX.esc(t)}</option>`).join('');
    render();
  }
  const filtered = () => { const q = search.value.trim().toLowerCase(); return rows.filter((r) => (!type.value || r.resource_type === type.value) && (!q || `${r.action} ${r.resource_type} ${r.resource_id} ${names[r.actor_id] || ''}`.toLowerCase().includes(q))); };
  function render() {
    const list = filtered();
    document.getElementById('logRange').textContent = `${list.length} of ${rows.length} loaded entries`;
    moreBtn.hidden = !more;
    if (!list.length) { AK.msgRow(body, rows.length ? 'No entries match.' : 'No audit entries yet.', 5); return; }
    body.replaceChildren(...list.map((r) => {
      const tr = document.createElement('tr');
      tr.appendChild(AK.td(new Date(r.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })));
      tr.appendChild(AK.td(names[r.actor_id] || (r.actor_id ? 'Unknown admin' : 'System')));
      tr.appendChild(AK.td(r.action)); tr.appendChild(AK.td([r.resource_type, r.resource_id].filter(Boolean).join(' · ') || '—'));
      const d = r.details && Object.keys(r.details).length ? JSON.stringify(r.details) : '—'; const td = AK.td(d.length > 120 ? `${d.slice(0, 120)}…` : d); td.title = d; tr.appendChild(td); return tr;
    }));
  }
  search.addEventListener('input', NX.debounce(render, 150)); type.addEventListener('change', render); moreBtn.addEventListener('click', () => load(true));
  document.getElementById('logExport').addEventListener('click', () => { downloadCsv('raisoni-nexus-audit-log.csv', [['When', 'Admin', 'Action', 'Resource type', 'Resource id', 'Details'], ...filtered().map((r) => [r.created_at, names[r.actor_id] || '', r.action, r.resource_type, r.resource_id, JSON.stringify(r.details || {})])]); AK.audit('audit.export', 'audit_logs', '', { rows: filtered().length }); });
  load(false);
});
