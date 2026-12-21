(function () {
  const NX = window.NX; const { esc } = NX; const $ = (id) => document.getElementById(id);
  const KINDS = ['Internship', 'Hackathon', 'Competition', 'Job', 'Career Resource']; const TONE = { Internship: 'b-mint', Hackathon: 'b-pink', Competition: 'b-orange', Job: 'b-blue', 'Career Resource': '' };
  let rows = []; let kind = ''; const today = NX.todayISO();
  function draw() {
    const q = $('oq').value.trim().toLowerCase(); const m = $('om').value; const host = $('list');
    $('kinds').innerHTML = ['', ...KINDS].map((k) => `<button class="chip chip-btn" type="button" data-k="${k}" aria-pressed="${k === kind}">${k || 'All'}</button>`).join('');
    const list = rows.filter((o) => (!kind || o.kind === kind) && (!m || o.mode === m) && (!q || `${o.title} ${o.organization || ''} ${o.description || ''}`.toLowerCase().includes(q)))
      .sort((a, b) => (a.deadline && a.deadline < today ? 1 : 0) - (b.deadline && b.deadline < today ? 1 : 0) || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    if (!list.length) return NX.state(host, { icon: 'briefcase', title: 'No opportunities match', text: rows.length ? 'Try clearing the filters.' : 'Nothing has been posted yet — check back soon.' });
    NX.done(host);
    host.innerHTML = list.map((o) => { const closed = o.deadline && o.deadline < today; const days = o.deadline ? Math.ceil((new Date(o.deadline) - new Date(today)) / 864e5) : null; const url = NX.safeUrl(o.apply_url);
      return `<article class="card card-hover" style="display:flex;flex-direction:column;gap:10px;${closed ? 'opacity:.7' : ''}"><div class="row row-between"><span class="badge ${TONE[o.kind] ?? ''}">${esc(o.kind)}</span>${closed ? '<span class="badge b-gray">Closed</span>' : days != null && days <= 7 ? `<span class="badge b-red">${days === 0 ? 'Closes today' : `Closes in ${days}d`}</span>` : ''}</div><h3 style="margin:0">${esc(o.title)}</h3><p class="small strong" style="margin:0">${esc(o.organization || '')}</p>${o.description ? `<p class="small" style="margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(o.description)}</p>` : ''}<div class="chip-row">${o.location ? `<span class="chip">${NX.icon('map-pin')}${esc(o.location)}</span>` : ''}${o.mode ? `<span class="chip">${esc(o.mode)}</span>` : ''}${o.deadline ? `<span class="chip">${NX.icon('clock')}${NX.fmtDate(o.deadline)}</span>` : ''}</div><div style="margin-top:auto">${closed ? '<span class="small muted">Applications closed</span>' : url ? `<a class="btn btn-primary btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Apply ${NX.icon('external')}</a>` : '<span class="small muted">Contact the organiser for details</span>'}</div></article>`; }).join('');
  }
  async function load() {
    const host = $('list'); NX.skeleton(host, 6, 'sk-card'); await NX.ready;
    if (!NX.client) return NX.state(host, { icon: 'alert', title: 'Opportunities are unavailable', error: true });
    const { data, error } = await NX.client.from('opportunities').select('id,title,organization,kind,description,location,mode,deadline,apply_url').eq('published', true).order('created_at', { ascending: false }).limit(200);
    if (error) return ['42P01', 'PGRST205'].includes(error.code) ? NX.state(host, { icon: 'briefcase', title: 'Opportunities are coming soon', text: 'This feature is being set up.' }) : NX.errorState(host, load);
    rows = data || []; draw();
  }
  $('oq').addEventListener('input', NX.debounce(draw, 200)); $('om').addEventListener('change', draw);
  document.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (k) { kind = k.dataset.k; draw(); } });
  load();
})();
