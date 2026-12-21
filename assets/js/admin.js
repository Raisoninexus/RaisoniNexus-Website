let currentAdminProfile = null;
let adminUserAuthStatus = {};

const ADMIN_ROLE_LABELS = {
  admin: 'Full admin',
  content_manager: 'Content manager',
  student_support: 'Student support',
  admin_readonly: 'Read-only'
};

const ADMIN_PAGE_ACCESS = {
  admin: ['dashboard.html', 'resources.html', 'upload.html', 'branches.html', 'semesters.html', 'subjects.html', 'users.html', 'notices.html', 'analytics.html', 'settings.html', 'reports.html', 'events.html', 'opportunities.html', 'community.html', 'activity.html'],
  content_manager: ['dashboard.html', 'resources.html', 'upload.html', 'branches.html', 'semesters.html', 'subjects.html', 'notices.html', 'analytics.html', 'events.html', 'opportunities.html', 'community.html'],
  student_support: ['dashboard.html', 'users.html', 'reports.html', 'community.html'],
  admin_readonly: ['dashboard.html', 'resources.html', 'upload.html', 'branches.html', 'semesters.html', 'subjects.html', 'users.html', 'notices.html', 'analytics.html', 'settings.html', 'events.html', 'opportunities.html', 'community.html', 'activity.html']
};

function isFullAdmin() {
  return currentAdminProfile?.role === 'admin';
}

async function recordAdminAudit(action, resourceType, resourceId, details = {}) {
  if (!window.rnSupabaseClient || !currentAdminProfile) return;
  const { error } = await window.rnSupabaseClient.rpc('record_admin_audit', {
    p_action: action,
    p_resource_type: resourceType,
    p_resource_id: resourceId,
    p_details: details
  });
  if (error) console.error('Admin audit log failed:', error.message);
}

function canSupportStudents() {
  return ['admin', 'student_support'].includes(currentAdminProfile?.role);
}

function canManageContent() {
  return ['admin', 'content_manager'].includes(currentAdminProfile?.role);
}

function initializeAdminChrome(profile) {
  const body = document.body;
  body.classList.add('admin-premium-body', `admin-role-${profile.role}`);
  body.dataset.adminRole = profile.role;

  const brand = document.querySelector('.admin-brand');
  if (brand && !brand.querySelector('.admin-brand-copy')) {
    const name = brand.querySelector('strong');
    if (name) {
      const copy = document.createElement('span');
      copy.className = 'admin-brand-copy';
      name.replaceWith(copy);
      copy.appendChild(name);
      const eyebrow = document.createElement('small');
      eyebrow.textContent = 'ADMIN WORKSPACE';
      copy.appendChild(eyebrow);
    }
  }

  const nav = document.querySelector('.admin-nav');
  const iconByPage = {
    'dashboard.html': '🏠',
    'analytics.html': '📈',
    'resources.html': '📚',
    'upload.html': '⬆️',
    'branches.html': '🏛️',
    'semesters.html': '🗓️',
    'subjects.html': '🧩',
    'users.html': '👥',
    'reports.html': '🚩',
    'notices.html': '📣',
    'settings.html': '⚙️',
    'login.html': '↪'
  };
  if (nav) {
    nav.querySelectorAll('a[href]').forEach((link) => {
      const page = link.getAttribute('href').split('/').pop();
      const icon = nav.dataset.icons === 'svg' ? '' : iconByPage[page];
      const alreadyHasIcon = link.firstElementChild?.tagName === 'SPAN'
        && link.firstElementChild.getAttribute('aria-hidden') === 'true';
      if (icon && !alreadyHasIcon && !link.querySelector('[data-admin-nav-icon]')) {
        const iconElement = document.createElement('span');
        iconElement.dataset.adminNavIcon = 'true';
        iconElement.setAttribute('aria-hidden', 'true');
        iconElement.textContent = icon;
        link.prepend(iconElement);
      }

      const allowedPages = ADMIN_PAGE_ACCESS[profile.role] || [];
      if (page !== 'login.html' && !allowedPages.includes(page)) link.hidden = true;
      if (profile.role === 'admin_readonly' && !link.classList.contains('admin-nav-logout')) {
        link.setAttribute('aria-label', `${link.textContent.trim()} (read only)`);
      }
    });

    nav.querySelectorAll('.admin-nav-label').forEach((label) => {
      let el = label.nextElementSibling; let any = false;
      while (el && !el.classList.contains('admin-nav-label')) { if (el.matches('a') && !el.hidden) any = true; el = el.nextElementSibling; }
      label.hidden = !any;
    });
    if (!nav.querySelector('.admin-nav-label')) {
      const groups = [
        ['dashboard.html', 'WORKSPACE'],
        ['resources.html', 'ACADEMIC CONTENT'],
        ['users.html', 'COMMUNITY'],
        ['settings.html', 'ACCOUNT']
      ];
      groups.forEach(([page, label]) => {
        const link = nav.querySelector(`a[href="${page}"]`);
        if (!link || link.hidden) return;
        const heading = document.createElement('span');
        heading.className = 'admin-nav-label';
        heading.textContent = label;
        nav.insertBefore(heading, link);
      });
    }
  }

  document.querySelectorAll('[data-admin-roles]').forEach((element) => {
    const allowedRoles = element.dataset.adminRoles.split(',').map((role) => role.trim());
    element.hidden = !allowedRoles.includes(profile.role);
  });

  document.querySelectorAll('[data-admin-role-label]').forEach((el) => { el.textContent = ADMIN_ROLE_LABELS[profile.role] || profile.role; });
  document.querySelectorAll('[data-admin-name]').forEach((el) => { el.textContent = profile.name || profile.email || 'Admin'; });
  const topbar = document.querySelector('.admin-topbar');
  if (topbar && !topbar.querySelector('[data-theme-toggle]')) {
    const isDark = body.classList.contains('dark-mode');
    const toggle = document.createElement('button');
    toggle.className = 'dashboard-theme-toggle admin-common-theme-toggle';
    toggle.type = 'button';
    toggle.dataset.themeToggle = 'true';
    toggle.title = 'Toggle color theme';
    toggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    toggle.textContent = isDark ? '☀️' : '🌙';
    topbar.appendChild(toggle);
  }

  const readOnly = profile.role === 'admin_readonly';
  body.classList.toggle('admin-readonly', readOnly);
  if (readOnly) {
    document.querySelectorAll('.admin-main form').forEach((form) => {
      form.querySelectorAll('input, select, textarea, button[type="submit"]').forEach((control) => {
        control.disabled = true;
      });
    });
  }
}

function showDashboardError(area, error) {
  const container = document.getElementById('dashboardAlerts');
  if (!container) return;

  container.hidden = false;
  const message = error?.message || 'Unknown error';
  let issue = [...container.querySelectorAll('[data-dashboard-error]')]
    .find((element) => element.dataset.dashboardError === area);
  if (!issue) {
    issue = document.createElement('p');
    issue.dataset.dashboardError = area;
    container.insertBefore(issue, container.querySelector('button'));
  }
  issue.textContent = `${area}: ${message}`;

  if (!container.querySelector('[data-dashboard-retry]')) {
    const retry = document.createElement('button');
    retry.className = 'secondary-btn';
    retry.type = 'button';
    retry.dataset.dashboardRetry = 'true';
    retry.textContent = 'Reload dashboard data';
    retry.addEventListener('click', () => window.location.reload());
    container.appendChild(retry);
  }
}

async function loadAdminMetrics() {
  const adminCards = document.querySelectorAll('[data-admin-count]');
  if (!adminCards.length) return;

  const { data, error } = await window.rnSupabaseClient.rpc('get_admin_dashboard_metrics');
  const metricKeys = ['resources', 'downloads', 'students', 'branches', 'subjects'];
  const metricNames = ['Total resources', 'Total downloads', 'Total students', 'Active branches', 'Active subjects'];
  adminCards.forEach((item, index) => {
    if (error) {
      item.textContent = 'Unavailable';
      item.title = error.message;
      showDashboardError(metricNames[index], error);
      return;
    }
    item.textContent = data?.[metricKeys[index]] ?? 0;
    item.removeAttribute('title');
  });
}

async function requireAdminAccess() {
  const client = window.rnSupabaseClient;
  if (!client) {
    window.location.replace('login.html');
    return false;
  }

  const session = await window.rnSupabaseUtils.getCurrentUserSession();
  const profile = session ? await window.rnSupabaseUtils.getUserProfile() : null;
  if (!profile || !window.rnSupabaseUtils.isAdminRole(profile.role)) {
    if (session) await client.auth.signOut();
    window.location.replace('login.html');
    return false;
  }

  const pageName = window.location.pathname.split('/').pop() || 'dashboard';
  const page = pageName.endsWith('.html') ? pageName : `${pageName}.html`;
  if (!(ADMIN_PAGE_ACCESS[profile.role] || []).includes(page)) {
    showToast('Your admin role does not have access to this page.', 'error');
    window.location.replace('dashboard.html');
    return false;
  }

  currentAdminProfile = profile;
  initializeAdminChrome(profile);
  document.body.classList.add('admin-authorized');
  document.querySelectorAll('.admin-nav a[href="login.html"]').forEach((link) => {
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      await client.auth.signOut();
      window.location.replace('login.html');
    });
  });
  return true;
}

