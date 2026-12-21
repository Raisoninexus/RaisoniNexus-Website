(function () {
  const NX = window.NX; const { esc } = NX; const $ = (id) => document.getElementById(id);
  let pub = []; let mine = []; let likes = {}; let myLikes = new Set(); let uid = null; let view = 'all'; let tag = '';
  const miss = (e) => ['42P01', 'PGRST205'].includes(e?.code);
  const ST = { pending: ['b-orange', 'Awaiting approval'], published: ['b-mint', 'Published'], rejected: ['b-red', 'Not approved'] };
  function card(p, own) {
    const repo = NX.safeUrl(p.repo_url); const demo = NX.safeUrl(p.demo_url); const liked = myLikes.has(p.id);
    return `<article class="card proj-card" data-id="${p.id}"><div class="row row-between"><div class="row" style="gap:8px"><span class="avatar" style="width:30px;height:30px;font-size:.72rem">${esc(NX.initials(p.author_name))}</span><span class="small">${esc(p.author_name || 'Student')}</span></div>${own ? `<span class="badge ${ST[p.status][0]}">${ST[p.status][1]}</span>` : `<span class="xs muted">${NX.timeAgo(p.created_at)}</span>`}</div><h3>${esc(p.title)}</h3><p class="small" style="margin:0">${esc(p.summary)}</p>${(p.tags || []).length ? `<div class="chip-row">${p.tags.map((t) => `<span class="chip">#${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:auto">${repo ? `<a class="btn btn-secondary btn-sm" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">${NX.icon('code')}Code</a>` : ''}${demo ? `<a class="btn btn-secondary btn-sm" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">${NX.icon('external')}Demo</a>` : ''}
      ${own ? `<button class="btn btn-ghost btn-sm" data-edit type="button">${NX.icon('edit')}Edit</button><button class="btn btn-ghost btn-sm" data-del type="button" aria-label="Delete ${esc(p.title)}">${NX.icon('trash')}</button>` : `<button class="btn btn-secondary btn-sm save-btn" style="margin-left:auto" data-like type="button" aria-pressed="${liked}" aria-label="${liked ? 'Unlike' : 'Like'} ${esc(p.title)}">${NX.icon('heart')}<span>${likes[p.id] || 0}</span></button>`}</div>${own && p.status === 'rejected' ? '<p class="xs muted" style="margin:0">Edit and resubmit to send it for review again.</p>' : ''}</article>`;
  }
  function draw() {
    const host = $('list'); const q = $('pq').value.trim().toLowerCase();
    if (view === 'mine') {
      $('tags').innerHTML = '';
      if (!uid) return NX.state(host, { icon: 'lock', title: 'Sign in to see your submissions', action: { label: 'Sign in', href: 'login.html?next=projects.html' } });
      if (!mine.length) return NX.state(host, { icon: 'folder', title: 'No submissions yet', text: 'Share a project with the campus. A moderator reviews it before it appears.', action: { label: 'Submit a project', onClick: () => openForm() } });
      NX.done(host); host.innerHTML = mine.map((p) => card(p, true)).join(''); return;
    }
    const tags = [...new Set(pub.flatMap((p) => p.tags || []))].slice(0, 14);
    $('tags').innerHTML = tags.length ? ['', ...tags].map((t) => `<button class="chip chip-btn" data-t="${esc(t)}" aria-pressed="${t === tag}" type="button">${t ? '#' + esc(t) : 'All'}</button>`).join('') : '';
    const list = pub.filter((p) => (!tag || (p.tags || []).includes(tag)) && (!q || `${p.title} ${p.summary} ${p.author_name} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)));
    if (!list.length) return NX.state(host, { icon: 'folder', title: pub.length ? 'No projects match' : 'No projects showcased yet', text: pub.length ? 'Try another search or tag.' : 'Be the first to share what you have built.', action: { label: 'Submit a project', onClick: () => openForm() } });
    NX.done(host); host.innerHTML = list.map((p) => card(p, false)).join('');
  }
  function openForm(p) {
    if (!uid) { NX.toast('Please sign in to submit a project.', 'error'); return setTimeout(() => location.assign('login.html?next=projects.html'), 700); }
    const d = NX.dialog(`<div class="modal-head"><h3>${p ? 'Edit project' : 'Submit a project'}</h3></div><form id="pf" novalidate><div class="field"><label class="label" for="pt">Title</label><input class="input" id="pt" maxlength="120" required value="${esc(p?.title || '')}"></div><div class="field"><label class="label" for="ps">Summary</label><textarea class="textarea" id="ps" maxlength="600" required placeholder="What does it do and what did you use?">${esc(p?.summary || '')}</textarea></div><div class="field"><label class="label" for="pg">Tags</label><input class="input" id="pg" placeholder="AI, Python, IoT" value="${esc((p?.tags || []).join(', '))}"><span class="help">Comma separated, up to 6.</span></div><div class="form-row"><div class="field"><label class="label" for="pr">Repository URL</label><input class="input" id="pr" type="url" placeholder="https://github.com/…" value="${esc(p?.repo_url || '')}"></div><div class="field"><label class="label" for="pd">Demo URL</label><input class="input" id="pd" type="url" placeholder="https://…" value="${esc(p?.demo_url || '')}"></div></div><p class="small muted">Submissions are reviewed by a moderator before they appear in the showcase.</p><p class="form-msg err" role="alert"></p><div class="modal-foot"><button class="btn btn-secondary" type="button" data-no>Cancel</button><button class="btn btn-primary" type="submit">${p ? 'Save &amp; resubmit' : 'Submit for review'}</button></div></form>`, { label: 'Project form' });
    d.querySelector('[data-no]').onclick = () => d.close();
    d.querySelector('#pf').addEventListener('submit', async (e) => {
      e.preventDefault(); const m = d.querySelector('.form-msg'); const g = (id) => d.querySelector('#' + id).value.trim();
      const row = { title: g('pt'), summary: g('ps'), tags: g('pg').split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean).slice(0, 6), repo_url: g('pr') || null, demo_url: g('pd') || null };
      if (row.title.length < 3) return (m.textContent = 'Give your project a title (3+ characters).'); if (row.summary.length < 10) return (m.textContent = 'Write a short summary (10+ characters).');
      if ((row.repo_url && !NX.safeUrl(row.repo_url)) || (row.demo_url && !NX.safeUrl(row.demo_url))) return (m.textContent = 'Links must start with http:// or https://.');
      const b = e.target.querySelector('[type=submit]'); b.disabled = true;
      const { error } = p ? await NX.client.from('projects').update({ ...row, status: 'pending' }).eq('id', p.id) : await NX.client.from('projects').insert({ ...row, user_id: uid, status: 'pending' });
      b.disabled = false; if (error) return (m.textContent = miss(error) ? 'Projects need the latest database update.' : 'Could not save your project. Try again.');
      d.close(); NX.toast(p ? 'Updated and sent for review.' : 'Submitted! A moderator will review it soon.'); view = 'mine'; document.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.v === 'mine'))); load();
    });
  }
  async function load() {
    const host = $('list'); NX.skeleton(host, 6, 'sk-card'); await NX.ready;
    if (!NX.client) return NX.state(host, { icon: 'alert', title: 'Projects are unavailable', error: true });
    const s = await NX.session(); uid = s?.user.id || null; $('headAction').innerHTML = '<button class="btn btn-primary" id="submitBtn" type="button">Submit a project</button>'; $('submitBtn').onclick = () => openForm();
    const [a, l, ml, mp] = await Promise.all([NX.client.from('projects').select('id,user_id,author_name,title,summary,tags,repo_url,demo_url,status,created_at').eq('status', 'published').order('created_at', { ascending: false }).limit(100), NX.client.rpc('project_like_counts'),
      uid ? NX.client.from('project_likes').select('project_id').eq('user_id', uid) : { data: [] }, uid ? NX.client.from('projects').select('id,user_id,author_name,title,summary,tags,repo_url,demo_url,status,created_at').eq('user_id', uid).order('created_at', { ascending: false }) : { data: [] }]);
    if (a.error) return miss(a.error) ? NX.state(host, { icon: 'folder', title: 'Projects are coming soon', text: 'This feature is being set up.' }) : NX.errorState(host, load);
    pub = a.data || []; likes = Object.fromEntries((l.data || []).map((x) => [x.project_id, Number(x.likes)])); myLikes = new Set((ml.data || []).map((x) => x.project_id)); mine = mp.data || []; draw();
  }
  document.addEventListener('click', async (e) => {
    const v = e.target.closest('[data-v]'); if (v) { view = v.dataset.v; document.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-selected', String(b === v))); return draw(); }
    const t = e.target.closest('[data-t]'); if (t) { tag = t.dataset.t; return draw(); }
    const c = e.target.closest('[data-id]'); const id = c?.dataset.id;
    if (e.target.closest('[data-like]')) { if (!uid) { NX.toast('Sign in to like projects.', 'error'); return; } const was = myLikes.has(id); const tb = NX.client.from('project_likes');
      const { error } = was ? await tb.delete().eq('project_id', id).eq('user_id', uid) : await tb.insert({ project_id: id, user_id: uid }); if (error) return NX.toast('Could not update your like.', 'error'); was ? myLikes.delete(id) : myLikes.add(id); likes[id] = Math.max(0, (likes[id] || 0) + (was ? -1 : 1)); draw(); }
    if (e.target.closest('[data-edit]')) openForm(mine.find((x) => x.id === id));
    if (e.target.closest('[data-del]')) { if (!await NX.confirm({ title: 'Delete this project?', text: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) return; const { error } = await NX.client.from('projects').delete().eq('id', id).eq('user_id', uid); if (error) return NX.toast('Could not delete.', 'error'); mine = mine.filter((x) => x.id !== id); pub = pub.filter((x) => x.id !== id); NX.toast('Project deleted.'); draw(); }
  });
  $('pq').addEventListener('input', NX.debounce(() => { if (view === 'all') draw(); }, 200));
  load();
})();
