(function () {
  const NX = window.NX; const { esc } = NX; const R = NX.res;
  const q = (id) => document.getElementById(id);
  const soft = (el, text) => NX.state(el, { icon: 'inbox', title: text });
  const isMissing = (e) => ['42P01', 'PGRST205'].includes(e?.code);

  async function types() {
    const host = q('homeTypes');
    const list = (R.DEFAULT_TYPES);
    host.innerHTML = list.map((t) => { const m = R.meta(t); return `<a class="card card-hover" href="${NX.ROOT}${m.page}" style="display:flex;gap:12px;align-items:center;padding:16px"><span class="tile-ico ${m.c === 'purple' ? '' : m.c}">${NX.icon(m.i)}</span><strong>${esc(m.label)}</strong></a>`; }).join('');
  }
  async function filters() {
    try {
      const t = await R.taxonomy();
      t.branches.forEach((b) => q('hfBranch').add(new Option(b.short_name || b.name, b.id)));
      t.semesters.forEach((s) => q('hfSem').add(new Option(s.name, s.id)));
    } catch { /* selects stay on "All" */ }
  }
  async function latest() {
    const host = q('homeLatest'); NX.skeleton(host, 6);
    try { const { items, total } = await R.fetch({ size: 6 }); await R.render(host, items, { empty: { icon: 'book', title: 'No study materials published yet', text: 'New resources will appear here as soon as they are uploaded.' } });
      if (total) q('heroProof').innerHTML = `${NX.icon('check-circle', 't-mint')} <span><strong>${total}</strong> study resources available to students</span>`; }
    catch (e) { NX.errorState(host, latest); }
  }
  async function updates() {
    const host = q('homeUpdates'); NX.skeleton(host, 4, 'sk-row');
    try {
      const c = NX.client; const today = NX.todayISO();
      const [n, ev] = await Promise.all([
        c.from('notices').select('id,title,category,created_at,expiry_date').eq('published', true).order('created_at', { ascending: false }).limit(6),
        c.from('events').select('id,title,category,starts_at').eq('published', true).gte('starts_at', new Date().toISOString()).order('starts_at').limit(4)
      ]);
      if (n.error) throw n.error;
      const rows = [
        ...(n.data || []).filter((x) => !x.expiry_date || x.expiry_date >= today).map((x) => ({ d: x.created_at, t: x.title, tag: x.category || 'Notice', href: 'notices.html', c: 'b-orange' })),
        ...(!ev.error && ev.data || []).map((x) => ({ d: x.starts_at, t: x.title, tag: 'Event', href: 'events.html', c: 'b-pink' }))
      ].sort((a, b) => new Date(b.d) - new Date(a.d)).slice(0, 6);
      if (!rows.length) return NX.state(host, { icon: 'megaphone', title: 'No updates right now', text: 'Notices and events will show up here.' });
      NX.done(host);
      host.innerHTML = rows.map((r) => { const d = new Date(r.d); return `<a class="list-item" href="${NX.ROOT}${r.href}"><div class="datebox"><b>${d.getDate()}</b><span>${d.toLocaleString('en', { month: 'short' })}</span></div><div class="grow"><strong>${esc(r.t)}</strong></div><span class="badge ${r.c}">${esc(r.tag)}</span></a>`; }).join('');
    } catch { NX.errorState(host, updates); }
  }
  async function opps() {
    const host = q('homeOpps'); NX.skeleton(host, 3, 'sk-row');
    const { data, error } = await NX.client.from('opportunities').select('id,title,organization,kind,deadline').eq('published', true).order('created_at', { ascending: false }).limit(4);
    if (error) return isMissing(error) ? soft(host, 'Opportunities are coming soon') : NX.errorState(host, opps);
    const today = NX.todayISO(); const rows = (data || []).filter((o) => !o.deadline || o.deadline >= today);
    if (!rows.length) return NX.state(host, { icon: 'briefcase', title: 'No open opportunities yet', text: 'Check back soon for internships and hackathons.' });
    NX.done(host);
    host.innerHTML = rows.map((o) => `<a class="list-item" href="${NX.ROOT}opportunities.html"><span class="tile-ico mint">${NX.icon('briefcase')}</span><div class="grow"><strong>${esc(o.title)}</strong><span class="xs muted">${esc(o.organization || '')}${o.deadline ? ` · Apply by ${NX.fmtDate(o.deadline)}` : ''}</span></div><span class="badge b-mint">${esc(o.kind)}</span></a>`).join('');
  }
  async function community() {
    const d = q('homeDisc'); const p = q('homeProj'); NX.skeleton(d, 3, 'sk-row'); NX.skeleton(p, 3, 'sk-row');
    const [a, b] = await Promise.all([
      NX.client.from('discussions').select('id,title,category,author_name,created_at').eq('status', 'published').order('created_at', { ascending: false }).limit(4),
      NX.client.from('projects').select('id,title,author_name,tags').eq('status', 'published').order('created_at', { ascending: false }).limit(4)
    ]);
    if (a.error) isMissing(a.error) ? soft(d, 'Community opens soon') : NX.errorState(d, community);
    else if (!a.data.length) NX.state(d, { icon: 'message', title: 'No discussions yet', text: 'Be the first to start one.', action: { label: 'Start a discussion', href: `${NX.ROOT}community.html` } });
    else { NX.done(d); d.innerHTML = a.data.map((x) => `<a class="list-item" href="${NX.ROOT}community.html"><span class="avatar">${esc(NX.initials(x.author_name))}</span><div class="grow"><strong>${esc(x.title)}</strong><span class="xs muted">${esc(x.author_name || 'Student')} · ${NX.timeAgo(x.created_at)}</span></div><span class="badge b-blue">${esc(x.category)}</span></a>`).join(''); }
    if (b.error) isMissing(b.error) ? soft(p, 'Showcase opens soon') : NX.errorState(p, community);
    else if (!b.data.length) NX.state(p, { icon: 'folder', title: 'No projects showcased yet', text: 'Share what you have built.', action: { label: 'Submit a project', href: `${NX.ROOT}projects.html` } });
    else { NX.done(p); p.innerHTML = b.data.map((x) => `<a class="list-item" href="${NX.ROOT}projects.html"><span class="tile-ico pink">${NX.icon('code')}</span><div class="grow"><strong>${esc(x.title)}</strong><span class="xs muted">by ${esc(x.author_name || 'Student')}</span></div></a>`).join(''); }
  }
  NX.ready.then(async () => {
    if (!NX.client) { ['homeLatest', 'homeUpdates', 'homeOpps', 'homeDisc', 'homeProj'].forEach((id) => NX.state(q(id), { icon: 'alert', title: 'Live data is unavailable', error: true })); return; }
    types(); filters(); latest(); updates(); opps(); community();
    if (await NX.session()) { const c = q('homeCta'); c.textContent = 'Open my dashboard'; c.href = 'dashboard.html'; }
  });
})();
