/* Shared helpers for the Nexus 2.0 admin modules. Authorisation is enforced by Supabase RLS / RPC checks;
   hiding buttons here is only a convenience. */
(() => {
  const AK = (window.AK = {});
  AK.ready = async () => { const ok = await window.rnAdminAccessReady; return ok ? NX.profile() : null; };
  AK.canWrite = (p) => ['admin', 'content_manager'].includes(p?.role);
  AK.canModerate = (p) => ['admin', 'content_manager', 'student_support'].includes(p?.role);
  AK.audit = async (action, type, id, details = {}) => {
    const { error } = await NX.client.rpc('record_admin_audit', { p_action: action, p_resource_type: type, p_resource_id: String(id ?? ''), p_details: details });
    if (error) console.warn('Audit log failed:', error.message);
  };
  AK.isMissingTable = (e) => !!e && (/42P01|PGRST205|PGRST202|42883/.test(`${e.code || ''}`) || /does not exist|schema cache|Could not find/i.test(e.message || ''));
  AK.migrationState = (el, what) => NX.state(el, { icon: 'alert', title: `${what} is not set up yet`, text: 'Run supabase/migrations/202612200001_nexus_2_features.sql in your Supabase project, then reload this page.', error: true });
  AK.hideWrite = (p) => { if (!AK.canWrite(p)) document.querySelectorAll('[data-write]').forEach((b) => { b.hidden = true; }); };
  AK.td = (text) => { const td = document.createElement('td'); td.textContent = text ?? '—'; return td; };
  AK.msgRow = (body, text, cols) => { body.innerHTML = `<tr><td colspan="${cols}" style="text-align:center;color:var(--ink-3);padding:28px">${NX.esc(text)}</td></tr>`; };
  AK.badge = (text, cls) => `<span class="status-badge ${cls}">${NX.esc(text)}</span>`;
  AK.day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
})();
// Upload form: resource types come from platform_settings (falls back to the markup defaults).
document.addEventListener('DOMContentLoaded', async () => {
  const sel = document.getElementById('resourceType');
  if (!sel || !window.NX?.client) return;
  const { data } = await NX.client.from('platform_settings').select('value').eq('key', 'resource_types').maybeSingle();
  const types = data?.value?.types;
  if (Array.isArray(types) && types.length) { const cur = sel.value; sel.replaceChildren(...types.map((t) => new Option(t, t))); if (types.includes(cur)) sel.value = cur; }
});
