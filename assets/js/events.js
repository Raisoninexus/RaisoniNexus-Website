(function () {
  const NX = window.NX; const { esc } = NX; const $ = (id) => document.getElementById(id);
  let rows = []; let counts = {}; let mine = new Set(); let uid = null; let when = 'up'; let cat = '';
  const CATS = ['Workshop', 'Hackathon', 'Seminar', 'Cultural', 'Sports', 'Campus', 'Placement'];
  function state(e) {
    const end = new Date(e.ends_at || e.starts_at); const n = counts[e.id] || 0;
    if (end < new Date()) return 'ended'; if (mine.has(e.id)) return 'registered'; if (!e.registration_open) return 'closed'; if (e.capacity && n >= e.capacity) return 'full'; return uid ? 'open' : 'signin';
  }
  function draw() {
    const host = $('list'); const now = new Date();
    const list = rows.filter((e) => (when === 'up' ? new Date(e.ends_at || e.starts_at) >= now : new Date(e.ends_at || e.starts_at) < now) && (!cat || e.category === cat)).sort((a, b) => (when === 'up' ? new Date(a.starts_at) - new Date(b.starts_at) : new Date(b.starts_at) - new Date(a.starts_at)));
    $('cats').innerHTML = ['', ...CATS].map((c) => `<button class="chip chip-btn" type="button" data-c="${c}" aria-pressed="${c === cat}">${c || 'All'}</button>`).join('');
    if (!list.length) return NX.state(host, { icon: 'calendar', title: when === 'up' ? 'No upcoming events' : 'No past events', text: cat ? 'Try another category.' : 'Check back soon.' });
    NX.done(host);
    host.innerHTML = list.map((e) => { const d = new Date(e.starts_at); const st = state(e); const n = counts[e.id] || 0;
      const btn = { open: `<button class="btn btn-primary btn-sm" data-reg="${e.id}" type="button">Register</button>`, registered: `<button class="btn btn-secondary btn-sm" data-cancel="${e.id}" type="button">${NX.icon('check')}Registered · Cancel</button>`, signin: `<a class="btn btn-primary btn-sm" href="login.html?next=events.html">Sign in to register</a>`, full: '<span class="badge b-gray">Event full</span>', closed: '<span class="badge b-gray">Registration closed</span>', ended: '<span class="badge b-gray">Ended</span>' }[st];
      return `<article class="card ev-card" id="ev-${e.id}"><div class="datebox"><b>${d.getDate()}</b><span>${d.toLocaleString('en', { month: 'short' })}</span></div><div style="flex:1;min-width:0"><div class="chip-row" style="margin-bottom:6px"><span class="badge b-pink">${esc(e.category)}</span></div><h3 style="margin:0 0 4px">${esc(e.title)}</h3><p class="xs muted" style="margin:0 0 8px">${NX.fmtDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} · ${NX.fmtTime(e.starts_at)}${e.location ? ` · ${esc(e.location)}` : ''}</p>${e.description ? `<p class="small" style="margin:0 0 10px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(e.description)}</p>` : ''}${e.capacity ? `<div class="meter" role="img" aria-label="${n} of ${e.capacity} places taken"><i style="width:${Math.min(100, (n / e.capacity) * 100)}%"></i></div><p class="xs muted" style="margin:4px 0 10px">${n} / ${e.capacity} registered</p>` : n ? `<p class="xs muted" style="margin:0 0 10px">${n} registered</p>` : ''}${btn}</div></article>`; }).join('');
  }
  async function load() {
    const host = $('list'); NX.skeleton(host, 4, 'sk-card'); await NX.ready;
    if (!NX.client) return NX.state(host, { icon: 'alert', title: 'Events are unavailable', error: true });
    const s = await NX.session(); uid = s?.user.id || null;
    const [ev, cn, rg] = await Promise.all([NX.client.from('events').select('id,title,description,category,location,starts_at,ends_at,capacity,registration_open').eq('published', true).order('starts_at').limit(200), NX.client.rpc('event_registration_counts'), uid ? NX.client.from('event_registrations').select('event_id').eq('user_id', uid) : { data: [] }]);
    if (ev.error) return ['42P01', 'PGRST205'].includes(ev.error.code) ? NX.state(host, { icon: 'calendar', title: 'Events are coming soon', text: 'This feature is being set up.' }) : NX.errorState(host, load);
    rows = ev.data || []; counts = Object.fromEntries((cn.data || []).map((x) => [x.event_id, Number(x.registrations)])); mine = new Set((rg.data || []).map((x) => x.event_id)); draw();
  }
  document.addEventListener('click', async (e) => {
    const w = e.target.closest('[data-w]'); if (w) { when = w.dataset.w; document.querySelectorAll('[data-w]').forEach((b) => b.setAttribute('aria-selected', String(b === w))); return draw(); }
    const c = e.target.closest('[data-c]'); if (c) { cat = c.dataset.c; return draw(); }
    const r = e.target.closest('[data-reg]'); const x = e.target.closest('[data-cancel]');
    if (r) { r.disabled = true; const { error } = await NX.client.from('event_registrations').insert({ event_id: r.dataset.reg, user_id: uid }); if (error) { r.disabled = false; return NX.toast(error.message?.replace(/^.*?: /, '') || 'Could not register.', 'error'); } mine.add(r.dataset.reg); counts[r.dataset.reg] = (counts[r.dataset.reg] || 0) + 1; NX.toast('You are registered!'); draw(); }
    if (x) { if (!await NX.confirm({ title: 'Cancel registration?', text: 'You can register again later if places remain.', confirmLabel: 'Cancel registration', danger: true })) return; const { error } = await NX.client.from('event_registrations').delete().eq('event_id', x.dataset.cancel).eq('user_id', uid); if (error) return NX.toast('Could not cancel.', 'error'); mine.delete(x.dataset.cancel); counts[x.dataset.cancel] = Math.max(0, (counts[x.dataset.cancel] || 1) - 1); NX.toast('Registration cancelled.'); draw(); }
  });
  load();
})();