function renderResourceBranchCheckboxes(select) {
  let container = document.getElementById('resourceBranchOptions');
  if (!container) {
    container = document.createElement('div');
    container.id = 'resourceBranchOptions';
    container.className = 'resource-branch-picker';
    container.setAttribute('role', 'group');
    container.setAttribute('aria-labelledby', 'resourceBranchLabel');
    select.after(container);
  }

  container.replaceChildren();
  const options = document.createElement('div');
  options.className = 'resource-branch-options';
  const count = document.createElement('p');
  count.className = 'resource-branch-count';
  count.setAttribute('aria-live', 'polite');

  const updateCount = () => {
    const selectedCount = [...select.selectedOptions].filter((option) => option.value).length;
    count.textContent = `${selectedCount} ${selectedCount === 1 ? 'branch' : 'branches'} selected`;
  };

  [...select.options].filter((option) => option.value).forEach((option) => {
    const label = document.createElement('label');
    label.className = 'resource-branch-option';
    label.classList.toggle('is-selected', option.selected);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = option.value;
    checkbox.checked = option.selected;
    checkbox.setAttribute('aria-label', option.textContent);
    const name = document.createElement('span');
    name.textContent = option.textContent;
    checkbox.addEventListener('change', () => {
      option.selected = checkbox.checked;
      label.classList.toggle('is-selected', checkbox.checked);
      const placeholder = [...select.options].find((item) => !item.value);
      if (placeholder) placeholder.selected = false;
      updateCount();
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    label.append(checkbox, name);
    options.appendChild(label);
  });

  container.append(options, count);
  updateCount();
}

async function loadUploadOptions() {
  const client = window.rnSupabaseClient;
  const selects = [
    { id: 'resourceBranch', table: 'branches', columns: 'id, name', order: 'name' },
    { id: 'resourceSemester', table: 'semesters', columns: 'id, name, number', order: 'number' },
    { id: 'subjectBranch', table: 'branches', columns: 'id, name', order: 'name' },
    { id: 'subjectSemester', table: 'semesters', columns: 'id, name, number', order: 'number' }
  ];

  for (const selectConfig of selects) {
    const select = document.getElementById(selectConfig.id);
    if (!select) continue;
    if (selectConfig.id === 'resourceBranch') {
      select.multiple = true;
      select.name = 'branch_ids';
      select.required = false;
      select.classList.add('resource-branch-source');
      select.setAttribute('aria-label', 'Select one or more branches');
      const label = document.querySelector('label[for="resourceBranch"]');
      if (label) {
        label.id = 'resourceBranchLabel';
        label.removeAttribute('for');
        label.textContent = 'Branches';
      }
      select.parentElement?.classList.add('full');
    }
    select.replaceChildren(new Option(select.options[0]?.textContent || 'Choose option', ''));
    let query = client.from(selectConfig.table).select(selectConfig.columns);
    if (selectConfig.table === 'branches' || selectConfig.table === 'subjects') query = query.eq('is_active', true);
    const { data, error } = await query.order(selectConfig.order);
    if (error) {
      console.error(`Failed to load ${selectConfig.table}:`, error.message);
      showToast('Unable to load upload categories. Check database setup.', 'error');
      continue;
    }

    data.forEach((row) => {
      const option = document.createElement('option');
      option.value = row.id;
      option.textContent = row.name;
      select.appendChild(option);
    });
    if (selectConfig.id === 'resourceBranch') {
      const branchId = new URLSearchParams(window.location.search).get('branch') || '';
      select.value = branchId;
      renderResourceBranchCheckboxes(select);
    }
    if (selectConfig.id === 'resourceSemester') {
      select.value = new URLSearchParams(window.location.search).get('semester') || '';
    }
  }

  await loadResourceSubjects();
}

let resourceSubjectRequestId = 0;
let resourceSubjectMappings = new Map();

async function loadResourceSubjects() {
  const select = document.getElementById('resourceSubject');
  if (!select) return;

  const requestId = ++resourceSubjectRequestId;
  const branchIds = [...(document.getElementById('resourceBranch')?.selectedOptions || [])]
    .map((option) => option.value)
    .filter(Boolean);
  const semesterId = document.getElementById('resourceSemester')?.value || '';
  resourceSubjectMappings = new Map();
  select.replaceChildren(new Option(branchIds.length && semesterId ? 'Loading matching subjects...' : 'Choose branches and semester first', ''));
  select.disabled = true;
  if (!branchIds.length || !semesterId) return;

  const { data, error } = await window.rnSupabaseClient.from('subjects')
    .select('id, name, subject_code, branch_id')
    .in('branch_id', branchIds)
    .eq('semester_id', semesterId)
    .eq('is_active', true)
    .order('name');

  if (requestId !== resourceSubjectRequestId) return;
  if (error) {
    console.error('Failed to load subjects for resource upload:', error.message);
    select.replaceChildren(new Option('Unable to load subjects', ''));
    showToast('Unable to load subjects for those branches and semester.', 'error');
    return;
  }

  const subjectsByKey = new Map();
  data.forEach((subject) => {
    const key = (subject.subject_code || subject.name).trim().toLowerCase();
    if (!subjectsByKey.has(key)) subjectsByKey.set(key, { subject, byBranch: new Map() });
    subjectsByKey.get(key).byBranch.set(subject.branch_id, subject);
  });
  const matchingSubjects = [...subjectsByKey.entries()]
    .filter(([, entry]) => branchIds.every((branchId) => entry.byBranch.has(branchId)));
  matchingSubjects.forEach(([key, entry]) => {
    resourceSubjectMappings.set(key, Object.fromEntries(entry.byBranch));
  });
  resourceSubjectMappings.set('__general__', Object.fromEntries(branchIds.map((branchId) => [branchId, { id: null }])));

  select.replaceChildren(new Option('Choose a matching subject or general', ''));
  matchingSubjects.forEach(([key, entry]) => {
    const label = entry.subject.subject_code
      ? `${entry.subject.name} (${entry.subject.subject_code})`
      : entry.subject.name;
    select.add(new Option(label, key));
  });
  select.add(new Option('General / no specific subject', '__general__'));
  select.disabled = false;
}

async function loadTaxonomyTables() {
  const configs = [
    { id: 'adminBranchesBody', table: 'branches', columns: 'id, name, short_name, is_active', fields: ['name', 'short_name', 'is_active'] },
    { id: 'adminSemestersBody', table: 'semesters', columns: 'id, name, number', fields: ['name', 'number'] },
    { id: 'adminSubjectsBody', table: 'subjects', columns: 'id, name, subject_code, branches(name), semesters(name)', fields: ['name', 'subject_code', 'branches', 'semesters'] }
  ];

  await Promise.all(configs.map(async (config) => {
    const body = document.getElementById(config.id);
    if (!body) return;
    let query = window.rnSupabaseClient.from(config.table).select(config.columns);
    if (config.table === 'branches') query = query.order('name');
    else if (config.table === 'semesters') query = query.order('number');
    else query = query.order('name');
    const { data, error } = await query;
    if (error) {
      setAdminTableMessage(body, `Unable to load ${config.table}.`, config.fields.length + 1);
      console.error(`Admin ${config.table} fetch failed:`, error.message);
      return;
    }
    if (!data.length) {
      setAdminTableMessage(body, `No ${config.table} added yet.`, config.fields.length + 1);
      return;
    }

    body.replaceChildren();
    data.forEach((record) => {
      const row = document.createElement('tr');
      config.fields.forEach((field) => {
        let value = record[field];
        if (field === 'branches' || field === 'semesters') value = value?.name;
        else if (field === 'is_active') value = value ? 'Active' : 'Inactive';
        appendAdminCell(row, String(value ?? ''));
      });
      const actions = document.createElement('td');
      if (canManageContent()) {
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'ghost-btn';
        removeButton.textContent = 'Delete';
        removeButton.addEventListener('click', async () => {
          if (!window.confirm(`Delete "${record.name}"?`)) return;
          const { error: deleteError } = await window.rnSupabaseClient.from(config.table).delete().eq('id', record.id);
          if (deleteError) {
            showToast(deleteError.message, 'error');
            return;
          }
          const resourceType = config.table.slice(0, -1);
          await recordAdminAudit(`${resourceType}_deleted`, resourceType, record.id, { name: record.name });
          await Promise.all([loadTaxonomyTables(), loadUploadOptions()]);
          showToast('Record deleted.', 'success');
        });
        actions.appendChild(removeButton);
      } else {
        actions.textContent = 'Read only';
      }
      row.appendChild(actions);
      body.appendChild(row);
    });
  }));
}

function bindTaxonomyForms() {
  if (!canManageContent()) return;
  const forms = [
    {
      id: 'branchForm',
      table: 'branches',
      values: (formData) => ({
        name: String(formData.get('name') || '').trim(),
        short_name: String(formData.get('short_name') || '').trim() || null,
        description: String(formData.get('description') || '').trim() || null
      })
    },
    {
      id: 'semesterForm',
      table: 'semesters',
      values: (formData) => ({
        name: String(formData.get('name') || '').trim(),
        number: Number(formData.get('number'))
      })
    },
    {
      id: 'subjectForm',
      table: 'subjects',
      values: (formData) => ({
        name: String(formData.get('name') || '').trim(),
        subject_code: String(formData.get('subject_code') || '').trim() || null,
        branch_id: formData.get('branch_id'),
        semester_id: formData.get('semester_id'),
        description: String(formData.get('description') || '').trim() || null
      })
    }
  ];

  forms.forEach(({ id, table, values }) => {
    const form = document.getElementById(id);
    if (!form) return;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      const recordValues = values(new FormData(form));
      const { error } = await window.rnSupabaseClient.from(table).insert(recordValues);
      button.disabled = false;
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      const resourceType = table.slice(0, -1);
      await recordAdminAudit(`${resourceType}_created`, resourceType, null, { name: recordValues.name });
      form.reset();
      await Promise.all([loadTaxonomyTables(), loadUploadOptions()]);
      showToast(`${table.slice(0, -1)} saved.`, 'success');
    });
  });
}

