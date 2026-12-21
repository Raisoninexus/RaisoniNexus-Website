(function () {
  const NX = window.NX; const { esc } = NX; const $ = (id) => document.getElementById(id);
  const CATS = ['General', 'Doubt', 'Peer Learning', 'Campus', 'Career', 'Showcase']; const SIZE = 10;
  let cat = ''; let page = 0; let uid = null; let admin = false; let items = []; let replyCount = {};
  const miss = (e) => ['42P01', 'PGRST205'].includes(e?.code);
  const post = (d) => `<article class="card post" data-id="${d.id}"><div class="post-head"><span class="avatar">${esc(NX.initials(d.author_name))}</span><div style="flex:1;min-width:0"><strong>${esc(d.author_name || 'Student')}</strong><div class="xs muted">${NX.timeAgo(d.created_at)}</div></div><span class="badge b-blue">${esc(d.category)}</span>${d.user_id === uid ? `<button class="icon-btn" style="width:34px;height:34px" data-delpost type="button" aria-label="Delete my post">${NX.icon('trash')}</button>` : ''}</div><h3 style="margin:0">${esc(d.title)}</h3><p class="post-body">${esc(d.body)}</p><div class="post-actions"><button class="btn btn-ghost btn-sm" data-toggle type="button" aria-expanded="false">${NX.icon('message')}<span>${replyCount[d.id] || 0} ${(replyCount[d.id] || 0) === 1 ? 'reply' : 'replies'}</span></button></div><div class="replies" hidden></div></article>`;
  const reply = (r) => `<div class="reply" data-rid="${r.id}"><span class="avatar" style="width:32px;height:32px;font-size:.75rem">${esc(NX.initials(r.author_name))}</span><div class="bubble"><div class="row row-between"><strong class="small">${esc(r.author_name || 'Student')} <span class="xs muted">· ${NX.timeAgo(r.created_at)}</span></strong>${r.user_id === uid ? `<button class="btn btn-ghost btn-sm" data-delreply type="button" aria-label="Delete my reply" style="height:28px">${NX.icon('trash')}</button>` : ''}</div><p>${esc(r.body)}</p></div></div>`;
  function cats() { $('cats').innerHTML = ['', ...CATS].map((c) => `<button class="chip chip-btn" type="button" data-cat="${c}" aria-pressed="${c === cat}">${c || 'All'}</button>`).join(''); }
  function composer() {
    $('composer').innerHTML = uid ? `<form class="card" id="cf" novalidate><div class="row" style="flex-wrap:nowrap"><input class="input" id="ct" placeholder="Start a discussion or ask a doubt…" maxlength="160" aria-label="Title" required><select class="select" id="cc" aria-label="Category" style="width:160px;flex:none">${CATS.map((c) => `<option>${c}</option>`).join('')}</select></div><label class="sr-only" for="cb">Details</label><textarea class="textarea" id="cb" maxlength="4000" placeholder="Add details…" style="margin-top:10px" required></textarea><p class="form-msg err" role="alert"></p><div class="row row-between"><span class="xs muted">Be kind. Posts are public to students.</span><button class="btn btn-primary btn-sm" type="submit">Post</button></div></form>` : `<div class="card row row-between"><div><strong>Join the conversation</strong><p class="small" style="margin:0">Sign in with your student account to post and reply.</p></div><a class="btn btn-primary btn-sm" href="login.html?next=community.html">Sign in</a></div>`;
    $('cf')?.addEventListener('submit', async (e) => { e.preventDefault(); const m = e.target.querySelector('.form-msg'); const title = $('ct').value.trim(); const body = $('cb').value.trim();
      if (title.length < 5) return (m.textContent = 'Title needs at least 5 characters.'); if (body.length < 5) return (m.textContent = 'Add a few details (5+ characters).'); m.textContent = '';
      const b = e.target.querySelector('[type=submit]'); b.disabled = true; const { error } = await NX.client.from('discussions').insert({ user_id: uid, title, body, category: $('cc').value, status: 'published' }); b.disabled = false;
      if (error) return (m.textContent = miss(error) ? 'Community needs the latest database update.' : 'Could not post. Try again.'); e.target.reset(); NX.toast('Posted!'); load(true); });
  }
  async function load(reset = true) {
    const host = $('list'); if (reset) { page = 0; items = []; NX.skeleton(host, 3, 'sk-card'); }
    let q = NX.client.from('discussions').select('id,user_id,author_name,title,body,category,created_at').eq('status', 'published').order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1); if (cat) q = q.eq('category', cat);
    const { data, error } = await q; if (error) return miss(error) ? NX.state(host, { icon: 'users', title: 'Community is coming soon', text: 'This feature is being set up.' }) : NX.errorState(host, () => load(true));
    const ids = (data || []).map((x) => x.id);
    if (ids.length) { const r = await NX.client.from('discussion_replies').select('discussion_id').in('discussion_id', ids).eq('status', 'published'); (r.data || []).forEach((x) => (replyCount[x.discussion_id] = (replyCount[x.discussion_id] || 0) + 1)); }
    items = items.concat(data || []); page += 1; $('more').hidden = (data || []).length < SIZE;
    if (!items.length) return NX.state(host, { icon: 'message', title: 'No discussions yet', text: cat ? `Nothing in ${cat} yet.` : 'Be the first to start one!' });
    NX.done(host); host.innerHTML = items.map(post).join('');
  }
  async function toggle(card, btn) {
    const box = card.querySelector('.replies'); const open = box.hidden; box.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (!open) return; box.innerHTML = '<div class="skeleton sk-row"></div>';
    const { data, error } = await NX.client.from('discussion_replies').select('id,user_id,author_name,body,created_at').eq('discussion_id', card.dataset.id).eq('status', 'published').order('created_at').limit(100);
    if (error) return (box.innerHTML = '<p class="small err form-msg">Could not load replies.</p>');
    box.innerHTML = (data || []).map(reply).join('') + (uid ? `<form class="row" style="flex-wrap:nowrap" data-rf><label class="sr-only" for="rb-${card.dataset.id}">Reply</label><input class="input" id="rb-${card.dataset.id}" placeholder="Write a reply…" maxlength="2000" required><button class="btn btn-primary btn-sm" type="submit">Reply</button></form>` : '<p class="small"><a href="login.html?next=community.html">Sign in</a> to reply.</p>');
  }
  document.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; cats(); return load(true); }
    if (e.target.closest('#more')) return load(false);
    const card = e.target.closest('.post'); if (!card) return; const id = card.dataset.id;
    const t = e.target.closest('[data-toggle]'); if (t) return toggle(card, t);
    if (e.target.closest('[data-delpost]')) { if (!await NX.confirm({ title: 'Delete your post?', text: 'Replies will be removed too.', confirmLabel: 'Delete', danger: true })) return; const { error } = await NX.client.from('discussions').delete().eq('id', id).eq('user_id', uid); if (error) return NX.toast('Could not delete.', 'error'); items = items.filter((x) => x.id !== id); card.remove(); NX.toast('Post deleted.'); }
    if (e.target.closest('[data-delreply]')) { const r = e.target.closest('[data-rid]'); const { error } = await NX.client.from('discussion_replies').delete().eq('id', r.dataset.rid).eq('user_id', uid); if (error) return NX.toast('Could not delete.', 'error'); r.remove(); replyCount[id] = Math.max(0, (replyCount[id] || 1) - 1); card.querySelector('[data-toggle] span').textContent = `${replyCount[id]} ${replyCount[id] === 1 ? 'reply' : 'replies'}`; }
  });
  document.addEventListener('submit', async (e) => { const f = e.target.closest('[data-rf]'); if (!f) return; e.preventDefault(); const card = f.closest('.post'); const id = card.dataset.id; const inp = f.querySelector('input'); const body = inp.value.trim(); if (body.length < 2) return; f.querySelector('button').disabled = true;
    const { data, error } = await NX.client.from('discussion_replies').insert({ discussion_id: id, user_id: uid, body, status: 'published' }).select('id,user_id,author_name,body,created_at').single(); f.querySelector('button').disabled = false;
    if (error) return NX.toast('Could not post your reply.', 'error'); f.insertAdjacentHTML('beforebegin', reply(data)); inp.value = ''; replyCount[id] = (replyCount[id] || 0) + 1; card.querySelector('[data-toggle] span').textContent = `${replyCount[id]} ${replyCount[id] === 1 ? 'reply' : 'replies'}`; });
  $('more').addEventListener('click', () => {});
  (async () => { await NX.ready; const host = $('list'); if (!NX.client) return NX.state(host, { icon: 'alert', title: 'Community is unavailable', error: true }); const s = await NX.session(); uid = s?.user.id || null; cats(); composer(); load(true); })();
})();
