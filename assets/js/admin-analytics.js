document.addEventListener('DOMContentLoaded', async () => {
  const body = document.getElementById('anBody');
  if (!body) return;
  const profile = await AK.ready(); if (!profile) return;
  const stateEl = document.getElementById('anState');
  let current = null, days = 30;
  const $ = (id) => document.getElementById(id);
  const load = async (d) => {
    days = d;
    document.querySelectorAll('#anRange button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.days === d)));
    stateEl.innerHTML = '<div class="skeleton" style="height:6px;border-radius:9px"></div>';
    const { data, error } = await NX.client.rpc('get_admin_analytics', { p_days: d });
    if (error || !data) {
      body.hidden = true; current = null;
      NX.state(stateEl, { icon: 'alert', title: 'Analytics unavailable', text: AK.isMissingTable(error) ? 'The analytics function is not installed. Run the Nexus 2.0 migration, then reload.' : (error?.message || 'Could not load analytics.'), error: true, action: { label: 'Retry', onClick: () => load(d) } });
      return;
    }
    current = data; body.hidden = false; stateEl.innerHTML = '';
    $('anNew').textContent = data.new_students; $('anDownloads').textContent = data.downloads; $('anViews').textContent = data.views; $('anActive').textContent = data.active_users; $('anRegs').textContent = data.event_registrations;
    const labels = data.registrations_by_day.map((x) => AK.day(x.day));
    NX.charts.line($('chReg'), { labels, label: 'Student sign-ups per day', series: [{ name: 'Sign-ups', values: data.registrations_by_day.map((x) => x.count) }] });
    NX.charts.bar($('chDl'), { labels, label: 'Downloads and views per day', series: [{ name: 'Downloads', values: data.downloads_by_day.map((x) => x.count) }, { name: 'Views', values: data.views_by_day.map((x) => x.count) }] });
    NX.charts.donut($('chType'), { label: 'Downloads by resource type', items: (data.downloads_by_type || []).map((t) => ({ label: t.type, value: t.count })) });
    const rows = data.top_resources || [];
    const max = Math.max(1, ...rows.map((r) => r.downloads));
    $('anTop').innerHTML = rows.length ? rows.map((r) => `<div class="rank-row"><span>${NX.esc(r.title)}<br><small class="muted">${NX.esc(r.type)}</small></span><strong>${r.downloads}</strong><span class="meter"><i style="width:${Math.max(4, (r.downloads / max) * 100)}%"></i></span></div>`).join('') : '<p class="muted">No downloads in this period.</p>';
  };
  $('anRange').addEventListener('click', (e) => { const b = e.target.closest('button[data-days]'); if (b) load(+b.dataset.days); });
  $('analyticsExportButton').addEventListener('click', () => {
    if (!current) { NX.toast('Nothing to export yet.', 'error'); return; }
    const views = Object.fromEntries(current.views_by_day.map((x) => [x.day, x.count])), dl = Object.fromEntries(current.downloads_by_day.map((x) => [x.day, x.count]));
    const rows = [['Date', 'New students', 'Downloads', 'Views'], ...current.registrations_by_day.map((x) => [x.day, x.count, dl[x.day] ?? 0, views[x.day] ?? 0])];
    downloadCsv(`raisoni-nexus-analytics-${days}d.csv`, rows);
    AK.audit('analytics.export', 'analytics', days, { days });
  });
  load(30);
});