function loadCsvParser() {
  if (window.Papa) return Promise.resolve(window.Papa);
  if (window.rnCsvParserPromise) return window.rnCsvParserPromise;
  window.rnCsvParserPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/papaparse@5.4.1/papaparse.min.js';
    script.onload = () => resolve(window.Papa);
    script.onerror = () => reject(new Error('Could not load the CSV parser.'));
    document.head.appendChild(script);
  });
  return window.rnCsvParserPromise;
}

function createSubjectImportPanel() {
  const tableBody = document.getElementById('adminSubjectsBody');
  const tablePanel = tableBody?.closest('.admin-panel');
  if (!tablePanel) return null;

  const panel = document.createElement('section');
  panel.className = 'admin-panel';
  const heading = document.createElement('h3');
  heading.textContent = 'Bulk import subjects';
  const description = document.createElement('p');
  description.textContent = 'Download the CSV template, fill in official subject names and codes, then import it.';
  const form = document.createElement('form');
  form.id = 'subjectImportForm';
  const input = document.createElement('input');
  input.className = 'input';
  input.type = 'file';
  input.name = 'csv';
  input.accept = '.csv,text/csv';
  input.setAttribute('aria-label', 'Subjects CSV file');
  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  const templateButton = document.createElement('button');
  templateButton.className = 'secondary-btn';
  templateButton.type = 'button';
  templateButton.id = 'downloadSubjectsTemplate';
  templateButton.textContent = 'Download CSV template';
  const importButton = document.createElement('button');
  importButton.className = 'primary-btn';
  importButton.type = 'submit';
  importButton.textContent = 'Import subjects';
  const status = document.createElement('p');
  status.id = 'subjectImportStatus';
  status.setAttribute('aria-live', 'polite');
  actions.append(templateButton, importButton);
  form.append(input, actions, status);
  panel.append(heading, description, form);
  tablePanel.parentElement.insertBefore(panel, tablePanel);
  return { form, input, templateButton, importButton, status };
}

async function downloadSubjectTemplate(status) {
  status.textContent = 'Preparing template...';
  try {
    const [{ data: branches, error: branchError }, { data: semesters, error: semesterError }, parser] = await Promise.all([
      window.rnSupabaseClient.from('branches').select('name, short_name').eq('is_active', true).order('name'),
      window.rnSupabaseClient.from('semesters').select('number').order('number'),
      loadCsvParser()
    ]);
    if (branchError || semesterError) throw branchError || semesterError;
    const fields = ['branch_short_name', 'semester_number', 'subject_name', 'subject_code', 'description'];
    const rows = [];
    branches.forEach((branch) => {
      semesters.forEach((semester) => {
        rows.push({
          branch_short_name: branch.short_name || branch.name,
          semester_number: semester.number,
          subject_name: '',
          subject_code: '',
          description: ''
        });
      });
    });
    const csv = parser.unparse({ fields, data: rows });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'raisoni-nexus-subjects-template.csv';
    link.click();
    URL.revokeObjectURL(url);
    status.textContent = `Template ready with ${rows.length} branch-semester rows.`;
  } catch (error) {
    status.textContent = error.message || 'Unable to create the template.';
    showToast(status.textContent, 'error');
  }
}

async function importSubjectsCsv(file, status, button) {
  if (!file || file.size > 2 * 1024 * 1024) {
    throw new Error('Choose a CSV file smaller than 2 MB.');
  }
  const parser = await loadCsvParser();
  const parsed = parser.parse(await file.text(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.replace(/^\uFEFF/, '').trim().toLowerCase()
  });
  if (parsed.errors.length) {
    throw new Error(`CSV parsing failed on row ${parsed.errors[0].row + 2}: ${parsed.errors[0].message}`);
  }

  const requiredColumns = ['branch_short_name', 'semester_number', 'subject_name'];
  const headers = parsed.meta.fields || [];
  const missingColumns = requiredColumns.filter((column) => !headers.includes(column));
  if (missingColumns.length) {
    throw new Error(`Missing CSV columns: ${missingColumns.join(', ')}.`);
  }

  const [{ data: branches, error: branchError }, { data: semesters, error: semesterError }] = await Promise.all([
    window.rnSupabaseClient.from('branches').select('id, name, short_name').eq('is_active', true),
    window.rnSupabaseClient.from('semesters').select('id, number')
  ]);
  if (branchError || semesterError) throw branchError || semesterError;

  const branchMap = new Map();
  branches.forEach((branch) => {
    branchMap.set(String(branch.short_name || '').trim().toLowerCase(), branch);
    branchMap.set(String(branch.name || '').trim().toLowerCase(), branch);
  });
  const semesterMap = new Map(semesters.map((semester) => [String(semester.number), semester]));
  const rows = [];
  const errors = [];
  const seen = new Set();

  parsed.data.forEach((row, index) => {
    const subjectName = String(row.subject_name || '').trim();
    if (!subjectName) return;
    const branchKey = String(row.branch_short_name || '').trim().toLowerCase();
    const branch = branchMap.get(branchKey);
    const semesterNumber = Number(row.semester_number);
    const semester = semesterMap.get(String(semesterNumber));
    const rowNumber = index + 2;
    if (!branch) {
      errors.push(`Row ${rowNumber}: unknown branch "${row.branch_short_name}".`);
      return;
    }
    if (!semester) {
      errors.push(`Row ${rowNumber}: unknown semester "${row.semester_number}".`);
      return;
    }
    const key = `${branch.id}:${semester.id}:${subjectName.toLowerCase()}`;
    if (seen.has(key)) {
      errors.push(`Row ${rowNumber}: duplicate subject "${subjectName}".`);
      return;
    }
    seen.add(key);
    rows.push({
      name: subjectName,
      subject_code: String(row.subject_code || '').trim() || null,
      description: String(row.description || '').trim() || null,
      branch_id: branch.id,
      semester_id: semester.id
    });
  });

  if (errors.length) {
    status.textContent = errors.slice(0, 5).join(' ');
    if (errors.length > 5) status.textContent += ` Plus ${errors.length - 5} more row errors.`;
    throw new Error('Fix the CSV row errors before importing.');
  }
  if (!rows.length) throw new Error('The CSV has no subject rows with names.');

  const byBranch = new Map();
  rows.forEach((row) => {
    const branchRows = byBranch.get(row.branch_id) || [];
    branchRows.push(row);
    byBranch.set(row.branch_id, branchRows);
  });
  const existingKeys = new Set();
  await Promise.all([...byBranch.entries()].map(async ([branchId, branchRows]) => {
    const { data, error } = await window.rnSupabaseClient.from('subjects')
      .select('name, semester_id')
      .eq('branch_id', branchId);
    if (error) throw error;
    data.forEach((subject) => existingKeys.add(`${branchId}:${subject.semester_id}:${subject.name.toLowerCase()}`));
  }));

  const newRows = rows.filter((row) => !existingKeys.has(`${row.branch_id}:${row.semester_id}:${row.name.toLowerCase()}`));
  const duplicateCount = rows.length - newRows.length;
  if (!newRows.length) {
    status.textContent = `No new subjects to import; ${duplicateCount} already exist.`;
    return;
  }
  if (!window.confirm(`Import ${newRows.length} subjects? ${duplicateCount} existing duplicates will be skipped.`)) return;

  button.disabled = true;
  let inserted = 0;
  try {
    for (let index = 0; index < newRows.length; index += 100) {
      const batch = newRows.slice(index, index + 100);
      const { error } = await window.rnSupabaseClient.from('subjects').insert(batch);
      if (error) throw error;
      await recordAdminAudit('subjects_imported', 'subject', null, { count: batch.length });
      inserted += batch.length;
    }
    await Promise.all([loadTaxonomyTables(), loadUploadOptions()]);
    status.textContent = `Imported ${inserted} subjects; skipped ${duplicateCount} duplicates.`;
    showToast(status.textContent, 'success');
  } catch (error) {
    status.textContent = `Imported ${inserted} rows before failure: ${error.message}`;
    throw error;
  } finally {
    button.disabled = false;
  }
}

