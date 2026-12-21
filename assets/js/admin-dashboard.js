document.addEventListener('DOMContentLoaded', async () => {
  const chart = document.getElementById('dashGrowth');
  if (!chart) return;
  const profile = await AK.ready(); if (!profile) return;
  const top = document.getElementById('dashTop');
  const load = async (days) => {
    document.querySelectorAll('#dashRange button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.days === days)));
    const { data, error } = await NX.client.rpc('get_admin_analytics', { p_days: days });
    if (error || !data) {
      const missing = AK.isMissingTable(error);
      const msg = missing ? 'Analytics function not installed yet. Run the Nexus 2.0 migration.' : (error?.message || 'Could not load analytics.');
      NX.state(chart, { icon: 'alert', title: 'Analytics unavailable', text: msg, error: true }); NX.state(top, { icon: 'alert', title: 'Unavailable', error: true }); return;
    }
    const labels = data.registrations_by_day.map((d) => AK.day(d.day));
    NX.charts.line(chart, { labels, label: `Student sign-ups and downloads over the last ${days} days`, series: [{ name: 'Sign-ups', values: data.registrations_by_day.map((d) => d.count) }, { name: 'Downloads', values: data.downloads_by_day.map((d) => d.count) }] });
    document.getElementById('dashMini').hidden = false;
    document.getElementById('miNew').textContent = data.new_students; document.getElementById('miActive').textContent = data.active_users;
    document.getElementById('miEvents').textContent = data.upcoming_events; document.getElementById('miRegs').textContent = data.event_registrations;
    const rows = data.top_resources || [];
    if (!rows.length) { NX.state(top, { icon: 'download', title: 'No downloads yet', text: 'Top resources appear once students start downloading.' }); return; }
    const max = Math.max(...rows.map((r) => r.downloads));
    top.innerHTML = rows.slice(0, 6).map((r) => `<div class="rank-row"><span><a href="../resource.html?id=${encodeURIComponent(r.id)}">${NX.esc(r.title)}</a><br><small class="muted">${NX.esc(r.type)}</small></span><strong>${r.downloads}</strong><span class="meter"><i style="width:${Math.max(4, (r.downloads / max) * 100)}%"></i></span></div>`).join('');
  };
  document.getElementById('dashRange').addEventListener('click', (e) => { const b = e.target.closest('button[data-days]'); if (b) load(+b.dataset.days); });
  load(30);
});
