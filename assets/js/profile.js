/* Student profile + settings. Uses real authenticated data only. */
(function () {
  const NX = window.NX; const { esc } = NX; const R = NX.res; const root = document.querySelector('[data-view]'); if (!root) return;
  const view = root.dataset.view; const $ = (id) => document.getElementById(id);
  const PREF = 'rn_profile_preferences';

  async function ctx() {
    const s = await NX.requireAuth(); const p = await NX.profile();
    if (!p) throw new Error('Your profile is unavailable.');
    const [b, sem] = await Promise.all([
      p.branch_id ? NX.client.from('branches').select('name,short_name').eq('id', p.branch_id).maybeSingle() : { data: null },
      p.semester_id ? NX.client.from('semesters').select('name').eq('id', p.semester_id).maybeSingle() : { data: null }
    ]);
    return { s, p, branch: b.data, sem: sem.data };
  }
  const cnt = (t, uid) => NX.client.from(t).select('id', { count: 'exact', head: true }).eq('user_id', uid);

  async function profile() {
    const head = $('pHead');
    try {
      const { s, p, branch, sem } = await ctx(); const prefs = s.user.user_metadata?.[PREF] || {};
      head.innerHTML = `<div class="row" style="gap:20px;align-items:center"><span class="avatar avatar-lg">${esc(NX.initials(p.name))}</span><div style="flex:1;min-width:200px"><h1 style="font-size:1.8rem;margin:0">${esc(p.name || 'Student')}</h1><p style="margin:4px 0">${esc(p.email || s.user.email)}</p><div class="chip-row">${branch ? `<span class="chip">${esc(branch.short_name || branch.name)}</span>` : ''}${sem ? `<span class="chip">${esc(sem.name)}</span>` : ''}<span class="chip">Member since ${NX.fmtDate(p.created_at, { month: 'short', year: 'numeric' })}</span></div>${prefs.bio ? `<p class="small" style="margin:10px 0 0">${esc(prefs.bio)}</p>` : ''}${!branch || !sem ? `<p class="small" style="margin:10px 0 0"><a href="settings.html">Add your branch and semester</a> to get personalised recommendations.</p>` : ''}</div><a class="btn btn-secondary" href="settings.html">${NX.icon('settings')}Edit profile</a></div>`;
      const uid = s.user.id;
      const [sv, vw, dl, vRows, dRows, bm] = await Promise.all([cnt('bookmarks', uid), cnt('resource_views', uid), cnt('downloads', uid),
        NX.client.from('resource_views').select('resource_id,viewed_at,resources(id,title,resource_type)').eq('user_id', uid).order('viewed_at', { ascending: false }).limit(30),
        NX.client.from('downloads').select('resource_id,downloaded_at,resources(id,title,resource_type)').eq('user_id', uid).order('downloaded_at', { ascending: false }).limit(8),
        NX.client.from('bookmarks').select('resource_id').eq('user_id', uid).order('created_at', { ascending: false }).limit(12)]);
      $('pStats').innerHTML = [['Saved', sv.count, 'bookmark', ''], ['Viewed', vw.count, 'eye', 'blue'], ['Downloaded', dl.count, 'download', 'mint']].map(([l, n, i, c]) => `<div class="card row" style="gap:14px"><span class="tile-ico ${c}">${NX.icon(i)}</span><div class="stat"><b>${n ?? '–'}</b><span>${l}</span></div></div>`).join('');
      // join manually (embedded select of resources needs FK relationship; fall back to a second query)
      const ids = (bm.data || []).map((x) => x.resource_id);
      const g = $('pSaved'); if (!ids.length) NX.state(g, { icon: 'bookmark', title: 'Nothing saved yet', text: 'Tap the bookmark on any resource to keep it here.', action: { label: 'Browse Study Hub', href: 'resources.html' } });
      else { const r = await R.fetch({ ids, size: 12 }); await R.render(g, r.items); g.addEventListener('nx-save', async () => { const set = await R.saved(); g.querySelectorAll('.res-card').forEach((c) => { if (!set.has(c.dataset.id)) c.remove(); }); if (!g.children.length) NX.state(g, { icon: 'bookmark', title: 'Nothing saved yet' }); }); }
      const seen = new Set(); const rows = (vRows.data || []).filter((x) => x.resources && !seen.has(x.resource_id) && seen.add(x.resource_id)).slice(0, 8);
      const list = (el, arr, key, empty) => { if (!arr.length) return NX.state(el, { icon: 'clock', title: empty }); el.innerHTML = arr.map((x) => `<a class="list-item" href="resource.html?id=${encodeURIComponent(x.resources.id)}"><span class="tile-ico">${NX.icon(R.meta(x.resources.resource_type).i)}</span><div class="grow"><strong>${esc(x.resources.title)}</strong><span class="xs muted">${esc(x.resources.resource_type)} · ${NX.timeAgo(x[key])}</span></div>${NX.icon('chevron-right')}</a>`).join(''); };
      list($('pViewed'), rows, 'viewed_at', 'No viewing history yet'); list($('pDownloads'), (dRows.data || []).filter((x) => x.resources), 'downloaded_at', 'No downloads yet');
      if (vRows.error?.code === '42P01' || vRows.error?.code === 'PGRST205') NX.state($('pViewed'), { icon: 'alert', title: 'History needs a database update', text: 'Apply the platform-features migration to enable viewing history.' });
    } catch (e) { console.error(e); NX.errorState(head, profile, e.message); }
  }

  async function settings() {
    const host = $('sBody');
    try {
      const { s, p } = await ctx(); const prefs = s.user.user_metadata?.[PREF] || {}; const t = await R.taxonomy();
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      host.innerHTML = `<form class="card card-pad-lg" id="fProf" novalidate><h3>Profile &amp; academics</h3><p class="small">Used for recommendations on your dashboard.</p>
        <div class="field"><label class="label" for="sName">Display name</label><input class="input" id="sName" required minlength="2" maxlength="60" value="${esc(p.name || '')}"></div>
        <div class="field"><label class="label" for="sEmail">Email</label><input class="input" id="sEmail" value="${esc(p.email || s.user.email)}" disabled></div>
        <div class="form-row"><div class="field"><label class="label" for="sBranch">Branch</label><select class="select" id="sBranch"><option value="">Not set</option>${t.branches.map((b) => `<option value="${b.id}" ${b.id === p.branch_id ? 'selected' : ''}>${esc(b.short_name || b.name)}</option>`).join('')}</select></div>
        <div class="field"><label class="label" for="sSem">Semester</label><select class="select" id="sSem"><option value="">Not set</option>${t.semesters.map((x) => `<option value="${x.id}" ${x.id === p.semester_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div></div>
        <div class="field"><label class="label" for="sBio">Bio</label><textarea class="textarea" id="sBio" maxlength="160" style="min-height:80px">${esc(prefs.bio || '')}</textarea><span class="help">Up to 160 characters.</span></div>
        <p class="form-msg" role="status" aria-live="polite"></p><button class="btn btn-primary" type="submit">Save changes</button></form>
      <div class="stack" style="--gap:16px"><div class="card card-pad-lg"><h3>Appearance</h3><div class="field"><label class="check"><input type="checkbox" id="sDark" ${dark ? 'checked' : ''}> Dark mode</label></div><label class="check"><input type="checkbox" id="sMotion" ${prefs.reduceMotion || localStorage.getItem('nx-reduce-motion') === '1' ? 'checked' : ''}> Reduce motion</label></div>
      <form class="card card-pad-lg" id="fPw" novalidate><h3>Security</h3><div class="field"><label class="label" for="sPw">New password</label><input class="input" id="sPw" type="password" minlength="8" autocomplete="new-password"></div><div class="field"><label class="label" for="sPw2">Confirm password</label><input class="input" id="sPw2" type="password" minlength="8" autocomplete="new-password"></div><p class="form-msg" role="status" aria-live="polite"></p><button class="btn btn-secondary" type="submit">Update password</button></form>
      <div class="card card-pad-lg"><h3>Account</h3><p class="small">Signed in as ${esc(s.user.email)}.</p><button class="btn btn-danger-ghost" type="button" data-signout>${NX.icon('log-out')}Sign out</button></div></div>`;
      const mm = (f, t2, c) => { const m = f.querySelector('.form-msg'); m.className = 'form-msg ' + c; m.textContent = t2; };
      $('fProf').addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target; const name = $('sName').value.trim(); if (name.length < 2) return mm(f, 'Enter a name with at least 2 characters.', 'err');
        const btn = f.querySelector('[type=submit]'); btn.disabled = true;
        const { error } = await NX.client.from('profiles').update({ name, branch_id: $('sBranch').value || null, semester_id: $('sSem').value || null }).eq('id', s.user.id);
        const { error: e2 } = await NX.client.auth.updateUser({ data: { [PREF]: { ...prefs, bio: $('sBio').value.trim().slice(0, 160), reduceMotion: $('sMotion').checked } } });
        btn.disabled = false; if (error || e2) return mm(f, (error || e2).message, 'err'); await NX.profile(true); mm(f, 'Saved.', 'ok'); NX.toast('Profile updated.'); });
      $('sDark').addEventListener('change', (e) => NX.setTheme(e.target.checked ? 'dark' : 'light'));
      $('sMotion').addEventListener('change', (e) => { try { localStorage.setItem('nx-reduce-motion', e.target.checked ? '1' : '0'); } catch {} document.documentElement.classList.toggle('reduce-motion', e.target.checked); });
      $('fPw').addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target; const a = $('sPw').value; if (a.length < 8) return mm(f, 'Use at least 8 characters.', 'err'); if (a !== $('sPw2').value) return mm(f, 'Passwords do not match.', 'err');
        const { error } = await NX.client.auth.updateUser({ password: a }); if (error) return mm(f, error.message, 'err'); f.reset(); mm(f, 'Password updated.', 'ok'); NX.toast('Password updated.'); });
    } catch (e) { console.error(e); NX.errorState(host, settings, e.message); }
  }
  NX.ready.then(() => (NX.client ? (view === 'profile' ? profile : settings)() : NX.state(root.firstElementChild, { icon: 'alert', title: 'Unavailable', error: true })));
})();