function bindSubjectCsvImport() {
  if (!canManageContent()) return;
  const controls = createSubjectImportPanel();
  if (!controls) return;
  controls.templateButton.addEventListener('click', () => downloadSubjectTemplate(controls.status));
  controls.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    controls.status.textContent = '';
    try {
      await importSubjectsCsv(controls.input.files[0], controls.status, controls.importButton);
    } catch (error) {
      if (!controls.status.textContent) controls.status.textContent = error.message;
      showToast(error.message, 'error');
    }
  });
}

function bindResourceUpload() {
  const form = document.getElementById('resourceUploadForm');
  if (!form) return;

  const typeSelect = document.getElementById('resourceType');
  const resourceTypes = ['Notes', 'PYQ', 'Question Bank', 'Syllabus', 'Lab Manual', 'Assignment', 'Lecture Slides', 'Reference Book', 'Video', 'Other'];
  typeSelect.replaceChildren(...resourceTypes.map((type) => new Option(type, type)));
  document.getElementById('resourceBranch')?.addEventListener('change', loadResourceSubjects);
  document.getElementById('resourceSemester')?.addEventListener('change', loadResourceSubjects);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const client = window.rnSupabaseClient;
    const formData = new FormData(form);
    const file = formData.get('file');
    const branchIds = [...document.getElementById('resourceBranch').selectedOptions]
      .map((option) => option.value)
      .filter(Boolean);
    const subjectKey = String(formData.get('subject_id') || '');
    const subjectByBranch = resourceSubjectMappings.get(subjectKey);
    if (!branchIds.length || !formData.get('semester_id') || !subjectByBranch
      || branchIds.some((branchId) => !subjectByBranch[branchId])) {
      showToast('Choose branches, semester, and a subject available in every selected branch.', 'error');
      return;
    }
    if (!(file instanceof File) || !file.size) {
      showToast('Choose a resource file to upload.', 'error');
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'doc', 'docx', 'ppt', 'pptx', 'zip'].includes(extension)) {
      showToast('Choose a PDF, Word, PowerPoint, or ZIP file.', 'error');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('Files must be 20 MB or smaller.', 'error');
      return;
    }
    const contentTypeByExtension = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      zip: 'application/zip'
    };

    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    let objectPath;
    try {
      const session = await window.rnSupabaseUtils.getCurrentUserSession();
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
      objectPath = `${crypto.randomUUID()}/${safeFileName}`;
      const { error: uploadError } = await client.storage.from('resources').upload(objectPath, file, {
        cacheControl: '3600',
        contentType: contentTypeByExtension[extension],
        upsert: false
      });
      if (uploadError) throw uploadError;

      const tags = String(formData.get('tags') || '').split(',').map((tag) => tag.trim()).filter(Boolean);
      const resources = branchIds.map((branchId) => ({
        title: String(formData.get('title')).trim(),
        description: String(formData.get('description') || '').trim(),
        branch_id: branchId,
        semester_id: formData.get('semester_id'),
        subject_id: subjectByBranch[branchId].id,
        resource_type: formData.get('resource_type'),
        academic_year: String(formData.get('academic_year') || '').trim() || null,
        unit: String(formData.get('unit') || '').trim() || null,
        file_url: objectPath,
        file_name: file.name,
        file_type: file.name.split('.').pop()?.toUpperCase() || 'FILE',
        file_size: file.size,
        tags,
        uploaded_by: session.user.id,
        status: formData.get('status')
      }));
      const { error: insertError } = await client.from('resources').insert(resources);
      if (insertError) throw insertError;
      await recordAdminAudit('resources_uploaded', 'resource', null, {
        count: resources.length,
        title: resources[0].title,
        status: resources[0].status
      });

      showToast('Resource uploaded successfully.', 'success');
      form.reset();
      renderResourceBranchCheckboxes(document.getElementById('resourceBranch'));
      loadResourceSubjects();
    } catch (error) {
      if (objectPath) await client.storage.from('resources').remove([objectPath]);
      console.error('Resource upload failed:', error.message);
      showToast(error.message || 'Resource upload failed.', 'error');
    } finally {
      submitButton.disabled = false;
    }
  });
}

function appendAdminCell(row, value) {
  const cell = document.createElement('td');
  cell.textContent = value || '—';
  row.appendChild(cell);
}

function setAdminTableMessage(body, message, columnCount) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = columnCount;
  cell.textContent = message;
  row.appendChild(cell);
  body.replaceChildren(row);
}

async function loadAdminResources() {
  const body = document.getElementById('adminResourcesBody');
  if (!body) return;
  const { data, error } = await window.rnSupabaseClient
    .from('resources')
    .select('id, title, resource_type, status, download_count, file_url, branches(name)')
    .order('created_at', { ascending: false });
  if (error) {
    setAdminTableMessage(body, 'Unable to load resources.', 6);
    console.error('Admin resource fetch failed:', error.message);
    return;
  }
  if (!data.length) {
    setAdminTableMessage(body, 'No resources uploaded yet.', 6);
    return;
  }

  body.replaceChildren();
  data.forEach((resource) => {
    const row = document.createElement('tr');
    appendAdminCell(row, resource.title);
    appendAdminCell(row, resource.branches?.name);
    appendAdminCell(row, resource.resource_type);
    appendAdminCell(row, resource.status);
    appendAdminCell(row, String(resource.download_count || 0));
    const actions = document.createElement('td');
    actions.className = 'admin-actions';
    if (resource.file_url) {
      const view = document.createElement('button');
      view.type = 'button';
      view.className = 'ghost-btn';
      view.textContent = 'View';
      view.addEventListener('click', async () => {
        try {
          const { data, error } = await window.rnSupabaseClient.functions.invoke('download-resource', {
            body: {
              resource_id: resource.id,
              resourceId: resource.id
            }
          });
          if (error || !data?.url) throw error || new Error('Unable to open this resource.');
          window.open(data.url, '_blank', 'noopener,noreferrer');
        } catch (viewError) {
          console.error('Resource view failed:', viewError);
          showToast(viewError?.message || 'Unable to open this resource.', 'error');
        }
      });
      actions.appendChild(view);
    }
    if (canManageContent()) {
      const statusButton = document.createElement('button');
      statusButton.type = 'button';
      statusButton.className = 'secondary-btn';
      statusButton.textContent = resource.status === 'published' ? 'Unpublish' : 'Publish';
      statusButton.addEventListener('click', async () => {
        const status = resource.status === 'published' ? 'draft' : 'published';
        const { error: updateError } = await window.rnSupabaseClient.from('resources').update({ status }).eq('id', resource.id);
        if (updateError) {
          showToast(updateError.message, 'error');
          return;
        }
        await recordAdminAudit(status === 'published' ? 'resource_published' : 'resource_unpublished', 'resource', resource.id, { title: resource.title });
        await loadAdminResources();
        showToast(`Resource ${status === 'published' ? 'published' : 'unpublished'}.`, 'success');
      });
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'ghost-btn';
      deleteButton.textContent = 'Delete';
      deleteButton.addEventListener('click', async () => {
        if (!window.confirm(`Delete resource "${resource.title}"?`)) return;
        const { error: deleteError } = await window.rnSupabaseClient.from('resources').delete().eq('id', resource.id);
        if (deleteError) {
          showToast(deleteError.message, 'error');
          return;
        }
        await recordAdminAudit('resource_deleted', 'resource', resource.id, { title: resource.title });
        await loadAdminResources();
        showToast('Resource deleted.', 'success');
      });
      actions.append(statusButton, deleteButton);
    } else {
      const readOnly = document.createElement('span');
      readOnly.textContent = 'Read only';
      actions.appendChild(readOnly);
    }
    row.appendChild(actions);
    body.appendChild(row);
  });
}

let adminUserProfiles = [];
let adminUserBranches = [];
let adminUserSemesters = [];
let adminUsersPage = 1;
const ADMIN_USERS_PAGE_SIZE = 25;

