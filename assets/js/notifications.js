(function () {
  const NX = window.NX; const { esc } = NX; const host = document.getElementById('list');
  const grp = (d) => { const days = (Date.now() - new Date(d)) / 864e5; return days < 1 ? 'Today' : days < 7 ? 'This week' : 'Earlier'; };
  let cursor;
  async function load() {
    NX.skeleton(host, 4, 'sk-row'); await NX.ready;
    if (!NX.client) return NX.state(host, { icon: 'alert', title: 'Notifications are unavailable', error: true });
    cursor = NX.notifSeen(); const since = new Date(Date.now() - 30 * 864e5).toISOString(); const today = NX.todayISO(); const c = NX.client;
    try {
      const [n, e, o, r] = await Promise.all([
        c.from('notices').select('id,title,category,created_at,expiry_date').eq('published', true).gte('created_at', since).order('created_at', { ascending: false }).limit(20),
        c.from('events').select('id,title,category,starts_at,created_at').eq('published', true).gte('created_at', since).order('created_at', { ascending: false }).limit(20),
        c.from('opportunities').select('id,title,kind,organization,deadline,created_at').eq('published', true).gte('created_at', since).order('created_at', { ascending: false }).limit(20),
        c.from('resources').select('id,title,resource_type,created_at').eq('status', 'published').gte('created_at', since).order('created_at', { ascending: false }).limit(20)
      ]);
      if (n.error) throw n.error;
      const all = [
        ...(n.data || []).filter((x) => !x.expiry_date || x.expiry_date >= today).map((x) => ({ at: x.created_at, ic: 'megaphone', tone: 'orange', t: x.title, s: x.category || 'Notice', href: 'notices.html' })),
        ...(!e.error ? e.data : []).map((x) => ({ at: x.created_at, ic: 'calendar', tone: 'pink', t: x.title, s: `Event · ${NX.fmtDate(x.starts_at, { day: 'numeric', month: 'short' })}`, href: 'events.html' })),
        ...(!o.error ? o.data : []).filter((x) => !x.deadline || x.deadline >= today).map((x) => ({ at: x.created_at, ic: 'briefcase', tone: 'mint', t: x.title, s: `${x.kind}${x.organization ? ' · ' + x.organization : ''}`, href: 'opportunities.html' })),
        ...(r.data || []).map((x) => ({ at: x.created_at, ic: 'book-open', tone: '', t: x.title, s: `New ${x.resource_type}`, href: `resource.html?id=${encodeURIComponent(x.id)}` }))
      ].sort((a, b) => new Date(b.at) - new Date(a.at));
      if (!all.length) return NX.state(host, { icon: 'bell', title: "You're all caught up", text: 'New notices, events and materials will appear here.' });
      NX.done(host); const groups = {}; all.forEach((x) => (groups[grp(x.at)] = groups[grp(x.at)] || []).push(x));
      host.innerHTML = ['Today', 'This week', 'Earlier'].filter((k) => groups[k]).map((k) => `<div class="n-group">${k}</div><div class="list">${groups[k].map((x) => `<a class="list-item" href="${x.href}"><span class="tile-ico ${x.tone}">${NX.icon(x.ic)}</span><div class="grow"><strong>${esc(x.t)}</strong><span class="xs muted">${esc(x.s)} · ${NX.timeAgo(x.at)}</span></div>${x.at > cursor ? '<span class="badge b-pink">New</span>' : ''}</a>`).join('')}</div>`).join('');
    } catch (err) { console.error(err); NX.errorState(host, load); }
  }
  document.getElementById('markRead').addEventListener('click', () => { NX.markNotifSeen(); NX.toast('Marked all as read.'); document.querySelectorAll('.badge.b-pink').forEach((b) => { if (b.textContent === 'New') b.remove(); }); });
  load();
})();
