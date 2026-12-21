/* Student dashboard — every number comes from the signed-in student's real rows. */
(function () {
  const NX = window.NX; const { esc } = NX; const R = NX.res; const $ = (id) => document.getElementById(id);
  const missing = (e) => ['42P01', 'PGRST205'].includes(e?.code);
  const setup = (el) => NX.state(el, { icon: 'alert', title: 'Needs a database update', text: 'Run migration 202612200001_nexus_2_features.sql to enable this widget.', error: true });
  let uid; let profile;

  /* ---- planner ---- */
  async function planner() {
    const host = $('planList'); NX.skeleton(host, 3, 'sk-row');
    const { data, error } = await NX.client.from('study_tasks').select('id,title,due_date,completed').eq('user_id', uid).order('completed').order('due_date').limit(60);
    if (error) return missing(error) ? setup(host) : NX.errorState(host, planner);
    window.__tasks = data || []; drawPlanner(); progress();
  }
  function drawPlanner() {
    const host = $('planList'); const t = window.__tasks; const open = t.filter((x) => !x.completed).length; $('plCount').textContent = t.length ? `${open} open` : '';
    if (!t.length) return NX.state(host, { icon: 'check-circle', title: 'No tasks yet', text: 'Add your first study task above.' });
    NX.done(host); const today = NX.todayISO();
    host.innerHTML = t.map((x) => `<div class="task ${x.completed ? 'done' : ''}" data-id="${x.id}"><input type="checkbox" ${x.completed ? 'checked' : ''} aria-label="Mark “${esc(x.title)}” ${x.completed ? 'not done' : 'done'}"><div class="grow"><span>${esc(x.title)}</span>${x.due_date ? `<div class="xs ${!x.completed && x.due_date < today ? 't-pink strong' : 'muted'}">${!x.completed && x.due_date < today ? 'Overdue · ' : 'Due '}${NX.fmtDate(x.due_date, { day: 'numeric', month: 'short' })}</div>` : ''}</div><button class="icon-btn" style="width:34px;height:34px" type="button" data-del aria-label="Delete task">${NX.icon('trash')}</button></div>`).join('');
  }
  async function goals() {
    const host = $('goalList'); NX.skeleton(host, 2, 'sk-row');
    const { data, error } = await NX.client.from('daily_goals').select('id,title,completed').eq('user_id', uid).eq('goal_date', NX.todayISO()).order('created_at').limit(30);
    if (error) return missing(error) ? setup(host) : NX.errorState(host, goals);
    window.__goals = data || []; drawGoals(); progress();
  }
  function drawGoals() {
    const host = $('goalList'); const g = window.__goals; $('glCount').textContent = g.length ? `${g.filter((x) => x.completed).length}/${g.length}` : '';
    if (!g.length) return NX.state(host, { icon: 'target', title: 'No goals for today', text: 'Set one small goal to get going.' });
    NX.done(host);
    host.innerHTML = g.map((x) => `<div class="task ${x.completed ? 'done' : ''}" data-id="${x.id}"><input type="checkbox" ${x.completed ? 'checked' : ''} aria-label="Mark goal “${esc(x.title)}”"><div class="grow"><span>${esc(x.title)}</span></div><button class="icon-btn" style="width:34px;height:34px" type="button" data-del aria-label="Delete goal">${NX.icon('trash')}</button></div>`).join('');
  }
  function bindList(hostId, table, key, redraw) {
    $(hostId).addEventListener('click', async (e) => {
      const row = e.target.closest('[data-id]'); if (!row) return; const arr = window[key]; const it = arr.find((x) => x.id === row.dataset.id); if (!it) return;
      if (e.target.closest('[data-del]')) { const { error } = await NX.client.from(table).delete().eq('id', it.id).eq('user_id', uid); if (error) return NX.toast('Could not delete.', 'error'); window[key] = arr.filter((x) => x !== it); }
      else if (e.target.matches('input[type=checkbox]')) { const v = e.target.checked; const patch = table === 'study_tasks' ? { completed: v, completed_at: v ? new Date().toISOString() : null } : { completed: v };
        const { error } = await NX.client.from(table).update(patch).eq('id', it.id).eq('user_id', uid); if (error) { e.target.checked = !v; return NX.toast('Could not update.', 'error'); } it.completed = v; }
      else return; redraw(); progress(); stats();
    });
  }
  function bindForm(id, table, key, build, redraw, input) {
    $(id).addEventListener('submit', async (e) => { e.preventDefault(); const title = $(input).value.trim(); if (!title) return; const b = e.target.querySelector('button'); b.disabled = true;
      const { data, error } = await NX.client.from(table).insert({ user_id: uid, title, ...build() }).select('id,title,completed' + (table === 'study_tasks' ? ',due_date' : '')).single();
      b.disabled = false; if (error) return NX.toast(missing(error) ? 'Apply the database migration first.' : 'Could not add that.', 'error');
      window[key] = [...window[key], { completed: false, due_date: null, ...data }]; e.target.reset(); redraw(); progress(); });
  }

  /* ---- progress & stats ---- */
  let focusMin = null;
  async function loadFocus() {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const { data, error } = await NX.client.from('focus_sessions').select('minutes').eq('user_id', uid).gte('completed_at', since);
    focusMin = error ? null : (data || []).reduce((a, x) => a + x.minutes, 0); progress();
  }
  function bar(label, n, d, tone) { const pct = d ? Math.round((n / d) * 100) : 0; return `<div><div class="row row-between xs" style="margin-bottom:4px"><span class="strong">${label}</span><span class="muted">${d ? `${n}/${d}` : 'No data yet'}</span></div><div class="progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%;${tone}"></i></div></div>`; }
  function progress() {
    const t = window.__tasks || []; const g = window.__goals || [];
    $('progress').innerHTML = bar('Planner tasks done', t.filter((x) => x.completed).length, t.length, '') + bar('Goals today', g.filter((x) => x.completed).length, g.length, 'background:var(--grad-mint)') +
      `<div class="row row-between xs"><span class="strong">Focus this week</span><span class="muted">${focusMin == null ? '—' : `${focusMin} min`}</span></div>`;
  }
  async function stats() {
    const c = (t) => NX.client.from(t).select('id', { count: 'exact', head: true }).eq('user_id', uid);
    const [sv, vw, dl, tk] = await Promise.all([c('bookmarks'), c('resource_views'), c('downloads'), NX.client.from('study_tasks').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('completed', true)]);
    const v = (r) => (r.error ? '–' : r.count);
    $('dStats').innerHTML = [['Saved resources', v(sv), 'bookmark', ''], ['Resources viewed', v(vw), 'eye', 'blue'], ['Downloads', v(dl), 'download', 'mint'], ['Tasks completed', v(tk), 'check-circle', 'orange']].map(([l, n, i, tone]) => `<div class="card row" style="gap:14px;padding:18px"><span class="tile-ico ${tone}">${NX.icon(i)}</span><div class="stat"><b>${n}</b><span>${l}</span></div></div>`).join('');
  }

  /* ---- resource widgets ---- */
  async function recent() {
    const host = $('dRecent'); NX.skeleton(host, 3, 'sk-row');
    const { data, error } = await NX.client.from('resource_views').select('resource_id,viewed_at,resources(id,title,resource_type)').eq('user_id', uid).order('viewed_at', { ascending: false }).limit(30);
    if (error) return missing(error) ? setup(host) : NX.errorState(host, recent);
    const seen = new Set(); const rows = (data || []).filter((x) => x.resources && !seen.has(x.resource_id) && seen.add(x.resource_id)).slice(0, 5);
    if (!rows.length) return NX.state(host, { icon: 'eye', title: 'Nothing viewed yet', text: 'Preview a resource and it will show up here.', action: { label: 'Open Study Hub', href: 'resources.html' } });
    NX.done(host); host.innerHTML = rows.map((x) => `<a class="list-item" href="resource.html?id=${encodeURIComponent(x.resources.id)}"><span class="tile-ico ${R.meta(x.resources.resource_type).c === 'purple' ? '' : R.meta(x.resources.resource_type).c}">${NX.icon(R.meta(x.resources.resource_type).i)}</span><div class="grow"><strong>${esc(x.resources.title)}</strong><span class="xs muted">${esc(x.resources.resource_type)} · ${NX.timeAgo(x.viewed_at)}</span></div></a>`).join('');
  }
  async function saved() {
    const host = $('dSaved'); NX.skeleton(host, 3, 'sk-row');
    try {
      const { data, error } = await NX.client.from('bookmarks').select('resource_id').eq('user_id', uid).order('created_at', { ascending: false }).limit(5);
      if (error) throw error; const ids = (data || []).map((x) => x.resource_id);
      if (!ids.length) return NX.state(host, { icon: 'bookmark', title: 'No saved resources', text: 'Tap the bookmark on any resource to save it.' });
      const r = await R.fetch({ ids, size: 5 }); NX.done(host);
      host.innerHTML = r.items.map((x) => `<a class="list-item" href="resource.html?id=${encodeURIComponent(x.id)}"><span class="tile-ico">${NX.icon(R.meta(x.type).i)}</span><div class="grow"><strong>${esc(x.title)}</strong><span class="xs muted">${esc(x.subject || x.type)}</span></div></a>`).join('');
    } catch { NX.errorState(host, saved); }
  }
  async function recommended() {
    const host = $('dRec'); NX.skeleton(host, 4);
    try {
      const set = await R.saved(); const f = { sort: 'popular', size: 12 };
      const tuned = profile.branch_id || profile.semester_id; if (profile.branch_id) f.branch = profile.branch_id; if (profile.semester_id) f.semester = profile.semester_id;
      let r = await R.fetch(f); let items = r.items.filter((x) => !set.has(x.id)).slice(0, 4);
      $('rcNote').innerHTML = tuned ? 'Popular materials for your branch and semester.' : 'Most downloaded materials. <a href="settings.html">Set your branch and semester</a> for tailored picks.';
      if (!items.length && tuned) { r = await R.fetch({ sort: 'popular', size: 8 }); items = r.items.filter((x) => !set.has(x.id)).slice(0, 4); $('rcNote').textContent = 'Nothing new for your branch yet — here is what other students download most.'; }
      await R.render(host, items, { empty: { icon: 'sparkles', title: 'No recommendations yet', text: 'Recommendations appear once materials are published.' } });
    } catch { NX.errorState(host, recommended); }
  }
  async function events() {
    const host = $('dEvents'); NX.skeleton(host, 3, 'sk-row');
    const now = new Date().toISOString();
    const [reg, all] = await Promise.all([NX.client.from('event_registrations').select('event_id').eq('user_id', uid), NX.client.from('events').select('id,title,category,starts_at,location').eq('published', true).gte('starts_at', now).order('starts_at').limit(12)]);
    if (all.error) return missing(all.error) ? setup(host) : NX.errorState(host, events);
    const mine = new Set((reg.data || []).map((x) => x.event_id)); const rows = all.data || [];
    const pick = [...rows.filter((x) => mine.has(x.id)), ...rows.filter((x) => !mine.has(x.id))].slice(0, 4);
    if (!pick.length) return NX.state(host, { icon: 'calendar', title: 'No upcoming events', text: 'New events will show up here.' });
    NX.done(host); host.innerHTML = pick.map((x) => { const d = new Date(x.starts_at); return `<a class="list-item" href="events.html"><div class="datebox"><b>${d.getDate()}</b><span>${d.toLocaleString('en', { month: 'short' })}</span></div><div class="grow"><strong>${esc(x.title)}</strong><span class="xs muted">${NX.fmtTime(x.starts_at)}${x.location ? ' · ' + esc(x.location) : ''}</span></div>${mine.has(x.id) ? '<span class="badge b-mint">Registered</span>' : `<span class="badge b-pink">${esc(x.category)}</span>`}</a>`; }).join('');
  }
  async function notices() {
    const host = $('dNotices'); NX.skeleton(host, 3, 'sk-row');
    const { data, error } = await NX.client.from('notices').select('id,title,category,priority,expiry_date,created_at').eq('published', true).order('created_at', { ascending: false }).limit(8);
    if (error) return NX.errorState(host, notices); const today = NX.todayISO(); const rows = (data || []).filter((n) => !n.expiry_date || n.expiry_date >= today).slice(0, 4);
    if (!rows.length) return NX.state(host, { icon: 'megaphone', title: 'No announcements' });
    NX.done(host); host.innerHTML = rows.map((n) => `<a class="list-item" href="notices.html"><span class="tile-ico orange">${NX.icon('megaphone')}</span><div class="grow"><strong>${esc(n.title)}</strong><span class="xs muted">${NX.timeAgo(n.created_at)}</span></div><span class="badge b-orange">${esc(n.category || 'Notice')}</span></a>`).join('');
  }

  /* ---- Pomodoro (timestamp based; survives reload and background tabs) ---- */
  const DUR = { focus: 25, short: 5, long: 15 }; const KEY = 'nx-timer';
  const T = NX.store.get(KEY, null) || { mode: 'focus', remaining: DUR.focus * 60000, endsAt: null, logged: false };
  let tick;
  const save = () => NX.store.set(KEY, T);
  const left = () => (T.endsAt ? Math.max(0, T.endsAt - Date.now()) : T.remaining);
  function drawTimer() {
    const ms = left(); const s = Math.ceil(ms / 1000); const txt = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    $('tFace').textContent = txt; $('tBar').style.width = `${100 - (ms / (DUR[T.mode] * 60000)) * 100}%`;
    document.title = T.endsAt ? `${txt} · ${T.mode === 'focus' ? 'Focus' : 'Break'} | Raisoni Nexus` : 'My dashboard | Raisoni Nexus';
    $('tStart').lastElementChild.textContent = T.endsAt ? 'Pause' : 'Start'; $('tStart').firstElementChild.querySelector('use').setAttribute('href', `${NX.ROOT}assets/icons/sprite.svg#i-${T.endsAt ? 'pause' : 'play'}`);
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === T.mode)));
  }
  async function finish() {
    clearInterval(tick); tick = null; const wasFocus = T.mode === 'focus'; T.endsAt = null;
    if (wasFocus && !T.logged) { T.logged = true; const { error } = await NX.client.from('focus_sessions').insert({ user_id: uid, minutes: DUR.focus }); if (error) NX.toast('Session finished, but it could not be saved.', 'error'); else { focusMin = (focusMin || 0) + DUR.focus; progress(); } }
    NX.toast(wasFocus ? 'Focus session complete — take a break!' : 'Break over. Ready for another round?');
    if ('Notification' in window && Notification.permission === 'granted') { try { new Notification(wasFocus ? 'Focus session complete' : 'Break over', { body: 'Raisoni Nexus' }); } catch { /* ignore */ } }
    T.mode = wasFocus ? 'short' : 'focus'; T.remaining = DUR[T.mode] * 60000; T.logged = false; save(); drawTimer(); $('tNote').textContent = '';
  }
  function run() { clearInterval(tick); tick = setInterval(() => { if (left() <= 0) finish(); else drawTimer(); }, 500); }
  function timer() {
    $('tStart').addEventListener('click', () => { if (T.endsAt) { T.remaining = left(); T.endsAt = null; clearInterval(tick); } else { T.endsAt = Date.now() + T.remaining; run(); } save(); drawTimer(); });
    $('tReset').addEventListener('click', () => { clearInterval(tick); T.endsAt = null; T.remaining = DUR[T.mode] * 60000; T.logged = false; save(); drawTimer(); });
    document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { clearInterval(tick); T.mode = b.dataset.mode; T.endsAt = null; T.remaining = DUR[T.mode] * 60000; T.logged = false; save(); drawTimer(); }));
    $('tNote').textContent = 'Completed focus sessions are saved to your weekly total.';
    if (T.endsAt) { if (left() <= 0) finish(); else run(); } drawTimer();
  }

  /* ---- boot ---- */
  NX.ready.then(async () => {
    if (!NX.client) return NX.state($('dWelcome'), { icon: 'alert', title: 'Dashboard unavailable', text: 'The platform is not connected to its database.', error: true });
    const s = await NX.requireAuth(); uid = s.user.id; profile = await NX.profile();
    if (!profile) return NX.errorState($('dWelcome'), () => location.reload(), 'Your profile could not be loaded.');
    const [b, sem] = await Promise.all([profile.branch_id ? NX.client.from('branches').select('name,short_name').eq('id', profile.branch_id).maybeSingle() : { data: null }, profile.semester_id ? NX.client.from('semesters').select('name').eq('id', profile.semester_id).maybeSingle() : { data: null }]);
    const hr = new Date().getHours(); const first = (profile.name || 'Student').split(' ')[0];
    $('dWelcome').innerHTML = `<div class="row" style="gap:18px;position:relative;z-index:1"><span class="avatar avatar-lg" style="background:rgba(255,255,255,.2)">${esc(NX.initials(profile.name))}</span><div style="flex:1;min-width:200px"><p style="margin:0">${hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'},</p><h2 style="margin:0 0 6px">${esc(first)}</h2><div class="chip-row">${b.data ? `<span class="chip" style="background:rgba(255,255,255,.2);color:#fff">${esc(b.data.short_name || b.data.name)}</span>` : ''}${sem.data ? `<span class="chip" style="background:rgba(255,255,255,.2);color:#fff">${esc(sem.data.name)}</span>` : ''}</div>${!b.data || !sem.data ? '<p class="small" style="margin:10px 0 0"><a href="settings.html" style="color:#fff;text-decoration:underline">Add your branch &amp; semester</a> for tailored recommendations.</p>' : ''}</div><a class="btn btn-white" href="profile.html">View profile</a></div>`;
    if (new URLSearchParams(location.search).get('welcome') === 'created') NX.toast('Welcome to Raisoni Nexus!');
    bindList('planList', 'study_tasks', '__tasks', drawPlanner); bindList('goalList', 'daily_goals', '__goals', drawGoals);
    bindForm('planForm', 'study_tasks', '__tasks', () => ({ due_date: $('planDue').value || null }), drawPlanner, 'planTitle');
    bindForm('goalForm', 'daily_goals', '__goals', () => ({ goal_date: NX.todayISO() }), drawGoals, 'goalTitle');
    window.__tasks = []; window.__goals = []; timer();
    [planner, goals, loadFocus, stats, recent, saved, recommended, events, notices].forEach((f) => f().catch((e) => console.error(f.name, e)));
  });
})();