function createAdminUserToolbar(body) {
  const panel = body.closest('.admin-panel');
  if (!panel || document.getElementById('adminUserSearch')) return;
  const toolbar = document.createElement('div');
  toolbar.className = 'admin-user-toolbar';
  const search = document.createElement('input');
  search.className = 'input';
  search.id = 'adminUserSearch';
  search.type = 'search';
  search.placeholder = 'Search accounts by name or email';
  search.setAttribute('aria-label', 'Search accounts by name or email');
  const branch = document.createElement('select');
  branch.className = 'select';
  branch.id = 'adminUserBranchFilter';
  branch.setAttribute('aria-label', 'Filter students by branch');
  const semester = document.createElement('select');
  semester.className = 'select';
  semester.id = 'adminUserSemesterFilter';
  semester.setAttribute('aria-label', 'Filter accounts by semester');
  const role = document.createElement('select');
  role.className = 'select';
  role.id = 'adminUserRoleFilter';
  role.setAttribute('aria-label', 'Filter accounts by access');
  toolbar.append(search, branch, semester, role);
  panel.insertBefore(toolbar, panel.querySelector('.table-wrap'));
  const pagination = document.createElement('div');
  pagination.className = 'admin-user-pagination';
  pagination.id = 'adminUserPagination';
  panel.insertBefore(pagination, panel.querySelector('.table-wrap').nextSibling);
  search.addEventListener('input', () => { adminUsersPage = 1; renderAdminUserRows(); });
  branch.addEventListener('change', () => { adminUsersPage = 1; renderAdminUserRows(); });
  semester.addEventListener('change', () => { adminUsersPage = 1; renderAdminUserRows(); });
  role.addEventListener('change', () => { adminUsersPage = 1; renderAdminUserRows(); });
}

function populateAdminUserFilters() {
  const branchSelect = document.getElementById('adminUserBranchFilter');
  const semesterSelect = document.getElementById('adminUserSemesterFilter');
  const roleSelect = document.getElementById('adminUserRoleFilter');
  if (branchSelect) {
    branchSelect.replaceChildren(new Option('All branches', ''));
    adminUserBranches.forEach((branch) => branchSelect.add(new Option(branch.name, branch.id)));
  }
  if (semesterSelect) {
    semesterSelect.replaceChildren(new Option('All semesters', ''));
    adminUserSemesters.forEach((semester) => semesterSelect.add(new Option(semester.name, semester.id)));
  }
  if (roleSelect) {
    roleSelect.replaceChildren(new Option('All access types', ''));
    Object.entries(ADMIN_ROLE_LABELS).forEach(([role, label]) => roleSelect.add(new Option(label, role)));
    roleSelect.add(new Option('Student', 'student'));
  }
}

function filteredAdminUsers() {
  const query = document.getElementById('adminUserSearch')?.value.trim().toLowerCase() || '';
  const branchId = document.getElementById('adminUserBranchFilter')?.value || '';
  const semesterId = document.getElementById('adminUserSemesterFilter')?.value || '';
  const role = document.getElementById('adminUserRoleFilter')?.value || '';
  return adminUserProfiles.filter((profile) => {
    const matchesText = !query || `${profile.name || ''} ${profile.email || ''}`.toLowerCase().includes(query);
    return matchesText
      && (!branchId || profile.branch_id === branchId)
      && (!semesterId || profile.semester_id === semesterId)
      && (!role || profile.role === role);
  });
}

function createAdminInviteDialog() {
  let dialog = document.getElementById('adminInviteDialog');
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.id = 'adminInviteDialog';
  dialog.className = 'admin-user-dialog';
  const form = document.createElement('form');
  form.id = 'adminInviteForm';
  const heading = document.createElement('h2');
  heading.textContent = 'Invite an administrator';
  const intro = document.createElement('p');
  intro.textContent = 'An invitation email will be sent with the selected access level.';
  const emailLabel = document.createElement('label');
  emailLabel.htmlFor = 'adminInviteEmail';
  emailLabel.textContent = 'Work email';
  const email = document.createElement('input');
  email.id = 'adminInviteEmail';
  email.className = 'input';
  email.type = 'email';
  email.required = true;
  email.maxLength = 320;
  email.autocomplete = 'email';
  const roleLabel = document.createElement('label');
  roleLabel.htmlFor = 'adminInviteRole';
  roleLabel.textContent = 'Access level';
  const role = document.createElement('select');
  role.id = 'adminInviteRole';
  role.className = 'select';
  Object.entries(ADMIN_ROLE_LABELS).forEach(([value, label]) => role.add(new Option(label, value)));
  const help = document.createElement('p');
  help.className = 'admin-invite-role-help';
  const roleDescriptions = {
    admin: 'Full access, including creating admins and managing every area.',
    content_manager: 'Manage study resources, academic structure, notices, and analytics.',
    student_support: 'Manage student profiles and material requests.',
    admin_readonly: 'View admin screens and reports without changing data.'
  };
  role.addEventListener('change', () => {
    help.textContent = roleDescriptions[role.value];
  });
  role.dispatchEvent(new Event('change'));
  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  const cancel = document.createElement('button');
  cancel.className = 'secondary-btn';
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.className = 'primary-btn';
  submit.type = 'submit';
  submit.textContent = 'Send invitation';
  actions.append(cancel, submit);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isFullAdmin()) {
      showToast('Only a full admin can invite administrators.', 'error');
      return;
    }
    submit.disabled = true;
    const { data, error } = await window.rnSupabaseClient.functions.invoke('admin-users', {
      body: { action: 'invite_admin', email: email.value.trim(), role: role.value }
    });
    submit.disabled = false;
    if (error || data?.error) {
      console.error('Admin invitation failed:', error?.message || data?.error);
      showToast(data?.error || error.message, 'error');
      return;
    }
    dialog.close();
    form.reset();
    role.dispatchEvent(new Event('change'));
    showToast(`Admin invitation sent with ${ADMIN_ROLE_LABELS[data.role] || 'selected'} access.`, 'success');
    await loadAdminUsers();
  });
  form.append(heading, intro, emailLabel, email, roleLabel, role, help, actions);
  dialog.appendChild(form);
  document.body.appendChild(dialog);
  return dialog;
}

function bindAdminInviteButton() {
  const button = document.getElementById('inviteAdminButton');
  if (!button || !isFullAdmin()) return;
  button.hidden = false;
  if (button.dataset.bound) return;
  button.dataset.bound = 'true';
  button.addEventListener('click', () => createAdminInviteDialog().showModal());
}

async function removeStudentAccount(profile) {
  const confirmation = window.prompt(
    `Permanently delete ${profile.name || profile.email} and their profile, bookmarks, and download history?\n\nType the student's email address to confirm:`
  );
  if (confirmation === null) return;
  if (confirmation.trim().toLowerCase() !== (profile.email || '').toLowerCase()) {
    showToast('The email did not match. Student was not deleted.', 'error');
    return;
  }
  const { data, error } = await window.rnSupabaseClient.functions.invoke('admin-users', {
    body: { action: 'delete_student', userId: profile.id }
  });
  if (error || data?.error) {
    console.error('Student removal failed:', error?.message || data?.error);
    showToast(data?.error || error.message, 'error');
    return;
  }
  showToast('Student account and linked profile data permanently deleted.', 'success');
  await loadAdminUsers();
}

function createAdminUserEditor() {
  let dialog = document.getElementById('adminUserEditor');
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.id = 'adminUserEditor';
  dialog.className = 'admin-user-dialog';
  const form = document.createElement('form');
  form.id = 'adminUserEditorForm';
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const profileId = form.dataset.profileId;
    const name = document.getElementById('adminEditUserName').value.trim();
    const branchId = document.getElementById('adminEditUserBranch').value || null;
    const semesterId = document.getElementById('adminEditUserSemester').value || null;
    if (!name) {
      showToast('Student name is required.', 'error');
      return;
    }

    const saveButton = form.querySelector('[type="submit"]');
    saveButton.disabled = true;
    const { error } = await window.rnSupabaseClient.from('profiles')
      .update({ name, branch_id: branchId, semester_id: semesterId })
      .eq('id', profileId);
    saveButton.disabled = false;
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    dialog.close();
    showToast('Student profile updated.', 'success');
    await loadAdminUsers();
  });

  const heading = document.createElement('h2');
  heading.textContent = 'Edit student profile';
  const nameLabel = document.createElement('label');
  nameLabel.htmlFor = 'adminEditUserName';
  nameLabel.textContent = 'Full name';
  const nameInput = document.createElement('input');
  nameInput.className = 'input';
  nameInput.id = 'adminEditUserName';
  nameInput.required = true;
  const emailLabel = document.createElement('label');
  emailLabel.htmlFor = 'adminEditUserEmail';
  emailLabel.textContent = 'Email';
  const emailInput = document.createElement('input');
  emailInput.className = 'input';
  emailInput.id = 'adminEditUserEmail';
  emailInput.type = 'email';
  emailInput.readOnly = true;
  const branchLabel = document.createElement('label');
  branchLabel.htmlFor = 'adminEditUserBranch';
  branchLabel.textContent = 'Branch';
  const branchSelect = document.createElement('select');
  branchSelect.className = 'select';
  branchSelect.id = 'adminEditUserBranch';
  const semesterLabel = document.createElement('label');
  semesterLabel.htmlFor = 'adminEditUserSemester';
  semesterLabel.textContent = 'Semester';
  const semesterSelect = document.createElement('select');
  semesterSelect.className = 'select';
  semesterSelect.id = 'adminEditUserSemester';
  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  const cancel = document.createElement('button');
  cancel.className = 'secondary-btn';
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => dialog.close());
  const save = document.createElement('button');
  save.className = 'primary-btn';
  save.type = 'submit';
  save.textContent = 'Save profile';
  actions.append(cancel, save);
  form.append(heading, nameLabel, nameInput, emailLabel, emailInput, branchLabel, branchSelect, semesterLabel, semesterSelect, actions);
  dialog.appendChild(form);
  document.body.appendChild(dialog);
  return dialog;
}

