document.addEventListener('DOMContentLoaded', async () => {
  const tabs = document.getElementById('modTabs');
  if (!tabs) return;
  const profile = await AK.ready(); if (!profile) return;
  const canAct = AK.canModerate(profile) && profile.role !== 'admin_readonly';
  const head = document.getElementById('modHead'), body = document.getElementById('modBody'), filter = document.getElementById('modFilter');
  const T = {
    projects: { table: 'projects', cols: ['Project', 'Author', 'Submitted', 'Status', 'Actions'], statuses: [['pending', 'Pending review'], ['published', 'Published'], ['rejected', 'Rejected'], ['', 'All']], def: 'pending', select: 'id,title,summary,author_name,status,created_at,repo_url,demo_url',
      cells: (r) => [`${r.title}`, r.author_name || 'Student', new Date(r.created_at).toLocaleDateString('en-IN'), r.status],
      actions: (r) => [['published', 'Approve', r.status !== 'published'], ['rejected', 'Reject', r.status !== 'rejected']] },
    discussions: { table: 'discussions', cols: ['Discussion', 'Author', 'Posted', 'Status', 'Actions'], statuses: [['published', 'Visible'], ['hidden', 'Hidden'], ['', 'All']], def: 'published', select: 'id,title,body,author_name,status,created_at',
      cells: (r) => [r.title, r.author_name || 'Student', new Date(r.created_at).toLocaleDateString('en-IN'), r.status], actions: (r) => [[r.status === 'hidden' ? 'published' : 'hidden', r.status === 'hidden' ? 'Restore' : 'Hide', true]] },
    replies: { table: 'discussion_replies', cols: ['Reply', 'Author', 'Posted', 'Status', 'Actions'], statuses: [['published', 'Visible'], ['hidden', 'Hidden'], ['', 'All']], def: 'published', select: 'id,body,author_name,status,created_at',
      cells: (r) => [r.body.length > 140 ? `${r.body.slice(0, 140)}…` : r.body, r.author_name || 'Student', new Date(r.created_at).toLocaleDateString('en-IN'), r.status], actions: (r) => [[r.status === 'hidden' ? 'published' : 'hidden', r.status === 'hidden' ? 'Restore' : 'Hide', true]] }
  };
  let tab = 'projects';
  async function load() {
    const t = T[tab];
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    head.innerHTML = `<tr>${t.cols.map((c) => `<th>${c}</th>`).join('')}</tr>`;
    if (!filter.dataset.tab || filter.dataset.tab !== tab) { filter.innerHTML = t.statuses.map(([v, l]) => `<option value="${v}" ${v === t.def ? 'selected' : ''}>${l}</option>`).join(''); filter.dataset.tab = tab; }
    AK.msgRow(body, 'Loading…', 5);
    let q = NX.client.from(t.table).select(t.select).order('created_at', { ascending: false }).limit(200);
    if (filter.value) q = q.eq('status', filter.value);
    const { data, error } = await q;
    if (error) { AK.msgRow(body, AK.isMissingTable(error) ? 'Community tables are not installed. Run the Nexus 2.0 migration.' : error.message, 5); return; }
    if (tab === 'projects' && !filter.value) document.getElementById('cntProjects').textContent = '';
    if (!data.length) { AK.msgRow(body, 'Nothing in this queue.', 5); return; }
    body.replaceChildren(...data.map((r) => {
      const tr = document.createElement('tr');
      t.cells(r).slice(0, 3).forEach((c, i) => { const td = AK.td(c); if (i === 0 && tab === 'projects') { td.innerHTML = `<strong>${NX.esc(r.title)}</strong><br><small class="muted">${NX.esc(r.summary)}</small>`; } tr.appendChild(td); });
      const st = document.createElement('td'); const bad = ['rejected', 'hidden'].includes(r.status); st.innerHTML = AK.badge(r.status, r.status === 'published' ? 'status-published' : bad ? 'is-unverified' : 'status-draft'); tr.appendChild(st);
      const act = document.createElement('td');
      if (canAct) t.actions(r).filter((a) => a[2]).forEach(([to, label]) => { const b = document.createElement('button'); b.type = 'button'; b.className = to === 'published' ? 'primary-btn' : 'secondary-btn'; b.textContent = label; b.addEventListener('click', () => setStatus(t, r, to, label)); act.appendChild(b); }); else act.textContent = 'Read only';
      tr.appendChild(act); return tr;
    }));
  }
  async function setStatus(t, r, status, label) {
    const { error } = await NX.client.from(t.table).update({ status }).eq('id', r.id);
    if (error) { NX.toast(error.message, 'error'); return; }
    NX.toast(`${label} done.`); AK.audit(`${t.table}.${status}`, t.table, r.id, { title: r.title || r.body?.slice(0, 60) }); load();
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { tab = b.dataset.tab; load(); } });
  filter.addEventListener('change', load);
  load();
});
