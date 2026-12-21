/* Admin CRUD for events and opportunities (page chosen by [data-kind] on the panel). */
document.addEventListener('DOMContentLoaded', async () => {
  const panel = document.querySelector('[data-kind]');
  if (!panel) return;
  const kind = panel.dataset.kind;
  const profile = await AK.ready(); if (!profile) return;
  AK.hideWrite(profile);
  const writable = AK.canWrite(profile);
  const body = document.getElementById('itemsBody');
  const cfg = {
    events: {
      label: 'event', cols: 6, order: ['starts_at', true],
      fields: [
        ['title', 'Title', 'text', { req: 1, max: 160 }], ['category', 'Category', ['Workshop', 'Hackathon', 'Seminar', 'Cultural', 'Sports', 'Campus', 'Placement']],
        ['location', 'Location', 'text', { max: 200 }], ['capacity', 'Capacity (blank = unlimited)', 'number'],
        ['starts_at', 'Starts', 'datetime-local', { req: 1 }], ['ends_at', 'Ends', 'datetime-local'],
        ['description', 'Description', 'textarea', { max: 4000 }], ['registration_open', 'Registration open', 'check'], ['published', 'Published', 'check']
      ],
      row: (r, regs) => [r.title, r.category, new Date(r.starts_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }), r.capacity ? `${regs[r.id] || 0} / ${r.capacity}` : String(regs[r.id] || 0)],
      isPast: (r) => new Date(r.ends_at || r.starts_at) < new Date()
    },
    opportunities: {
      label: 'opportunity', cols: 6, order: ['created_at', false],
      fields: [
        ['title', 'Title', 'text', { req: 1, max: 160 }], ['organization', 'Organisation', 'text', { max: 160 }],
        ['kind', 'Type', ['Internship', 'Hackathon', 'Competition', 'Job', 'Career Resource']], ['mode', 'Mode', ['', 'Remote', 'On-site', 'Hybrid']],
        ['location', 'Location', 'text', { max: 160 }], ['deadline', 'Deadline', 'date'], ['apply_url', 'Apply link (https://…)', 'url'],
        ['description', 'Description', 'textarea', { max: 4000 }], ['published', 'Published', 'check']
      ],
      row: (r) => [`${r.title}${r.organization ? ' · ' + r.organization : ''}`, r.kind, r.deadline || '—', r.mode || '—'],
      isPast: (r) => !!r.deadline && new Date(r.deadline + 'T23:59:59') < new Date()
    }
  }[kind];
  let rows = [], regs = {};
  const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

  async function load() {
    AK.msgRow(body, 'Loading…', cfg.cols);
    const { data, error } = await NX.client.from(kind).select('*').order(cfg.order[0], { ascending: cfg.order[1] });
    if (error) {
      const host = panel.querySelector('.table-wrap');
      if (AK.isMissingTable(error)) AK.migrationState(host, kind === 'events' ? 'Events' : 'Opportunities'); else NX.state(host, { icon: 'alert', title: 'Could not load', text: error.message, error: true, action: { label: 'Retry', onClick: () => location.reload() } });
      return;
    }
    rows = data || [];
    if (kind === 'events') { const r = await NX.client.rpc('event_registration_counts'); regs = Object.fromEntries((r.data || []).map((x) => [x.event_id, Number(x.registrations)])); }
    render();
  }
  function render() {
    const q = document.getElementById('itemSearch').value.trim().toLowerCase(), f = document.getElementById('itemFilter').value;
    const list = rows.filter((r) => (!q || `${r.title} ${r.organization || ''} ${r.location || ''}`.toLowerCase().includes(q))
      && (!f || (f === 'published' ? r.published : f === 'draft' ? !r.published : f === 'upcoming' ? !cfg.isPast(r) : cfg.isPast(r))));
    if (!list.length) { AK.msgRow(body, rows.length ? 'Nothing matches these filters.' : `No ${kind} yet. Create the first one.`, cfg.cols); return; }
    body.replaceChildren(...list.map((r) => {
      const tr = document.createElement('tr');
      cfg.row(r, regs).forEach((c) => tr.appendChild(AK.td(c)));
      const st = document.createElement('td'); st.innerHTML = r.published ? AK.badge('Published', 'status-published') : AK.badge('Draft', 'status-draft'); tr.appendChild(st);
      const act = document.createElement('td');
      if (writable) {
        const mk = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.addEventListener('click', fn); act.appendChild(b); };
        mk('Edit', 'secondary-btn', () => edit(r));
        mk(r.published ? 'Unpublish' : 'Publish', 'secondary-btn', () => save(r, { published: !r.published }, r.published ? 'unpublish' : 'publish'));
        if (kind === 'events') mk('Registrants', 'secondary-btn', () => exportRegs(r));
        mk('Delete', 'danger-btn', () => remove(r));
      } else act.textContent = 'Read only';
      tr.appendChild(act); return tr;
    }));
  }
  async function save(row, patch, verb) {
    const q = row ? NX.client.from(kind).update(patch).eq('id', row.id).select().single() : NX.client.from(kind).insert({ ...patch, created_by: profile.id }).select().single();
    const { data, error } = await q;
    if (error) { NX.toast(error.message || 'Save failed', 'error'); return false; }
    NX.toast(row ? `${cfg.label} updated.` : `${cfg.label} created.`);
    AK.audit(`${kind}.${verb || (row ? 'update' : 'create')}`, kind, data?.id || row?.id, { title: data?.title || row?.title });
    await load(); return true;
  }
  async function remove(r) {
    const ok = await NX.confirm({ title: `Delete “${r.title}”?`, text: kind === 'events' ? 'Registrations for this event are removed too. This cannot be undone.' : 'This cannot be undone.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const { error } = await NX.client.from(kind).delete().eq('id', r.id);
    if (error) { NX.toast(error.message, 'error'); return; }
    NX.toast('Deleted.'); AK.audit(`${kind}.delete`, kind, r.id, { title: r.title }); load();
  }
  async function exportRegs(ev) {
    const { data, error } = await NX.client.from('event_registrations').select('created_at, profiles(name, email)').eq('event_id', ev.id);
    if (error) { NX.toast(error.message, 'error'); return; }
    if (!data?.length) { NX.toast('No registrations yet.', 'error'); return; }
    downloadCsv(`registrants-${ev.title.replace(/[^\w]+/g, '-').toLowerCase()}.csv`, [['Name', 'Email', 'Registered at'], ...data.map((x) => [x.profiles?.name, x.profiles?.email, x.created_at])]);
    AK.audit('events.export_registrants', 'events', ev.id, { count: data.length });
  }
  function edit(row) {
    const val = (k) => (row ? row[k] : null);
    const inputs = cfg.fields.map(([k, label, type, o = {}]) => {
      const id = `f_${k}`;
      if (Array.isArray(type)) return `<div><label for="${id}">${label}</label><select class="select" id="${id}" name="${k}">${type.map((t) => `<option ${val(k) === t ? 'selected' : ''} value="${NX.esc(t)}">${NX.esc(t || '—')}</option>`).join('')}</select></div>`;
      if (type === 'check') return `<div class="full"><label><input type="checkbox" id="${id}" name="${k}" ${(row ? val(k) : k === 'registration_open') ? 'checked' : ''}> ${label}</label></div>`;
      if (type === 'textarea') return `<div class="full"><label for="${id}">${label}</label><textarea id="${id}" name="${k}" maxlength="${o.max || 4000}">${NX.esc(val(k) || '')}</textarea></div>`;
      let v = val(k) ?? ''; if (type === 'datetime-local') v = toLocalInput(v);
      return `<div><label for="${id}">${label}</label><input class="input" id="${id}" name="${k}" type="${type}" value="${NX.esc(v)}" ${o.req ? 'required' : ''} ${o.max ? `maxlength="${o.max}"` : ''} ${type === 'number' ? 'min="1"' : ''}></div>`;
    }).join('');
    const d = NX.dialog(`<div class="modal-head"><h3>${row ? 'Edit' : 'New'} ${cfg.label}</h3></div><form id="itemForm"><div class="form-grid">${inputs}</div><div class="modal-foot" style="margin-top:16px"><button class="secondary-btn" type="button" data-no>Cancel</button><button class="primary-btn" type="submit">Save</button></div></form>`, { label: `${row ? 'Edit' : 'New'} ${cfg.label}` });
    d.querySelector('[data-no]').addEventListener('click', () => d.close());
    d.querySelector('#itemForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), patch = {};
      for (const [k, , type] of cfg.fields) {
        if (type === 'check') { patch[k] = e.target.elements[k].checked; continue; }
        let v = (fd.get(k) ?? '').toString().trim();
        if (type === 'number') v = v ? parseInt(v, 10) : null;
        else if (type === 'datetime-local') v = v ? new Date(v).toISOString() : null;
        else if (v === '') v = null;
        patch[k] = v;
      }
      if (patch.apply_url && !/^https?:\/\//i.test(patch.apply_url)) { NX.toast('Apply link must start with http:// or https://', 'error'); return; }
      if (patch.ends_at && patch.starts_at && patch.ends_at < patch.starts_at) { NX.toast('End must be after the start.', 'error'); return; }
      const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      if (await save(row, patch)) d.close(); else btn.disabled = false;
    });
  }
  document.getElementById('newItem')?.addEventListener('click', () => edit(null));
  document.getElementById('itemSearch').addEventListener('input', NX.debounce(render, 150));
  document.getElementById('itemFilter').addEventListener('change', render);
  load();
});