function openAdminUserEditor(profile) {
  const dialog = createAdminUserEditor();
  const form = document.getElementById('adminUserEditorForm');
  const nameInput = document.getElementById('adminEditUserName');
  const emailInput = document.getElementById('adminEditUserEmail');
  const branchSelect = document.getElementById('adminEditUserBranch');
  const semesterSelect = document.getElementById('adminEditUserSemester');
  form.dataset.profileId = profile.id;
  nameInput.value = profile.name || '';
  emailInput.value = profile.email || '';
  branchSelect.replaceChildren(new Option('Unassigned', ''), ...adminUserBranches.map((branch) => new Option(branch.name, branch.id)));
  semesterSelect.replaceChildren(new Option('Unassigned', ''), ...adminUserSemesters.map((semester) => new Option(semester.name, semester.id)));
  branchSelect.value = profile.branch_id || '';
  semesterSelect.value = profile.semester_id || '';
  dialog.showModal();
}

function renderAdminUserRows() {
  const body = document.getElementById('adminUsersBody');
  if (!body) return;
  const profiles = filteredAdminUsers();
  if (!profiles.length) {
    setAdminTableMessage(body, adminUserProfiles.length ? 'No accounts match these filters.' : 'No user profiles found.', 9);
    renderAdminUserPagination(0, 1);
    return;
  }
  const pageCount = Math.ceil(profiles.length / ADMIN_USERS_PAGE_SIZE);
  adminUsersPage = Math.min(adminUsersPage, pageCount);
  const startIndex = (adminUsersPage - 1) * ADMIN_USERS_PAGE_SIZE;
  const pageProfiles = profiles.slice(startIndex, startIndex + ADMIN_USERS_PAGE_SIZE);
  body.replaceChildren();
  pageProfiles.forEach((profile) => {
    const row = document.createElement('tr');
    appendAdminCell(row, profile.name);
    appendAdminCell(row, profile.email);
    appendAdminCell(row, profile.branches?.name);
    appendAdminCell(row, profile.semesters?.name);
    const actions = document.createElement('td');
    const roleCell = document.createElement('td');
    roleCell.textContent = ADMIN_ROLE_LABELS[profile.role] || 'Student';
    roleCell.className = `admin-role-badge admin-role-badge-${profile.role}`;
    row.appendChild(roleCell);

    const authStatus = adminUserAuthStatus[profile.id];
    const verifiedCell = document.createElement('td');
    const verified = document.createElement('span');
    verified.className = `admin-verification-badge ${authStatus?.verified ? 'is-verified' : authStatus ? 'is-unverified' : 'is-unknown'}`;
    verified.textContent = authStatus ? (authStatus.verified ? '✓ Verified' : 'Not verified') : 'Unavailable';
    verifiedCell.appendChild(verified);
    row.appendChild(verifiedCell);

    const statusCell = document.createElement('td');
    const statusBadge = document.createElement('span');
    const isActive = profile.is_active !== false;
    statusBadge.className = `admin-verification-badge ${adminHasActiveColumn ? (isActive ? 'is-verified' : 'is-unverified') : 'is-unknown'}`;
    statusBadge.textContent = adminHasActiveColumn ? (isActive ? 'Active' : 'Deactivated') : 'n/a';
    statusCell.appendChild(statusBadge);
    row.appendChild(statusCell);

    const providerCell = document.createElement('td');
    const providerNames = (authStatus?.providers || []).map((provider) => provider === 'google' ? 'Google' : provider === 'email' ? 'Email' : provider);
    providerCell.textContent = providerNames.length ? [...new Set(providerNames)].join(' + ') : 'Unknown';
    row.appendChild(providerCell);

    const canEditStudent = profile.role === 'student' && canSupportStudents() && currentAdminProfile.role !== 'admin_readonly';
    const canDeleteStudent = profile.role === 'student' && canSupportStudents();
    if (canEditStudent) {
      const editButton = document.createElement('button');
      editButton.className = 'secondary-btn';
      editButton.type = 'button';
      editButton.textContent = 'Edit profile';
      editButton.addEventListener('click', () => openAdminUserEditor(profile));
      actions.appendChild(editButton);
    }
    if (canEditStudent && adminHasActiveColumn) {
      const activeButton = document.createElement('button');
      activeButton.className = 'secondary-btn';
      activeButton.type = 'button';
      activeButton.textContent = isActive ? 'Deactivate' : 'Reactivate';
      activeButton.addEventListener('click', () => toggleStudentActive(profile));
      actions.appendChild(activeButton);
    }
    if (canDeleteStudent) {
      const deleteButton = document.createElement('button');
      deleteButton.className = 'danger-btn';
      deleteButton.type = 'button';
      deleteButton.textContent = 'Remove student';
      deleteButton.addEventListener('click', () => removeStudentAccount(profile));
      actions.appendChild(deleteButton);
    }
    if (!actions.childElementCount) actions.textContent = profile.role === 'student' ? 'Read only' : '—';
    row.appendChild(actions);
    body.appendChild(row);
  });
  renderAdminUserPagination(profiles.length, pageCount);
}

function renderAdminUserPagination(total, pageCount) {
  const container = document.getElementById('adminUserPagination');
  if (!container) return;
  container.replaceChildren();
  const range = document.createElement('span');
  const first = total ? (adminUsersPage - 1) * ADMIN_USERS_PAGE_SIZE + 1 : 0;
  const last = Math.min(adminUsersPage * ADMIN_USERS_PAGE_SIZE, total);
  range.textContent = `${first}-${last} of ${total} accounts`;
  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  const previous = document.createElement('button');
  previous.className = 'secondary-btn';
  previous.type = 'button';
  previous.textContent = 'Previous';
  previous.disabled = adminUsersPage <= 1;
  previous.addEventListener('click', () => { adminUsersPage -= 1; renderAdminUserRows(); });
  const next = document.createElement('button');
  next.className = 'secondary-btn';
  next.type = 'button';
  next.textContent = 'Next';
  next.disabled = adminUsersPage >= pageCount;
  next.addEventListener('click', () => { adminUsersPage += 1; renderAdminUserRows(); });
  actions.append(previous, next);
  container.append(range, actions);
}

// `is_active` comes from the Nexus 2.0 migration; fall back gracefully if it has not been applied yet.
let adminHasActiveColumn = true;
async function loadProfilesWithStatus() {
  const base = 'id, name, email, role, branch_id, semester_id, branches(id, name), semesters(id, name)';
  const query = (cols) => window.rnSupabaseClient.from('profiles').select(cols).order('created_at', { ascending: false });
  let result = await query(`${base}, is_active`);
  if (result.error && /is_active/.test(result.error.message || '')) {
    adminHasActiveColumn = false;
    result = await query(base);
  }
  return result;
}

async function toggleStudentActive(profile) {
  const next = profile.is_active === false;
  const who = profile.name || profile.email;
  const ok = await NX.confirm({ title: next ? `Reactivate ${who}?` : `Deactivate ${who}?`, text: next ? 'They will be able to sign in and download again.' : 'They will be blocked from signing in and downloading until reactivated. No data is deleted.', confirmLabel: next ? 'Reactivate' : 'Deactivate', danger: !next });
  if (!ok) return;
  const { error } = await window.rnSupabaseClient.rpc('admin_set_student_active', { p_user: profile.id, p_active: next });
  if (error) { showToast(error.message || 'Could not update the account.', 'error'); return; }
  profile.is_active = next;
  showToast(next ? 'Account reactivated.' : 'Account deactivated.', 'success');
  renderAdminUserRows();
}

