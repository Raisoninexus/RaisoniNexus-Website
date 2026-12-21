/* Resource categories, stored in platform_settings key `resource_types` ({types:[...]}); writes need a full admin (RLS). */
document.addEventListener('DOMContentLoaded', async () => {
  const list = document.getElementById('catList');
  if (!list) return;
  const profile = await AK.ready(); if (!profile) return;
  const DEFAULTS = ['Notes', 'PYQ', 'Question Bank', 'Assignment', 'Lab Manual', 'Syllabus'];
  const full = profile.role === 'admin';
  let types = DEFAULTS.slice();
  const form = document.getElementById('catForm'); if (!full) form.hidden = true;
  const { data, error } = await NX.client.from('platform_settings').select('value').eq('key', 'resource_types').maybeSingle();
  if (!error && Array.isArray(data?.value?.types) && data.value.types.length) types = data.value.types;
  async function persist(next, msg) {
    const { error: e } = await NX.client.from('platform_settings').upsert({ key: 'resource_types', value: { types: next }, updated_by: profile.id });
    if (e) { NX.toast(e.message, 'error'); return false; }
    types = next; NX.toast(msg); AK.audit('settings.resource_types', 'platform_settings', 'resource_types', { types: next }); draw(); return true;
  }
  function draw() {
    list.innerHTML = types.map((t, i) => `<div class="list-item"><strong>${NX.esc(t)}</strong>${full ? `<button type="button" class="danger-btn" data-i="${i}">Remove</button>` : ''}</div>`).join('') || '<p class="muted">No categories. Add one below.</p>';
  }
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    if (types.length <= 1) { NX.toast('Keep at least one category.', 'error'); return; }
    const t = types[+b.dataset.i];
    if (await NX.confirm({ title: `Remove “${t}”?`, text: 'Existing resources keep this type. It just stops appearing as a choice for new uploads.', confirmLabel: 'Remove', danger: true })) persist(types.filter((_, i) => i !== +b.dataset.i), 'Category removed.');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('catName').value.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (types.some((t) => t.toLowerCase() === name.toLowerCase())) { NX.toast('That category already exists.', 'error'); return; }
    if (await persist([...types, name], 'Category added.')) form.reset();
  });
  draw();
});
