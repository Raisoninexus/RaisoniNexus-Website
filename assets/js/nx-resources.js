/* Raisoni Nexus 2.0 — shared study-resource logic (queries, cards, save, preview, download, report).
   Preserves the existing security model: files are NEVER linked directly. Every preview/download goes through
   the `download-resource` Edge Function, which requires a valid session and returns a short-lived signed URL. */
(function () {
  'use strict';
  const NX = window.NX; const { esc, icon } = NX;
  const R = (NX.res = {});
  R.PAGE_SIZE = 12;
  R.DEFAULT_TYPES = ['Notes', 'PYQ', 'Question Bank', 'Assignment', 'Lab Manual', 'Syllabus'];
  R.TYPE_META = {
    Notes: { c: 'purple', i: 'file-text', page: 'notes.html', label: 'Notes' },
    PYQ: { c: 'blue', i: 'help', page: 'pyq.html', label: 'PYQs' },
    'Question Bank': { c: 'orange', i: 'layers', page: 'question-bank.html', label: 'Question banks' },
    Assignment: { c: 'pink', i: 'edit', page: 'assignments.html', label: 'Assignments' },
    'Lab Manual': { c: 'mint', i: 'flask', page: 'lab-manuals.html', label: 'Lab manuals' },
    Syllabus: { c: 'blue', i: 'list', page: 'syllabus.html', label: 'Syllabus' }
  };
  R.meta = (t) => R.TYPE_META[t] || { c: 'purple', i: 'file', page: `resources.html?type=${encodeURIComponent(t)}`, label: t };

  R.map = (row) => {
    const ext = ((row.file_type?.includes('/') ? row.file_name?.split('.').pop() : row.file_type) || row.file_name?.split('.').pop() || 'file').toLowerCase();
    return {
      id: row.id, title: row.title || 'Untitled resource', description: row.description || '',
      branch: row.branches?.name || '', branchId: row.branch_id || '', semester: row.semesters?.name || '', semesterId: row.semester_id || '',
      subject: row.subjects?.name || '', subjectId: row.subject_id || '', type: row.resource_type || 'Resource', year: row.academic_year || '',
      unit: row.unit || '', tags: Array.isArray(row.tags) ? row.tags : [], fileName: row.file_name || '', ext, hasFile: !!row.file_url,
      size: row.file_size || 0, downloads: row.download_count || 0, created: row.created_at || ''
    };
  };
  const COLS = 'id,title,description,branch_id,semester_id,subject_id,resource_type,academic_year,unit,file_url,file_name,file_type,file_size,download_count,created_at,tags,branches(name),semesters(name),subjects(name)';
  R.COLS = COLS;

  /* ----- taxonomy (cached per tab) ----- */
  let taxPromise;
  R.taxonomy = () => taxPromise || (taxPromise = (async () => {
    const c = NX.client;
    const [b, s, sub, types, meta] = await Promise.all([
      c.from('branches').select('id,name,short_name,description').eq('is_active', true).order('name'),
      c.from('semesters').select('id,name,number').order('number'),
      c.from('subjects').select('id,name,subject_code,branch_id,semester_id').eq('is_active', true).order('name'),
      c.from('platform_settings').select('value').eq('key', 'resource_types').maybeSingle(),
      c.from('resources').select('unit,academic_year').eq('status', 'published').limit(1000)
    ]);
    if (b.error) throw b.error;
    const custom = Array.isArray(types.data?.value?.types) ? types.data.value.types.filter((t) => typeof t === 'string' && t.trim()) : null;
    const rows = meta.data || [];
    return {
      branches: b.data || [], semesters: s.data || [], subjects: sub.data || [], types: custom?.length ? custom : R.DEFAULT_TYPES,
      units: [...new Set(rows.map((r) => r.unit).filter(Boolean))].sort((x, y) => x.localeCompare(y, undefined, { numeric: true })),
      years: [...new Set(rows.map((r) => r.academic_year).filter(Boolean))].sort().reverse()
    };
  })().catch((e) => { taxPromise = null; throw e; }));

  /* ----- queries ----- */
  const clean = (v) => String(v || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
  R.fetch = async ({ q = '', branch = '', semester = '', subject = '', type = '', unit = '', year = '', sort = 'newest', page = 0, size = R.PAGE_SIZE, ids = null } = {}) => {
    const c = NX.client; const term = clean(q);
    let query = c.from('resources').select(COLS, { count: 'exact' }).eq('status', 'published');
    if (branch) query = query.eq('branch_id', branch);
    if (semester) query = query.eq('semester_id', semester);
    if (subject) query = query.eq('subject_id', subject);
    if (type) query = query.eq('resource_type', type);
    if (unit) query = query.eq('unit', unit);
    if (year) query = query.eq('academic_year', year);
    if (ids) { if (!ids.length) return { items: [], total: 0 }; query = query.in('id', ids); }
    if (term) {
      const p = `%${term}%`;
      const [b, s, sub] = await Promise.all([
        c.from('branches').select('id').ilike('name', p).eq('is_active', true).limit(20),
        c.from('semesters').select('id').ilike('name', p).limit(20),
        c.from('subjects').select('id').ilike('name', p).eq('is_active', true).limit(40)
      ]);
      const f = [`title.ilike.${p}`, `description.ilike.${p}`];
      if (sub.data?.length) f.push(`subject_id.in.(${sub.data.map((x) => x.id).join(',')})`);
      if (b.data?.length) f.push(`branch_id.in.(${b.data.map((x) => x.id).join(',')})`);
      if (s.data?.length) f.push(`semester_id.in.(${s.data.map((x) => x.id).join(',')})`);
      query = query.or(f.join(','));
    }
    query = sort === 'popular' ? query.order('download_count', { ascending: false }) : sort === 'title' ? query.order('title', { ascending: true }) : query.order('created_at', { ascending: false });
    query = query.order('id', { ascending: true }).range(page * size, page * size + size - 1);
    const { data, error, count } = await NX.withTimeout(query);
    if (error) throw error;
    return { items: (data || []).map(R.map), total: count || 0 };
  };
  R.one = async (id) => {
    const { data, error } = await NX.client.from('resources').select(COLS).eq('id', id).eq('status', 'published').maybeSingle();
    if (error) throw error;
    return data ? R.map(data) : null;
  };

  /* ----- saved (bookmarks): DB when signed in, localStorage when not (legacy behaviour kept) ----- */
  let saved; let savedUser;
  R.saved = async () => {
    if (saved) return saved;
    const s = await NX.session();
    if (s) {
      savedUser = s.user.id;
      const { data, error } = await NX.client.from('bookmarks').select('resource_id').eq('user_id', savedUser);
      if (error) { console.error('Bookmarks unavailable:', error.message); saved = new Set(); saved.failed = true; return saved; }
      saved = new Set((data || []).map((r) => r.resource_id));
    } else {
      const arr = NX.store.get('raisoni-nexus-bookmarks', []);
      saved = new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    }
    return saved;
  };
  R.toggleSave = async (id) => {
    const set = await R.saved(); const was = set.has(id);
    if (savedUser) {
      const t = NX.client.from('bookmarks');
      const { error } = was ? await t.delete().eq('user_id', savedUser).eq('resource_id', id) : await t.insert({ user_id: savedUser, resource_id: id });
      if (error) throw error;
    } else {
      was ? set.delete(id) : set.add(id); NX.store.set('raisoni-nexus-bookmarks', [...set]);
    }
    was ? set.delete(id) : set.add(id);
    return !was;
  };

  /* ----- protected preview/download (signed URL via Edge Function) ----- */
  R.signedUrl = async (id, mode = 'download') => {
    const s = await NX.session();
    if (!s) { const err = new Error('Sign in to access this study material.'); err.code = 'auth'; throw err; }
    const { data, error } = await NX.client.functions.invoke('download-resource', { body: { resource_id: id, resourceId: id, mode } });
    if (error) {
      let msg = error.message;
      try { const b = await error.context?.json?.(); if (b?.error) msg = b.error; } catch { /* keep message */ }
      throw new Error(msg || 'This resource is not available right now.');
    }
    if (!data?.url) throw new Error('This resource is not available for download.');
    return data;
  };
  R.recordView = async (id) => {
    const s = await NX.session(); if (!s) return;
    const { error } = await NX.client.from('resource_views').insert({ user_id: s.user.id, resource_id: id });
    if (error) console.warn('View not recorded:', error.message);
  };
  const needLogin = () => { const next = location.pathname.split('/').pop() + location.search; location.assign(`${NX.ROOT}login.html?next=${encodeURIComponent(next)}`); };
  R.download = async (item, btn) => {
    try {
      btn && (btn.disabled = true);
      const d = await R.signedUrl(item.id, 'download');
      const fileName = d.fileName || item.fileName || item.title;
      let blobUrl = '';
      try {
        const response = await fetch(d.url, { credentials: 'omit' });
        if (!response.ok) throw new Error('Download request failed.');
        const blob = await response.blob();
        blobUrl = URL.createObjectURL(blob);
      } catch (fetchError) {
        console.warn('Blob download unavailable, opening storage URL:', fetchError);
      }
      const a = Object.assign(document.createElement('a'), {
        href: blobUrl || d.url,
        download: fileName
      });
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      NX.toast('Download started.');
    } catch (e) { e.code === 'auth' ? (NX.toast('Please sign in to download study materials.', 'error'), setTimeout(needLogin, 700)) : NX.toast(e.message, 'error'); }
    finally { btn && (btn.disabled = false); }
  };
  R.preview = async (item, btn) => {
    try {
      btn && (btn.disabled = true);
      const d = await R.signedUrl(item.id, 'preview');
      R.recordView(item.id);
      window.open(d.url, '_blank', 'noopener,noreferrer');
    } catch (e) { e.code === 'auth' ? (NX.toast('Please sign in to preview study materials.', 'error'), setTimeout(needLogin, 700)) : NX.toast(e.message, 'error'); }
    finally { btn && (btn.disabled = false); }
  };
  R.report = (item) => {
    const d = NX.dialog(`<div class="modal-head"><h3>Report this resource</h3></div><p class="small">${esc(item.title)}</p>
      <form id="rr"><div class="field"><label class="label" for="rrReason">What should we review?</label><textarea class="textarea" id="rrReason" minlength="3" maxlength="2000" required placeholder="Wrong file, outdated syllabus, broken PDF…"></textarea></div>
      <p class="form-msg" role="status" aria-live="polite"></p><div class="modal-foot"><button type="button" class="btn btn-secondary" data-no>Cancel</button><button class="btn btn-primary" type="submit">Submit report</button></div></form>`, { label: 'Report resource' });
    d.querySelector('[data-no]').addEventListener('click', () => d.close());
    d.querySelector('#rr').addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = d.querySelector('.form-msg'); const s = await NX.session();
      if (!s) { msg.className = 'form-msg err'; msg.textContent = 'Sign in before reporting a resource.'; return; }
      const { error } = await NX.client.from('resource_reports').insert({ resource_id: item.id, reporter_id: s.user.id, reason: d.querySelector('#rrReason').value.trim() });
      if (error) { msg.className = 'form-msg err'; msg.textContent = ['42P01', 'PGRST205'].includes(error.code) ? 'Reporting is unavailable until the latest database migration is applied.' : 'Could not submit your report. Try again.'; return; }
      d.close(); NX.toast('Thanks — your report was sent for review.');
    });
  };

  /* ----- card ----- */
  R.card = (it, savedSet = new Set()) => {
    const m = R.meta(it.type); const isSaved = savedSet.has(it.id);
    const el = document.createElement('article'); el.className = 'res-card'; el.dataset.id = it.id;
    el.innerHTML = `<div class="res-top"><span class="ftype ${esc(it.ext)}" aria-hidden="true">${esc(it.ext.slice(0, 4).toUpperCase())}</span><span class="badge b-${m.c === 'purple' ? '' : m.c}">${esc(it.type)}</span></div>
      <div><h3><a href="${NX.ROOT}resource.html?id=${encodeURIComponent(it.id)}" style="color:inherit">${esc(it.title)}</a></h3></div>
      ${it.description ? `<p>${esc(it.description)}</p>` : ''}
      <div class="chip-row">${[it.branch, it.semester, it.unit && `Unit ${String(it.unit).replace(/^unit\s*/i, '')}`].filter(Boolean).map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>
      <div class="res-meta"><span>${esc(it.subject || 'General')}</span><span>${NX.icon('download')} ${it.downloads}</span></div>
      <div class="res-actions">${it.hasFile ? `<button class="btn btn-secondary btn-sm" data-act="preview" type="button">${icon('eye')}Preview</button><button class="btn btn-primary btn-sm" data-act="download" type="button">${icon('download')}Download</button>` : '<span class="small muted">File not available</span>'}
      <button class="btn btn-secondary btn-sm save-btn" style="flex:0 0 auto" data-act="save" type="button" aria-pressed="${isSaved}" aria-label="${isSaved ? 'Remove from saved' : 'Save'}: ${esc(it.title)}">${icon('bookmark')}</button></div>`;
    return el;
  };
  R.bind = (container, items) => {
    if (container.dataset.bound) { container._items = items; return; }
    container.dataset.bound = '1'; container._items = items;
    container.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const id = b.closest('[data-id]')?.dataset.id; const it = container._items.find((x) => x.id === id); if (!it) return;
      if (b.dataset.act === 'download') R.download(it, b);
      else if (b.dataset.act === 'preview') R.preview(it, b);
      else if (b.dataset.act === 'save') {
        try { b.disabled = true; const now = await R.toggleSave(id); b.setAttribute('aria-pressed', String(now)); NX.toast(now ? 'Saved to your library.' : 'Removed from saved.'); container.dispatchEvent(new CustomEvent('nx-save', { detail: { id, saved: now } })); }
        catch (err) { NX.toast(err.message || 'Could not update saved resources.', 'error'); } finally { b.disabled = false; }
      }
    });
  };
  R.render = async (container, items, { append = false, empty } = {}) => {
    NX.done(container);
    const set = await R.saved().catch(() => new Set());
    if (!append) container.replaceChildren();
    if (!items.length && !append) {
      NX.state(container, empty || { icon: 'search', title: 'No resources found', text: 'Try different filters or request this material from the team.', action: { label: 'Request material', href: `${NX.ROOT}contact.html#request` } });
      return;
    }
    const frag = document.createDocumentFragment(); items.forEach((it) => frag.appendChild(R.card(it, set)));
    container.appendChild(frag);
    container._all = (append ? container._all || [] : []).concat(items);
    R.bind(container, container._all);
  };
})();