async function loadAdminUsers() {
  const body = document.getElementById('adminUsersBody');
  if (!body) return;
  createAdminUserToolbar(body);
  const [{ data, error }, branchResult, semesterResult, authResult] = await Promise.all([
    loadProfilesWithStatus(),
    window.rnSupabaseClient.from('branches').select('id, name').eq('is_active', true).order('name'),
    window.rnSupabaseClient.from('semesters').select('id, name, number').order('number'),
    window.rnSupabaseClient.functions.invoke('admin-users', { body: { action: 'list_auth' } })
  ]);
  if (error || branchResult.error || semesterResult.error) {
    setAdminTableMessage(body, 'Unable to load account data. Check your database policies.', 8);
    console.error('Admin user data fetch failed:', error?.message || branchResult.error?.message || semesterResult.error?.message);
    return;
  }
  adminUserProfiles = data || [];
  if (authResult.error || authResult.data?.error) {
    adminUserAuthStatus = {};
    console.error('Auth verification details failed:', authResult.error?.message || authResult.data?.error);
    showToast('Account verification details are unavailable.', 'error');
  } else {
    adminUserAuthStatus = authResult.data?.authStatus || {};
  }
  adminUserBranches = branchResult.data || [];
  adminUserSemesters = semesterResult.data || [];
  populateAdminUserFilters();
  renderAdminUserRows();
  bindAdminInviteButton();

  const exportButton = document.getElementById('usersExportButton');
  if (exportButton && !exportButton.dataset.bound) {
    exportButton.dataset.bound = 'true';
    exportButton.addEventListener('click', () => {
      const values = [
        ['Name', 'Email', 'Branch', 'Semester', 'Access', 'Status', 'Email verified', 'Sign-in method'],
        ...filteredAdminUsers().map((profile) => {
          const authStatus = adminUserAuthStatus[profile.id];
          const providers = [...new Set((authStatus?.providers || []).map((provider) => provider === 'google' ? 'Google' : provider === 'email' ? 'Email' : provider))];
          return [
            profile.name,
            profile.email,
            profile.branches?.name,
            profile.semesters?.name,
            ADMIN_ROLE_LABELS[profile.role] || 'Student',
            adminHasActiveColumn ? (profile.is_active === false ? 'Deactivated' : 'Active') : 'n/a',
            authStatus ? (authStatus.verified ? 'Verified' : 'Not verified') : 'Unavailable',
            providers.join(' + ') || 'Unknown'
          ];
        })
      ];
      downloadCsv('raisoni-nexus-users.csv', values);
    });
  }
}

async function loadRecentUploads() {
  const container = document.getElementById('recentUploads');
  if (!container) return;
  const { data, error } = await window.rnSupabaseClient
    .from('resources')
    .select('title, status, created_at, semesters(name)')
    .order('created_at', { ascending: false })
    .limit(5);
  if (error) {
    container.textContent = 'Unable to load recent uploads.';
    console.error('Recent upload fetch failed:', error.message);
    showDashboardError('Recent uploads', error);
    return;
  }
  container.replaceChildren();
  if (!data.length) {
    container.textContent = 'No resources uploaded yet.';
    return;
  }
  data.forEach((resource) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    const details = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = resource.title;
    const semester = document.createElement('p');
    semester.textContent = resource.semesters?.name || 'Semester not set';
    details.append(title, semester);
    const status = document.createElement('span');
    status.className = `status-badge ${resource.status === 'published' ? 'status-published' : 'status-draft'}`;
    status.textContent = resource.status;
    item.append(details, status);
    container.appendChild(item);
  });
}

async function loadMaterialRequests() {
  const container = document.getElementById('materialRequests');
  if (!container) return;
  const count = document.getElementById('materialRequestCount');
  const [{ data, error, count: totalCount }, { count: newCount, error: countError }] = await Promise.all([
    window.rnSupabaseClient
      .from('material_requests')
      .select('id, requester_name, requester_email, requested_material, details, status, created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(50),
    window.rnSupabaseClient
      .from('material_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new')
  ]);

  if (error) {
    console.error('Material request inbox failed:', { code: error.code, status: error.status });
    container.textContent = error.code === '42P01'
      ? 'Apply the updated database schema and security policies to enable the request inbox.'
      : 'Unable to load material requests.';
    if (count) count.textContent = '--';
    showDashboardError('Material requests', error);
    return;
  }

  const requests = data || [];
  if (countError) {
    console.error('New material request count failed:', countError.message);
    if (count) count.textContent = 'Count unavailable';
    showDashboardError('New request count', countError);
  } else if (count) {
    count.textContent = `${newCount ?? 0} new`;
  }
  container.replaceChildren();
  if (!requests.length) {
    container.textContent = 'No material requests yet.';
    return;
  }

  if (totalCount > requests.length) {
    const more = document.createElement('p');
    more.className = 'dashboard-request-overflow';
    more.textContent = `Showing the 50 most recent of ${totalCount} requests.`;
    container.appendChild(more);
  }

  requests.forEach((request) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    const details = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = request.requested_material;
    const requester = document.createElement('p');
    requester.textContent = `${request.requester_name} - ${request.requester_email}`;
    details.append(title, requester);
    if (request.details) {
      const description = document.createElement('p');
      description.textContent = request.details;
      details.appendChild(description);
    }
    const actions = document.createElement('div');
    actions.className = 'admin-actions';
    const status = document.createElement('span');
    status.className = `status-badge ${request.status === 'fulfilled' ? 'status-published' : request.status === 'in_progress' ? 'status-in-progress' : 'status-draft'}`;
    status.textContent = request.status.replace('_', ' ');
    actions.appendChild(status);
    if (request.status !== 'fulfilled' && canSupportStudents()) {
      const nextStatus = request.status === 'new' ? 'in_progress' : 'fulfilled';
      const updateStatus = document.createElement('button');
      updateStatus.className = 'secondary-btn';
      updateStatus.type = 'button';
      updateStatus.textContent = nextStatus === 'in_progress' ? 'Mark in progress' : 'Mark fulfilled';
      updateStatus.addEventListener('click', async () => {
        updateStatus.disabled = true;
        const { error: updateError } = await window.rnSupabaseClient
          .from('material_requests')
          .update({ status: nextStatus })
          .eq('id', request.id);
        if (updateError) {
          updateStatus.disabled = false;
          showToast('Unable to update this request.', 'error');
          console.error('Material request update failed:', { code: updateError.code, status: updateError.status });
          showDashboardError('Update material request', updateError);
          return;
        }
        showToast(nextStatus === 'in_progress' ? 'Request marked in progress.' : 'Request marked fulfilled.', 'success');
        await loadMaterialRequests();
      });
      actions.appendChild(updateStatus);
    }
    item.append(details, actions);
    container.appendChild(item);
  });
}

let resourceReportsPage = 0;
let resourceReportsRequestId = 0;
const RESOURCE_REPORTS_PAGE_SIZE = 25;

async function loadResourceReports() {
  const body = document.getElementById('resourceReportsBody');
  if (!body) return;
  const requestId = ++resourceReportsRequestId;
  const statusFilter = document.getElementById('resourceReportStatusFilter')?.value || 'open';
  const range = document.getElementById('resourceReportsRange');
  const pagination = document.getElementById('resourceReportsPagination');
  body.replaceChildren();
  setAdminTableMessage(body, 'Loading reports...', 5);

  let query = window.rnSupabaseClient
    .from('resource_reports')
    .select('id, resource_id, reason, status, created_at, resources(title)', { count: 'exact' });
  if (statusFilter !== 'all') query = query.eq('status', statusFilter);
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(resourceReportsPage * RESOURCE_REPORTS_PAGE_SIZE, (resourceReportsPage + 1) * RESOURCE_REPORTS_PAGE_SIZE - 1);
  if (requestId !== resourceReportsRequestId) return;

  if (error) {
    const message = ['42P01', 'PGRST205'].includes(error.code)
      ? 'Report inbox is not available yet. Apply supabase/migrations/202612070003_platform_features.sql.'
      : 'Unable to load resource reports. Check the report table and access policies.';
    setAdminTableMessage(body, message, 5);
    if (range) range.textContent = 'Reports unavailable';
    if (pagination) pagination.replaceChildren();
    console.error('Resource reports fetch failed:', { code: error.code, message: error.message });
    return;
  }

  const reports = data || [];
  if (range) {
    const first = count ? resourceReportsPage * RESOURCE_REPORTS_PAGE_SIZE + 1 : 0;
    const last = Math.min((resourceReportsPage + 1) * RESOURCE_REPORTS_PAGE_SIZE, count || 0);
    range.textContent = `${first}-${last} of ${count || 0} reports`;
  }
  if (!reports.length) {
    setAdminTableMessage(body, 'No reports match this status.', 5);
  } else {
    body.replaceChildren();
    reports.forEach((report) => {
      const row = document.createElement('tr');
      const resourceCell = document.createElement('td');
      const title = document.createElement('strong');
      title.textContent = report.resources?.title || 'Resource unavailable';
      const id = document.createElement('small');
      id.textContent = report.resource_id;
      resourceCell.append(title, document.createElement('br'), id);
      row.appendChild(resourceCell);
      appendAdminCell(row, report.reason);
      appendAdminCell(row, new Date(report.created_at).toLocaleString());

      const currentStatus = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `status-badge ${report.status === 'resolved' || report.status === 'dismissed' ? 'status-published' : report.status === 'reviewing' ? 'status-in-progress' : 'status-draft'}`;
      badge.textContent = report.status;
      currentStatus.appendChild(badge);
      row.appendChild(currentStatus);

      const actions = document.createElement('td');
      const nextStatus = document.createElement('select');
      nextStatus.className = 'select';
      nextStatus.setAttribute('aria-label', `Update report status for ${report.resources?.title || report.resource_id}`);
      ['open', 'reviewing', 'resolved', 'dismissed'].forEach((status) => {
        nextStatus.add(new Option(status, status));
      });
      nextStatus.value = report.status;
      const save = document.createElement('button');
      save.className = 'secondary-btn';
      save.type = 'button';
      save.textContent = 'Save status';
      save.addEventListener('click', async () => {
        const status = nextStatus.value;
        if (status === report.status) return;
        save.disabled = true;
        const update = {
          status,
          resolved_at: ['resolved', 'dismissed'].includes(status) ? new Date().toISOString() : null
        };
        const { error: updateError } = await window.rnSupabaseClient
          .from('resource_reports')
          .update(update)
          .eq('id', report.id);
        save.disabled = false;
        if (updateError) {
          showToast('Unable to update this report.', 'error');
          console.error('Resource report update failed:', { code: updateError.code, message: updateError.message });
          return;
        }
        await recordAdminAudit('resource_report_status_changed', 'resource_report', report.id, { status });
        showToast('Report status updated.', 'success');
        await loadResourceReports();
      });
      actions.append(nextStatus, save);
      row.appendChild(actions);
      body.appendChild(row);
    });
  }

  if (pagination) {
    pagination.replaceChildren();
    const pageCount = Math.ceil((count || 0) / RESOURCE_REPORTS_PAGE_SIZE);
    if (pageCount > 1) {
      const previous = document.createElement('button');
      previous.className = 'secondary-btn';
      previous.type = 'button';
      previous.textContent = 'Previous';
      previous.disabled = resourceReportsPage <= 0;
      previous.addEventListener('click', () => {
        resourceReportsPage -= 1;
        loadResourceReports();
      });
      const next = document.createElement('button');
      next.className = 'secondary-btn';
      next.type = 'button';
      next.textContent = 'Next';
      next.disabled = resourceReportsPage >= pageCount - 1;
      next.addEventListener('click', () => {
        resourceReportsPage += 1;
        loadResourceReports();
      });
      pagination.append(previous, next);
    }
  }
}

