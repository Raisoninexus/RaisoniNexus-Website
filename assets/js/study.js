/* Study Hub views: hub (+category pages +search), branches, branch, semester, subject, resource detail. */
(function () {
  const NX = window.NX; const { esc } = NX; const R = NX.res;
  const root = document.querySelector('[data-view]'); if (!root) return;
  const view = root.dataset.view; const $ = (id) => document.getElementById(id);
  const slug = (v) => String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const find = (rows, key) => key && (rows.find((r) => String(r.id) === key) || rows.find((r) => String(r.number) === key) || rows.find((r) => slug(r.name) === slug(key)) || rows.find((r) => slug(r.short_name) === slug(key)));
  const params = new URLSearchParams(location.search);
  const run = async (fn) => { if (!NX.client) { NX.state($('viewList') || $('hubList'), { icon: 'alert', title: 'Live data is unavailable', text: 'The platform is not connected to its database.', error: true }); return; } await NX.ready; fn(); };

  /* ================= hub ================= */
  function hub() {
    const lockedType = root.dataset.type || '';
    const list = $('hubList'); const more = $('hubMore'); const count = $('hubCount');
    const F = { q: '', type: lockedType, branch: '', semester: '', subject: '', unit: '', year: '', sort: 'newest', saved: false };
    let page = 0; let total = 0; let req = 0; let tax;
    const els = { q: $('fQ'), type: $('fType'), branch: $('fBranch'), semester: $('fSem'), subject: $('fSub'), unit: $('fUnit'), year: $('fYear'), sort: $('fSort'), saved: $('fSaved') };

    function fillSubjects() {
      const prev = F.subject; els.subject.replaceChildren(new Option('All subjects', ''));
      tax.subjects.filter((s) => (!F.branch || s.branch_id === F.branch) && (!F.semester || s.semester_id === F.semester)).forEach((s) => els.subject.add(new Option(s.name + (s.subject_code ? ` (${s.subject_code})` : ''), s.id)));
      F.subject = [...els.subject.options].some((o) => o.value === prev) ? prev : ''; els.subject.value = F.subject;
    }
    function sync() {
      const p = new URLSearchParams();
      Object.entries(F).forEach(([k, v]) => { if (v && !(k === 'sort' && v === 'newest') && !(k === 'type' && lockedType)) p.set(k, v === true ? '1' : v); });
      history.replaceState({}, '', `${location.pathname}${p.toString() ? '?' + p : ''}`);
    }
    async function load(reset = true) {
      const id = ++req; if (reset) { page = 0; NX.skeleton(list, 6); }
      more.disabled = true;
      try {
        let ids = null;
        if (F.saved) ids = [...await R.saved()];
        const r = await R.fetch({ ...F, ids, page });
        if (id !== req) return;
        total = r.total; await R.render(list, r.items, { append: !reset });
        page += 1; const shown = list.querySelectorAll('.res-card').length;
        count.innerHTML = total ? `Showing <b>${shown}</b> of <b>${total}</b> ${total === 1 ? 'resource' : 'resources'}` : '0 resources found';
        more.hidden = shown >= total;
        if (reset && root.dataset.search && F.q) $('searchLead').textContent = `Results for “${F.q}”`;
      } catch (e) { if (id !== req) return; console.error(e); if (reset) NX.errorState(list, () => load(true)); count.textContent = 'Loading failed.'; more.hidden = true; }
      finally { more.disabled = false; }
    }
    const change = () => { sync(); load(true); };
    async function init() {
      try { tax = await R.taxonomy(); } catch (e) { NX.errorState(list, init); count.textContent = ''; return; }
      tax.types.forEach((t) => els.type.add(new Option(t, t)));
      tax.branches.forEach((b) => els.branch.add(new Option(b.short_name || b.name, b.id)));
      tax.semesters.forEach((s) => els.semester.add(new Option(s.name, s.id)));
      tax.units.forEach((u) => els.unit.add(new Option(u, u))); tax.years.forEach((y) => els.year.add(new Option(y, y)));
      // initial state from URL (supports legacy name/slug links)
      F.q = params.get('q') || ''; if (!lockedType) F.type = params.get('type') || '';
      F.branch = find(tax.branches, params.get('branch'))?.id || ''; F.semester = find(tax.semesters, params.get('semester'))?.id || '';
      F.unit = params.get('unit') || ''; F.year = params.get('year') || ''; F.sort = ['popular', 'title'].includes(params.get('sort')) ? params.get('sort') : 'newest'; F.saved = params.get('saved') === '1';
      fillSubjects(); F.subject = [...els.subject.options].some((o) => o.value === params.get('subject')) ? params.get('subject') : '';
      Object.keys(els).forEach((k) => { if (k === 'saved') els.saved.checked = F.saved; else els[k].value = F[k]; });
      if (lockedType) $('fTypeWrap').hidden = true;
      Object.entries(els).forEach(([k, el]) => el.addEventListener(k === 'q' ? 'input' : 'change', k === 'q' ? NX.debounce(() => { F.q = el.value.trim(); change(); }, 350) : () => {
        F[k] = k === 'saved' ? el.checked : el.value;
        if (k === 'branch' || k === 'semester') fillSubjects();
        change();
      }));
      $('hubClear').addEventListener('click', () => { Object.assign(F, { q: '', type: lockedType, branch: '', semester: '', subject: '', unit: '', year: '', sort: 'newest', saved: false }); Object.keys(els).forEach((k) => { if (k === 'saved') els.saved.checked = false; else els[k].value = F[k]; }); fillSubjects(); change(); });
      more.addEventListener('click', () => load(false));
      $('hubToggle').addEventListener('click', (e) => { const b = $('hubFilters'); const c = b.dataset.collapsed === 'true'; b.dataset.collapsed = String(!c); e.currentTarget.setAttribute('aria-expanded', String(c)); e.currentTarget.lastChild.textContent = c ? 'Hide filters' : 'Show filters'; });
      if (matchMedia('(max-width:1080px)').matches) $('hubFilters').dataset.collapsed = 'true';
      list.addEventListener('nx-save', () => { if (F.saved) load(true); });
      const chips = $('typeChips');
      if (chips && !chips.hidden) chips.innerHTML = `<a class="chip chip-btn ${!lockedType ? 'active' : ''}" href="${NX.ROOT}resources.html">All</a>` + tax.types.map((t) => { const m = R.meta(t); return `<a class="chip chip-btn ${lockedType === t ? 'active' : ''}" href="${NX.ROOT}${m.page}">${esc(m.label)}</a>`; }).join('');
      load(true);
    }
    init();
  }

  /* ================= catalog views ================= */
  const cardLink = (href, title, desc, meta, ico = 'building', c = '') => `<a class="card card-hover" href="${href}" style="display:grid;gap:10px;color:inherit;text-decoration:none"><span class="tile-ico ${c}">${NX.icon(ico)}</span><h3 style="margin:0">${esc(title)}</h3>${desc ? `<p class="small" style="margin:0">${esc(desc).slice(0, 120)}</p>` : ''}<span class="xs muted">${esc(meta)}</span></a>`;
  const colors = ['', 'blue', 'orange', 'mint', 'pink'];

  async function branches() {
    const host = $('viewList'); NX.skeleton(host, 6, 'sk-card');
    try {
      const t = await R.taxonomy();
      const counts = await Promise.all(t.branches.map((b) => NX.client.from('resources').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('branch_id', b.id)));
      if (!t.branches.length) return NX.state(host, { icon: 'building', title: 'No branches available yet' });
      NX.done(host);
      host.innerHTML = t.branches.map((b, i) => cardLink(`branch.html?id=${encodeURIComponent(b.id)}`, b.name, b.description, `${counts[i].count ?? 0} resources · ${t.subjects.filter((s) => s.branch_id === b.id).length} subjects`, 'building', colors[i % 5])).join('');
    } catch { NX.errorState(host, branches); }
  }
  async function branch() {
    const host = $('viewList'); NX.skeleton(host, 8, 'sk-card');
    try {
      const t = await R.taxonomy(); const b = find(t.branches, params.get('id'));
      if (!b) return NX.state(host, { icon: 'search', title: 'Branch not found', action: { label: 'See all branches', href: 'branches.html' } });
      document.title = `${b.name} | Raisoni Nexus`; $('viewTitle').textContent = b.name; $('crumbName').textContent = b.short_name || b.name; $('viewLead').textContent = b.description || 'Choose a semester to see its subjects and materials.';
      $('viewAll').href = `resources.html?branch=${encodeURIComponent(b.id)}`;
      NX.done(host);
      host.innerHTML = t.semesters.map((s, i) => { const n = t.subjects.filter((x) => x.branch_id === b.id && x.semester_id === s.id).length; return cardLink(`semester.html?id=${encodeURIComponent(s.id)}&branch=${encodeURIComponent(b.id)}`, s.name, '', `${n} ${n === 1 ? 'subject' : 'subjects'}`, 'calendar', colors[i % 5]); }).join('');
    } catch { NX.errorState(host, branch); }
  }
  async function semester() {
    const host = $('viewList'); NX.skeleton(host, 6, 'sk-card');
    try {
      const t = await R.taxonomy(); const s = find(t.semesters, params.get('id')); const b = find(t.branches, params.get('branch')) || t.branches[0];
      if (!s || !b) return NX.state(host, { icon: 'search', title: 'Semester not found', action: { label: 'Browse branches', href: 'branches.html' } });
      document.title = `${s.name} · ${b.short_name || b.name} | Raisoni Nexus`; $('viewTitle').textContent = `${s.name} — ${b.short_name || b.name}`; $('crumbName').textContent = s.name;
      $('crumbBranch').textContent = b.short_name || b.name; $('crumbBranch').href = `branch.html?id=${encodeURIComponent(b.id)}`; $('viewLead').textContent = 'Subjects for this semester. Open one for unit-wise materials.';
      $('branchChips').innerHTML = t.branches.map((x) => `<a class="chip chip-btn ${x.id === b.id ? 'active' : ''}" href="semester.html?id=${encodeURIComponent(s.id)}&branch=${encodeURIComponent(x.id)}">${esc(x.short_name || x.name)}</a>`).join('');
      const subs = t.subjects.filter((x) => x.branch_id === b.id && x.semester_id === s.id);
      if (!subs.length) NX.state(host, { icon: 'layers', title: 'No subjects added yet', text: 'Subjects for this semester have not been published.' });
      else { NX.done(host); host.innerHTML = subs.map((x, i) => cardLink(`subject.html?id=${encodeURIComponent(x.id)}`, x.name, '', x.subject_code || 'Subject', 'book', colors[i % 5])).join(''); }
      const rr = $('semRes'); rr.innerHTML = `<h3>Latest materials</h3><div class="res-grid" id="semGrid"></div>`; const g = $('semGrid'); NX.skeleton(g, 3);
      const r = await R.fetch({ branch: b.id, semester: s.id, size: 6 }); await R.render(g, r.items, { empty: { icon: 'book', title: 'No materials yet', text: 'Nothing has been published for this semester.' } });
    } catch { NX.errorState(host, semester); }
  }
  async function subject() {
    const host = $('viewList'); NX.skeleton(host, 3, 'sk-row');
    try {
      const t = await R.taxonomy(); const s = find(t.subjects, params.get('id'));
      if (!s) return NX.state(host, { icon: 'search', title: 'Subject not found', action: { label: 'Browse branches', href: 'branches.html' } });
      const b = t.branches.find((x) => x.id === s.branch_id); const sem = t.semesters.find((x) => x.id === s.semester_id);
      document.title = `${s.name} | Raisoni Nexus`; $('viewTitle').textContent = s.name; $('crumbName').textContent = s.name;
      if (b) { $('crumbBranch').textContent = b.short_name || b.name; $('crumbBranch').href = `branch.html?id=${encodeURIComponent(b.id)}`; }
      $('viewMeta').innerHTML = [b?.short_name || b?.name, sem?.name, s.subject_code].filter(Boolean).map((x) => `<span class="chip">${esc(x)}</span>`).join('');
      const r = await R.fetch({ subject: s.id, size: 100, sort: 'title' });
      const types = [...new Set(r.items.map((i) => i.type))]; let cur = '';
      const tabs = $('subTabs'); const draw = async () => {
        tabs.innerHTML = ['', ...types].map((x) => `<button class="tab" role="tab" data-t="${esc(x)}" aria-selected="${x === cur}">${esc(x || `All (${r.items.length})`)}</button>`).join('');
        const items = r.items.filter((i) => !cur || i.type === cur);
        if (!items.length) return NX.state(host, { icon: 'book', title: 'No materials for this subject yet', text: 'You can request material from the team.', action: { label: 'Request material', href: 'contact.html#request' } });
        const groups = new Map(); items.forEach((i) => { const k = i.unit || 'General'; (groups.get(k) || groups.set(k, []).get(k)).push(i); });
        const keys = [...groups.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        host.innerHTML = keys.map((k, n) => `<div class="unit-group"><span class="tile-ico ${colors[n % 5]}">${NX.icon('layers')}</span><h3>${esc(k)}</h3><span class="badge b-gray">${groups.get(k).length}</span></div><div class="res-grid" data-g="${n}"></div>`).join('');
        for (let n = 0; n < keys.length; n++) await R.render(host.querySelector(`[data-g="${n}"]`), groups.get(keys[n]));
        if (r.total > r.items.length) host.insertAdjacentHTML('beforeend', `<p class="small muted center" style="margin-top:18px">Showing the first ${r.items.length} of ${r.total}. <a href="resources.html?subject=${encodeURIComponent(s.id)}">See all in Study Hub</a></p>`);
      };
      tabs.addEventListener('click', (e) => { const b2 = e.target.closest('[data-t]'); if (b2) { cur = b2.dataset.t; draw(); } });
      draw();
    } catch { NX.errorState(host, subject); }
  }
  async function detail() {
    const host = $('viewList'); NX.skeleton(host, 1, 'sk-card');
    try {
      const it = await R.one(params.get('id') || '');
      if (!it) return NX.state(host, { icon: 'search', title: 'Resource not found', text: 'It may have been unpublished.', action: { label: 'Back to Study Hub', href: 'resources.html' } });
      document.title = `${it.title} | Raisoni Nexus`; $('crumbName').textContent = it.title; NX.done(host);
      const s = await NX.session(); const set = await R.saved().catch(() => new Set()); const m = R.meta(it.type);
      host.innerHTML = `<div class="card card-pad-lg"><div class="row" style="align-items:start;gap:18px"><span class="ftype ${esc(it.ext)}" style="width:64px;height:64px;border-radius:18px;font-size:.9rem">${esc(it.ext.slice(0, 4).toUpperCase())}</span><div style="flex:1;min-width:240px"><div class="chip-row" style="margin-bottom:8px"><span class="badge ${m.c === 'purple' ? '' : 'b-' + m.c}">${esc(it.type)}</span>${it.year ? `<span class="badge b-gray">${esc(it.year)}</span>` : ''}</div><h1 style="font-size:clamp(1.6rem,2.4vw + .6rem,2.4rem)">${esc(it.title)}</h1>${it.description ? `<p>${esc(it.description)}</p>` : ''}</div></div>
        <div class="facts" style="margin:20px 0">${[['Branch', it.branch], ['Semester', it.semester], ['Subject', it.subject], ['Unit', it.unit], ['File', `${it.ext.toUpperCase()}${it.size ? ' · ' + NX.fmtBytes(it.size) : ''}`], ['Downloads', it.downloads], ['Added', NX.fmtDate(it.created)]].filter((x) => x[1] !== '' && x[1] != null).map(([k, v]) => `<div class="fact"><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
        ${it.tags.length ? `<div class="chip-row" style="margin-bottom:18px">${it.tags.map((x) => `<span class="chip">#${esc(x)}</span>`).join('')}</div>` : ''}
        <div class="row" id="dAct">${it.hasFile ? `<button class="btn btn-primary" data-d type="button">${NX.icon('download')}Download</button><button class="btn btn-secondary" data-p type="button">${NX.icon('eye')}Preview here</button>` : '<span class="muted">File not available</span>'}<button class="btn btn-secondary save-btn" data-s type="button" aria-pressed="${set.has(it.id)}">${NX.icon('bookmark')}Save</button><button class="btn btn-ghost" data-r type="button">${NX.icon('flag')}Report</button></div>
        ${s ? '' : `<p class="small" style="margin-top:14px;padding:12px 14px;background:var(--purple-50);border-radius:12px">${NX.icon('lock')} Sign in with your student account to preview or download. <a href="login.html?next=${encodeURIComponent('resource.html?id=' + it.id)}">Sign in</a></p>`}
        <div id="dFrame" style="margin-top:20px" hidden></div></div><div id="dRel"></div>`;
      const dl = host.querySelector('[data-d]'); dl?.addEventListener('click', () => R.download(it, dl));
      host.querySelector('[data-r]').addEventListener('click', () => R.report(it));
      host.querySelector('[data-s]').addEventListener('click', async (e) => { const b = e.currentTarget; try { b.disabled = true; const n = await R.toggleSave(it.id); b.setAttribute('aria-pressed', String(n)); NX.toast(n ? 'Saved to your library.' : 'Removed from saved.'); } catch (er) { NX.toast(er.message, 'error'); } finally { b.disabled = false; } });
      host.querySelector('[data-p]')?.addEventListener('click', async (e) => {
        const b = e.currentTarget; const fr = $('dFrame');
        try { b.disabled = true; const d = await R.signedUrl(it.id, 'preview'); R.recordView(it.id);
          if (it.ext === 'pdf') { fr.hidden = false; fr.innerHTML = `<iframe class="pdf-frame" title="Preview of ${esc(it.title)}" src="${esc(d.url)}" loading="lazy"></iframe>`; fr.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          else window.open(d.url, '_blank', 'noopener,noreferrer'); }
        catch (er) { if (er.code === 'auth') { NX.toast('Please sign in to preview study materials.', 'error'); setTimeout(() => location.assign(`login.html?next=${encodeURIComponent('resource.html?id=' + it.id)}`), 700); } else NX.toast(er.message, 'error'); }
        finally { b.disabled = false; }
      });
      if (it.subjectId) { const r = await R.fetch({ subject: it.subjectId, size: 4, sort: 'popular' }); const rel = r.items.filter((x) => x.id !== it.id).slice(0, 3); if (rel.length) { $('dRel').innerHTML = '<h3 style="margin:12px 0">More from this subject</h3><div class="res-grid" id="relGrid"></div>'; R.render($('relGrid'), rel); } }
    } catch { NX.errorState(host, detail); }
  }

  ({ hub, branches, branch, semester, subject, detail }[view] || (() => {}))();
})();