function downloadCsv(fileName, rows) {
  // Neutralise spreadsheet formula injection (=, +, -, @, tab, CR at the start of a cell).
  const cell = (value) => { let text = String(value ?? ''); if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; };
  const csv = rows.map((line) => line.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

async function loadAdminAnalytics() {
  const trend = document.getElementById('downloadTrend');
  if (!trend) return;
  const client = window.rnSupabaseClient;
  const now = new Date();
  const trendStart = new Date(now);
  trendStart.setUTCDate(trendStart.getUTCDate() - 6);
  trendStart.setUTCHours(0, 0, 0, 0);
  const dayStarts = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(trendStart);
    date.setUTCDate(date.getUTCDate() + index);
    return date;
  });
  const [{ data: resources, error: resourceError }, { data: metrics, error: studentError }, ...dailyResults] = await Promise.all([
    client.from('resources').select('title, download_count, branches(name), subjects(name)').order('download_count', { ascending: false }).limit(100),
    client.rpc('get_admin_dashboard_metrics'),
    ...dayStarts.map((start, index) => {
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);
      return client.from('downloads').select('*', { count: 'exact', head: true })
        .gte('downloaded_at', start.toISOString())
        .lt('downloaded_at', end.toISOString());
    })
  ]);

  if (resourceError || studentError || dailyResults.some((result) => result.error)) {
    console.error('Analytics fetch failed:', resourceError?.message || studentError?.message || dailyResults.find((result) => result.error)?.error.message);
    trend.textContent = 'Unable to load analytics. Check the database setup.';
    return;
  }

  const subjectTotals = new Map();
  const branchTotals = new Map();
  resources.forEach((resource) => {
    const downloads = resource.download_count || 0;
    if (resource.subjects?.name) subjectTotals.set(resource.subjects.name, (subjectTotals.get(resource.subjects.name) || 0) + downloads);
    if (resource.branches?.name) branchTotals.set(resource.branches.name, (branchTotals.get(resource.branches.name) || 0) + downloads);
  });
  const mostPopular = (totals) => [...totals.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] || '--';
  document.getElementById('topResourceCount').textContent = String(resources[0]?.download_count || 0);
  document.getElementById('topResourceTitle').textContent = resources[0]?.title || 'Most downloaded resource';
  document.getElementById('popularSubject').textContent = mostPopular(subjectTotals);
  document.getElementById('popularBranch').textContent = mostPopular(branchTotals);
  document.getElementById('newStudentCount').textContent = String(metrics?.new_students_30_days || 0);

  const maxDownloads = Math.max(1, ...dailyResults.map((result) => result.count || 0));
  trend.replaceChildren();
  const trendRows = [['Date', 'Downloads']];
  dayStarts.forEach((start, index) => {
    const count = dailyResults[index].count || 0;
    const day = start.toISOString().slice(0, 10);
    trendRows.push([day, count]);
    const row = document.createElement('div');
    row.className = 'list-item';
    const label = document.createElement('span');
    label.textContent = day;
    const value = document.createElement('strong');
    value.textContent = String(count);
    const bar = document.createElement('progress');
    bar.max = maxDownloads;
    bar.value = count;
    bar.setAttribute('aria-label', `${count} downloads on ${day}`);
    row.append(label, bar, value);
    trend.appendChild(row);
  });

  document.getElementById('analyticsExportButton')?.addEventListener('click', () => {
    downloadCsv('raisoni-nexus-download-analytics.csv', trendRows);
  }, { once: true });
}

function bindAdminPasswordForm() {
  const form = document.getElementById('adminPasswordForm');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const password = String(formData.get('password') || '');
    const confirmation = String(formData.get('confirmPassword') || '');
    if (password.length < 8 || password !== confirmation) {
      showToast(password !== confirmation ? 'Passwords do not match.' : 'Use at least 8 characters.', 'error');
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    const { error } = await window.rnSupabaseClient.auth.updateUser({ password });
    button.disabled = false;
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    form.reset();
    showToast('Admin password updated.', 'success');
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const adminAccessReady = requireAdminAccess();
  window.rnAdminAccessReady = adminAccessReady;
  const sidebar = document.querySelector('.admin-sidebar');
  const toggle = document.querySelector('.admin-sidebar-toggle');
  if (sidebar && toggle) {
    if (!sidebar.id) sidebar.id = 'admin-sidebar-navigation';
    toggle.setAttribute('aria-controls', sidebar.id);

    const mobileViewport = window.matchMedia('(max-width: 980px)');
    const main = sidebar.parentElement.querySelector('.admin-main');
    const backdrop = document.createElement('button');
    backdrop.className = 'admin-sidebar-backdrop';
    backdrop.type = 'button';
    backdrop.setAttribute('aria-label', 'Close navigation menu');
    sidebar.insertAdjacentElement('afterend', backdrop);

    const setSidebarOpen = (open) => {
      const wasOpen = sidebar.classList.contains('open');
      const isOpen = mobileViewport.matches && open;
      sidebar.classList.toggle('open', isOpen);
      sidebar.setAttribute('aria-hidden', String(mobileViewport.matches && !isOpen));
      sidebar.inert = mobileViewport.matches && !isOpen;
      if (main) main.inert = isOpen;
      toggle.setAttribute('aria-expanded', String(isOpen));
      if (isOpen && !wasOpen) sidebar.querySelector('.admin-nav a')?.focus();
    };

    const closeSidebar = () => {
      if (mobileViewport.matches && sidebar.classList.contains('open')) {
        setSidebarOpen(false);
        toggle.focus();
      }
    };

    setSidebarOpen(false);
    toggle.addEventListener('click', () => {
      setSidebarOpen(!sidebar.classList.contains('open'));
    });
    backdrop.addEventListener('click', closeSidebar);
    sidebar.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeSidebar));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeSidebar();
    });
    mobileViewport.addEventListener('change', () => setSidebarOpen(false));
  }

  if (await adminAccessReady) {
    await Promise.all([
      loadAdminMetrics(),
      loadUploadOptions(),
      loadAdminResources(),
      loadAdminUsers(),
      loadRecentUploads(),
      loadMaterialRequests(),
      loadResourceReports(),
      loadTaxonomyTables(),
      loadAdminAnalytics()
    ]);
    document.getElementById('refreshMaterialRequests')?.addEventListener('click', loadMaterialRequests);
    document.getElementById('refreshResourceReports')?.addEventListener('click', loadResourceReports);
    document.getElementById('resourceReportStatusFilter')?.addEventListener('change', () => {
      resourceReportsPage = 0;
      loadResourceReports();
    });
    window.setInterval(loadMaterialRequests, 60_000);
    bindTaxonomyForms();
    bindSubjectCsvImport();
    bindAdminPasswordForm();
    bindResourceUpload();
  }
});
