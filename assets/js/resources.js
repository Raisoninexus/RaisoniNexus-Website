function mapSupabaseResource(row) {
  return {
    id: row.id,
    title: row.title || 'Untitled resource',
    description: row.description || 'No description available.',
    branch: row.branches?.name || 'Branch not set',
    branchId: row.branch_id || '',
    semester: row.semesters?.name || 'Semester not set',
    semesterId: row.semester_id || '',
    subject: row.subjects?.name || 'General',
    subjectId: row.subject_id || '',
    type: row.resource_type || 'Resource',
    academicYear: row.academic_year || '',
    unit: row.unit || '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    fileName: row.file_name || '',
    fileType: ((row.file_type?.includes('/') ? row.file_name?.split('.').pop() : row.file_type) || row.file_name?.split('.').pop() || 'FILE').toUpperCase(),
    fileUrl: row.file_url || '',
    downloads: row.download_count || 0,
    date: row.created_at ? row.created_at.slice(0, 10) : ''
  };
}

async function recordResourceView(resourceId) {
  if (!resourceId || !window.rnSupabaseClient) return;
  const { data: { session } } = await window.rnSupabaseClient.auth.getSession();
  if (!session) return;
  const { error } = await window.rnSupabaseClient
    .from('resource_views')
    .insert({ user_id: session.user.id, resource_id: resourceId });
  if (error) console.error('Resource view could not be recorded:', error.message);
}

function getBadgeColor(type) {
  const palette = {
    Notes: 'linear-gradient(135deg, #6c63ff, #00c2ff)',
    PYQ: 'linear-gradient(135deg, #00c2ff, #22c55e)',
    'Question Bank': 'linear-gradient(135deg, #f59e0b, #ff4d8d)',
    Assignment: 'linear-gradient(135deg, #ff4d8d, #ef4444)',
    'Lab Manual': 'linear-gradient(135deg, #22c55e, #00c2ff)',
    Syllabus: 'linear-gradient(135deg, #14b8a6, #22c55e)'
  };
  return palette[type] || 'linear-gradient(135deg, #475569, #64748b)';
}

let resourceReportDialog;

function openResourceReport(resource) {
  if (!resource?.id) {
    showToast('This resource is unavailable for reporting.', 'error');
    return;
  }

  if (!resourceReportDialog) {
    resourceReportDialog = document.createElement('dialog');
    resourceReportDialog.className = 'resource-report-dialog';
    const form = document.createElement('form');
    form.id = 'resourceReportForm';
    const heading = document.createElement('h2');
    heading.textContent = 'Report this resource';
    const description = document.createElement('p');
    description.id = 'resourceReportTitle';
    const label = document.createElement('label');
    label.htmlFor = 'resourceReportReason';
    label.textContent = 'What should we review?';
    const reason = document.createElement('textarea');
    reason.className = 'input';
    reason.id = 'resourceReportReason';
    reason.name = 'reason';
    reason.rows = 5;
    reason.minLength = 3;
    reason.maxLength = 2000;
    reason.required = true;
    reason.setAttribute('aria-describedby', 'resourceReportStatus');
    const status = document.createElement('p');
    status.id = 'resourceReportStatus';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const actions = document.createElement('div');
    actions.className = 'resource-report-actions';
    const cancel = document.createElement('button');
    cancel.className = 'secondary-btn';
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => resourceReportDialog.close());
    const submit = document.createElement('button');
    submit.className = 'primary-btn';
    submit.type = 'submit';
    submit.textContent = 'Submit report';
    actions.append(cancel, submit);
    form.append(heading, description, label, reason, status, actions);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const client = window.rnSupabaseClient;
      const sessionResult = await client?.auth.getSession();
      if (!client || sessionResult?.error) {
        console.error('Resource report session lookup failed:', sessionResult?.error?.message);
        status.textContent = 'Unable to verify your sign-in. Please try again.';
        return;
      }
      const session = sessionResult.data.session;
      if (!session) {
        showToast('Sign in before submitting a resource report.', 'error');
        return;
      }

      const reasonText = reason.value.trim();
      if (reasonText.length < 3 || reasonText.length > 2000) {
        status.textContent = 'Enter a reason between 3 and 2000 characters.';
        return;
      }

      submit.disabled = true;
      status.textContent = 'Submitting report...';
      try {
        const { error } = await client.from('resource_reports').insert({
          resource_id: form.dataset.resourceId,
          reporter_id: session.user.id,
          reason: reasonText
        });
        if (error) {
          console.error('Resource report submission failed:', { code: error.code, message: error.message });
          status.textContent = ['42P01', 'PGRST205'].includes(error.code)
            ? 'Reporting is unavailable until the platform-features database migration is applied.'
            : 'Your report could not be submitted. Check your connection and try again.';
          return;
        }
        resourceReportDialog.close();
        form.reset();
        showToast('Thank you. Your report was submitted for review.', 'success');
      } catch (error) {
        console.error('Resource report submission failed unexpectedly:', error);
        status.textContent = 'Your report could not be submitted. Check your connection and try again.';
      } finally {
        submit.disabled = false;
      }
    });
    resourceReportDialog.appendChild(form);
    document.body.appendChild(resourceReportDialog);
  }

  const form = document.getElementById('resourceReportForm');
  form.dataset.resourceId = resource.id;
  document.getElementById('resourceReportTitle').textContent = `Resource: ${resource.title}`;
  document.getElementById('resourceReportReason').value = '';
  document.getElementById('resourceReportStatus').textContent = '';
  resourceReportDialog.showModal();
  document.getElementById('resourceReportReason').focus();
}

function createResourceCard(item) {
  const card = document.createElement('article');
  card.className = 'resource-card magnetic reveal';
  const header = document.createElement('div');
  header.className = 'resource-header';
  const fileIcon = document.createElement('div');
  fileIcon.className = 'file-icon';
  fileIcon.textContent = item.fileType.slice(0, 3);
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.style.background = getBadgeColor(item.type);
  badge.style.color = '#fff';
  badge.textContent = item.type;
  header.append(fileIcon, badge);

  const title = document.createElement('h3');
  title.textContent = item.title;
  const description = document.createElement('p');
  description.textContent = item.description;
  const chips = document.createElement('div');
  chips.className = 'chip-row';
  [item.branch, item.semester].forEach((label) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = label;
    chips.appendChild(chip);
  });

  const actions = document.createElement('div');
  actions.className = 'resource-actions';
  const bookmark = document.createElement('button');
  bookmark.className = 'ghost-btn action-btn bookmark-btn';
  bookmark.type = 'button';
  bookmark.dataset.resourceId = item.id;
  bookmark.setAttribute('aria-pressed', String(window.rnBookmarkedResourceIds?.has(item.id) || false));
  bookmark.disabled = window.rnBookmarkError || false;
  bookmark.textContent = window.rnBookmarkedResourceIds?.has(item.id) ? 'Saved' : 'Save';
  if (window.rnBookmarkError) bookmark.title = 'Saved resources are unavailable right now.';
  actions.appendChild(bookmark);

  const report = document.createElement('button');
  report.className = 'ghost-btn action-btn report-resource-btn';
  report.type = 'button';
  report.dataset.resourceId = item.id;
  report.dataset.resourceTitle = item.title;
  report.textContent = 'Report';
  report.setAttribute('aria-label', `Report ${item.title}`);
  actions.appendChild(report);

  if (item.fileUrl) {
    const preview = document.createElement('a');
    preview.className = 'ghost-btn action-btn resource-preview-btn';
    preview.href = '#';
    preview.dataset.resourceId = item.id;
    preview.dataset.resourceTitle = item.title;
    preview.dataset.resourceFileName = item.fileName || '';
    preview.append(window.RNButtonIcons.create('preview'), document.createTextNode('Preview'));
    const download = document.createElement('a');
    download.className = 'primary-btn download-btn';
    const extension = item.fileType.toLowerCase() === 'file' ? 'pdf' : item.fileType.toLowerCase();
    const fileName = item.fileName || `${item.title}.${extension}`;
    download.href = '#';
    download.download = fileName;
    download.dataset.resourceId = item.id;
    download.dataset.resourceTitle = item.title;
    download.dataset.resourceFileName = fileName;
    download.append(window.RNButtonIcons.create('download'), document.createTextNode('Download'));
    actions.append(preview, download);
  } else {
    const unavailable = document.createElement('span');
    unavailable.className = 'meta';
    unavailable.textContent = 'File not available';
    actions.appendChild(unavailable);
  }

  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.style.marginTop = '1rem';
  const subject = document.createElement('span');
  subject.textContent = item.subject;
  const downloads = document.createElement('span');
  downloads.textContent = `${item.downloads} downloads`;
  meta.append(subject, downloads);
  card.append(header, title, description, chips, actions, meta);
  return card;
}

function getSignedDownloadUrl(resource) {
  const client = window.rnSupabaseClient;
  if (!client || !resource?.id) {
    return Promise.reject(new Error('Sign in to access this study material.'));
  }
  return client.functions.invoke('download-resource', {
    body: {
      resource_id: resource.id,
      resourceId: resource.id
    }
  }).then(({ data, error }) => {
    if (error) throw error;
    if (!data?.url) throw new Error('This resource is not available for download.');
    return data.url;
  });
}

async function triggerResourcePreview(resource) {
  if (!resource) {
    showToast('The requested resource is unavailable.', 'error');
    return;
  }

  try {
    const previewUrl = await getSignedDownloadUrl(resource);
    await recordResourceView(resource.id);
    window.location.assign(previewUrl);
  } catch (error) {
    console.error('Protected resource preview failed:', error);
    showToast(error?.message || 'The resource preview could not be opened.', 'error');
  }
}

async function triggerResourceDownload(resource) {
  if (!resource) {
    showToast('The requested resource is unavailable.', 'error');
    return;
  }

  try {
    const finalUrl = await getSignedDownloadUrl(resource);
    if (!finalUrl || finalUrl === '#') {
      throw new Error('This resource is not available for download.');
    }

    const anchor = document.createElement('a');
    anchor.href = finalUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.download = resource.fileName || `${resource.title}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    showToast('Download started.', 'success');
  } catch (error) {
    console.error('Protected download failed:', error);
    showToast(error?.message || 'The resource could not be downloaded.', 'error');
  }
}

function renderResourceCards(containerSelector, items = []) {
  document.querySelectorAll(containerSelector).forEach((container) => {
    container.replaceChildren();
    if (!items.length) {
      const emptyState = document.createElement('div');
      emptyState.className = 'empty-state';
      emptyState.append('No matching published resources are available. ');
      const requestLink = document.createElement('a');
      requestLink.href = 'contact.html';
      requestLink.textContent = 'Request this material';
      emptyState.appendChild(requestLink);
      container.appendChild(emptyState);
      return;
    }
    items.forEach((item) => container.appendChild(createResourceCard(item)));
    window.dispatchEvent(new CustomEvent('rn-dynamic-content', { detail: container }));
  });
}

function populateResourceFilters(items, taxonomy) {
  const branchSelect = document.getElementById('resourceBranchFilter');
  if (branchSelect) {
    const branches = taxonomy.branches.length
      ? taxonomy.branches.map((branch) => [branch.id, branch.name])
      : [...new Map(items.filter((item) => item.branchId).map((item) => [item.branchId, item.branch])).entries()];
    branchSelect.replaceChildren(new Option('All branches', ''));
    branches.forEach(([id, name]) => branchSelect.add(new Option(name, id)));
  }

  const semesterSelect = document.getElementById('resourceSemesterFilter');
  if (semesterSelect) {
    const semesters = taxonomy.semesters.length
      ? taxonomy.semesters.map((semester) => [semester.id, semester.name])
      : [...new Map(items.filter((item) => item.semesterId).map((item) => [item.semesterId, item.semester])).entries()];
    semesterSelect.replaceChildren(new Option('All semesters', ''));
    semesters.forEach(([id, name]) => semesterSelect.add(new Option(name, id)));
  }

  const typeSelect = document.getElementById('resourceTypeFilter');
  if (typeSelect) {
    typeSelect.replaceChildren(new Option('All types', ''));
    (taxonomy.types || []).forEach((type) => typeSelect.add(new Option(type, type)));
  }

  const unitSelect = document.getElementById('resourceUnitFilter');
  if (unitSelect) {
    unitSelect.replaceChildren(new Option('All units', ''));
    (taxonomy.units || []).forEach((unit) => unitSelect.add(new Option(unit, unit)));
    unitSelect.disabled = taxonomy.unitColumnAvailable === false;
    if (taxonomy.unitColumnAvailable === false) {
      unitSelect.replaceChildren(new Option('Apply database migration to filter units', ''));
    }
  }

  const yearSelect = document.getElementById('resourceYearFilter');
  if (yearSelect) {
    yearSelect.replaceChildren(new Option('All academic years', ''));
    (taxonomy.academicYears || []).forEach((year) => yearSelect.add(new Option(year, year)));
  }
}

function filterResourceList() {
  const query = document.getElementById('resourceSearch')?.value.trim().toLowerCase() || '';
  const params = new URLSearchParams(window.location.search);
  const branchId = document.getElementById('resourceBranchFilter')?.value || params.get('branch') || '';
  const semesterId = document.getElementById('resourceSemesterFilter')?.value || params.get('semester') || '';
  const resourceType = document.getElementById('resourceTypeFilter')?.value || params.get('type') || '';
  const pageName = window.location.pathname.split('/').pop().replace(/\.html$/i, '') || 'index';
  const pageResourceTypes = {
    notes: 'Notes',
    pyq: 'PYQ',
    'question-bank': 'Question Bank',
    assignments: 'Assignment',
    'lab-manuals': 'Lab Manual',
    syllabus: 'Syllabus'
  };
  const expectedType = pageResourceTypes[pageName];
  const subjectIdentifier = pageName === 'subject' ? params.get('id') || '' : '';
  const subjectSlug = subjectIdentifier.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const filtered = (window.rnResources || []).filter((item) => {
    const text = `${item.title} ${item.description} ${item.subject} ${item.type} ${item.branch} ${item.semester} ${item.tags.join(' ')}`.toLowerCase();
    return (!query || text.includes(query))
      && (!branchId || item.branchId === branchId)
      && (!semesterId || item.semesterId === semesterId)
      && (!document.getElementById('showBookmarkedResources')?.classList.contains('active')
        || window.rnBookmarkedResourceIds?.has(item.id))
      && (!resourceType || item.type.toLowerCase() === resourceType.toLowerCase())
      && (!expectedType || item.type.toLowerCase() === expectedType.toLowerCase())
      && (!subjectIdentifier || item.subjectId === subjectIdentifier
        || (item.subjectId && item.subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === subjectSlug));
  });
  window.rnFilteredResources = filtered;
  window.rnResourceDisplayLimit = pageName === 'index' ? 6 : 12;
  const visible = filtered.slice(0, window.rnResourceDisplayLimit);
  renderResourceCards('.resource-list:not(#searchResults)', visible);
  const resultCount = document.getElementById('resourceResultCount');
  if (resultCount) {
    resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'resource' : 'resources'} found`;
  }
  const loadMore = document.getElementById('resourceLoadMore');
  if (loadMore) {
    loadMore.hidden = pageName === 'index' || visible.length >= filtered.length;
  }
}

const RESOURCE_PAGE_SIZE = 12;
let resourcePage = 0;
let resourceTotal = 0;
let resourceRequestId = 0;
let resourceSearchTimer;

function isResourceIndexPage() {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.endsWith('/resources.html') || path.endsWith('/resources');
}

function getResourcePageName() {
  return window.location.pathname.split('/').pop().replace(/\.html$/i, '') || 'index';
}

function isPaginatedResourcePage() {
  return isResourceIndexPage()
    || getResourcePageName() === 'subject'
    || ['notes', 'pyq', 'question-bank', 'assignments', 'lab-manuals', 'syllabus'].includes(getResourcePageName());
}

function ensureResourcePagingControls() {
  const list = document.querySelector('.resource-list:not(#searchResults)');
  if (!list) return;
  if (!document.getElementById('resourceResultCount')) {
    const status = document.createElement('p');
    status.id = 'resourceResultCount';
    status.className = 'meta';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    list.before(status);
  }
  if (!document.getElementById('resourceLoadMore')) {
    const button = document.createElement('button');
    button.id = 'resourceLoadMore';
    button.className = 'secondary-btn';
    button.type = 'button';
    button.textContent = 'Load more';
    button.hidden = true;
    list.after(button);
    button.addEventListener('click', () => loadResourcePage({ reset: false }));
  }
}

function getResourceSearchTerm() {
  return (document.getElementById('resourceSearch')?.value || '').trim();
}

function escapeResourceSearchTerm(value) {
  return value.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
}

async function findResourceSearchIds(client, searchTerm) {
  if (!searchTerm) return { branchIds: [], semesterIds: [], subjectIds: [] };
  const pattern = `%${searchTerm}%`;
  const [branches, semesters, subjects] = await Promise.all([
    client.from('branches').select('id').ilike('name', pattern).eq('is_active', true),
    client.from('semesters').select('id').ilike('name', pattern),
    client.from('subjects').select('id').ilike('name', pattern).eq('is_active', true)
  ]);
  const failed = [branches, semesters, subjects].find((result) => result.error);
  if (failed?.error) throw failed.error;
  return {
    branchIds: (branches.data || []).map((row) => row.id),
    semesterIds: (semesters.data || []).map((row) => row.id),
    subjectIds: (subjects.data || []).map((row) => row.id)
  };
}

async function loadResourcePage({ reset = true } = {}) {
  const client = window.rnSupabaseClient;
  const resultCount = document.getElementById('resourceResultCount');
  const list = document.querySelector('.resource-list:not(#searchResults)');
  const loadMore = document.getElementById('resourceLoadMore');
  if (!client || !list) return;

  if (reset) {
    resourcePage = 0;
    resourceTotal = 0;
    resourceRequestId += 1;
    window.rnResources = [];
    list.textContent = 'Loading resources...';
  }
  const requestId = resourceRequestId;
  const rawSearchTerm = getResourceSearchTerm();
  const searchTerm = escapeResourceSearchTerm(getResourceSearchTerm());
  const branchId = document.getElementById('resourceBranchFilter')?.value || '';
  const semesterId = document.getElementById('resourceSemesterFilter')?.value || '';
  const resourceType = document.getElementById('resourceTypeFilter')?.value || '';
  const unit = document.getElementById('resourceUnitFilter')?.value || '';
  const academicYear = document.getElementById('resourceYearFilter')?.value || '';
  const dateFrom = document.getElementById('resourceDateFrom')?.value || '';
  const dateTo = document.getElementById('resourceDateTo')?.value || '';
  const sort = document.getElementById('resourceSort')?.value || 'newest';
  const bookmarkedOnly = document.getElementById('showBookmarkedResources')?.classList.contains('active') || false;
  const pageName = getResourcePageName();
  const pageResourceTypes = {
    notes: 'Notes',
    pyq: 'PYQ',
    'question-bank': 'Question Bank',
    assignments: 'Assignment',
    'lab-manuals': 'Lab Manual',
    syllabus: 'Syllabus'
  };
  const expectedType = pageResourceTypes[pageName];
  const subjectId = pageName === 'subject' ? new URLSearchParams(window.location.search).get('id') : '';

  if (loadMore) loadMore.disabled = true;
  if (!reset && resultCount) resultCount.textContent = 'Loading more resources...';

  try {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      window.rnResources = [];
      renderResourceCards('.resource-list:not(#searchResults)', []);
      if (resultCount) resultCount.textContent = 'The upload start date must be on or before the end date.';
      if (loadMore) loadMore.hidden = true;
      return;
    }

    if (rawSearchTerm && !searchTerm) {
      window.rnResources = [];
      resourceTotal = 0;
      renderResourceCards('.resource-list:not(#searchResults)', []);
      if (resultCount) resultCount.textContent = '0 resources found';
      if (loadMore) loadMore.hidden = true;
      return;
    }

    const matchedIds = await findResourceSearchIds(client, searchTerm);
    if (requestId !== resourceRequestId) return;
    const unitColumn = window.rnResourceUnitColumnAvailable === false ? '' : ', unit';
    let query = client.from('resources')
      .select(`id, title, description, branch_id, semester_id, subject_id, resource_type, academic_year${unitColumn}, file_url, file_name, file_type, download_count, created_at, tags, branches(name), semesters(name), subjects(name)`, { count: 'exact' })
      .eq('status', 'published');

    if (branchId) query = query.eq('branch_id', branchId);
    if (semesterId) query = query.eq('semester_id', semesterId);
    if (resourceType) query = query.eq('resource_type', resourceType);
    if (unit && window.rnResourceUnitColumnAvailable !== false) query = query.eq('unit', unit);
    if (academicYear) query = query.eq('academic_year', academicYear);
    if (dateFrom) query = query.gte('created_at', new Date(`${dateFrom}T00:00:00`).toISOString());
    if (dateTo) {
      const inclusiveEnd = new Date(`${dateTo}T00:00:00`);
      inclusiveEnd.setDate(inclusiveEnd.getDate() + 1);
      query = query.lt('created_at', inclusiveEnd.toISOString());
    }
    if (expectedType) query = query.eq('resource_type', expectedType);
    if (subjectId) query = query.eq('subject_id', subjectId);
    if (bookmarkedOnly) {
      const savedIds = [...(window.rnBookmarkedResourceIds || [])];
      if (!savedIds.length) {
        window.rnResources = [];
        resourceTotal = 0;
        renderResourceCards('.resource-list:not(#searchResults)', []);
        if (resultCount) resultCount.textContent = '0 resources found';
        if (loadMore) loadMore.hidden = true;
        return;
      }
      query = query.in('id', savedIds);
    }

    if (searchTerm) {
      const orFilters = [`title.ilike.%${searchTerm}%`, `description.ilike.%${searchTerm}%`];
      if (matchedIds.subjectIds.length) orFilters.push(`subject_id.in.(${matchedIds.subjectIds.join(',')})`);
      if (matchedIds.branchIds.length) orFilters.push(`branch_id.in.(${matchedIds.branchIds.join(',')})`);
      if (matchedIds.semesterIds.length) orFilters.push(`semester_id.in.(${matchedIds.semesterIds.join(',')})`);
      query = query.or(orFilters.join(','));
    }

    if (sort === 'popular') query = query.order('download_count', { ascending: false });
    else if (sort === 'title') query = query.order('title', { ascending: true });
    else query = query.order('created_at', { ascending: false });
    query = query.order('id', { ascending: true }).range(
      resourcePage * RESOURCE_PAGE_SIZE,
      resourcePage * RESOURCE_PAGE_SIZE + RESOURCE_PAGE_SIZE - 1
    );

    const { data, error, count } = await query;
    if (error) throw error;
    if (requestId !== resourceRequestId) return;

    const pageItems = (data || []).map(mapSupabaseResource);
    const existingIds = new Set((window.rnResources || []).map((item) => item.id));
    window.rnResources = reset
      ? pageItems
      : [...(window.rnResources || []), ...pageItems.filter((item) => !existingIds.has(item.id))];
    resourceTotal = count || 0;
    resourcePage += 1;
    renderResourceCards('.resource-list:not(#searchResults)', window.rnResources);
    if (resultCount) {
      const shown = window.rnResources.length;
      resultCount.textContent = `Showing ${shown} of ${resourceTotal} ${resourceTotal === 1 ? 'resource' : 'resources'}`;
    }
    if (loadMore) loadMore.hidden = window.rnResources.length >= resourceTotal;
    window.rnResourceError = '';
  } catch (error) {
    if (requestId !== resourceRequestId) return;
    console.error('Resource page request failed:', error);
    if (reset) {
      list.replaceChildren();
      const state = document.createElement('div');
      state.className = 'empty-state';
      state.textContent = 'Unable to load resources. Check your connection and retry.';
      const retry = document.createElement('button');
      retry.className = 'secondary-btn';
      retry.type = 'button';
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => loadResourcePage());
      state.appendChild(retry);
      list.appendChild(state);
    }
    if (resultCount) resultCount.textContent = 'Resource loading failed.';
  } finally {
    if (requestId === resourceRequestId && loadMore) loadMore.disabled = false;
  }
}

function updateBookmarkButton(button, saved) {
  button.textContent = saved ? 'Saved' : 'Save';
  button.setAttribute('aria-pressed', String(saved));
}

async function loadResourceBookmarks(client) {
  const { data: { session } = {}, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  window.rnBookmarkUserId = session?.user?.id || null;
  if (window.rnBookmarkUserId) {
    const { data, error } = await client
      .from('bookmarks')
      .select('resource_id')
      .eq('user_id', window.rnBookmarkUserId);
    if (error) throw error;
    window.rnBookmarkedResourceIds = new Set((data || []).map((bookmark) => bookmark.resource_id));
    return;
  }

  const storedBookmarks = localStorage.getItem('raisoni-nexus-bookmarks');
  let parsedBookmarks = [];
  try {
    parsedBookmarks = storedBookmarks ? JSON.parse(storedBookmarks) : [];
  } catch {
    throw new Error('Saved resources in this browser could not be read. Clear this browser’s saved-resource data and try again.');
  }
  if (!Array.isArray(parsedBookmarks) || parsedBookmarks.some((id) => typeof id !== 'string')) {
    throw new Error('Saved resources in this browser are invalid. Clear this browser’s saved-resource data and try again.');
  }
  window.rnBookmarkedResourceIds = new Set(parsedBookmarks);
}

async function toggleResourceBookmark(button) {
  const resourceId = button.dataset.resourceId;
  if (!resourceId || window.rnBookmarkError) return;
  button.disabled = true;
  const isSaved = window.rnBookmarkedResourceIds.has(resourceId);
  try {
    if (window.rnBookmarkUserId) {
      const query = window.rnSupabaseClient.from('bookmarks');
      const result = isSaved
        ? await query.delete().eq('user_id', window.rnBookmarkUserId).eq('resource_id', resourceId)
        : await query.insert({ user_id: window.rnBookmarkUserId, resource_id: resourceId });
      if (result.error) throw result.error;
    } else {
      const bookmarks = new Set(window.rnBookmarkedResourceIds);
      isSaved ? bookmarks.delete(resourceId) : bookmarks.add(resourceId);
      localStorage.setItem('raisoni-nexus-bookmarks', JSON.stringify([...bookmarks]));
    }

    isSaved ? window.rnBookmarkedResourceIds.delete(resourceId) : window.rnBookmarkedResourceIds.add(resourceId);
    updateBookmarkButton(button, !isSaved);
    if (isResourceIndexPage()) await loadResourcePage();
    else filterResourceList();
    showToast(isSaved ? 'Saved resource removed.' : 'Resource saved.', 'success');
  } catch (error) {
    console.error('Resource bookmark update failed:', error);
    showToast(error?.message || 'Could not update saved resources.', 'error');
  } finally {
    button.disabled = false;
  }
}

function syncResourceFilterParam(name, value) {
  const params = new URLSearchParams(window.location.search);
  if (value) params.set(name, value);
  else params.delete(name);
  const query = params.toString();
  window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
}

function notifyResourcesLoaded(errorMessage = '', taxonomy = { branches: [], semesters: [], subjects: [] }) {
  window.rnResourceError = errorMessage;
  window.dispatchEvent(new CustomEvent('rn-resources-loaded', {
    detail: {
      items: window.rnResources || [],
      branches: taxonomy.branches,
      semesters: taxonomy.semesters,
      subjects: taxonomy.subjects,
      types: taxonomy.types || [],
      error: errorMessage
    }
  }));
}

async function loadResourceTaxonomy(client) {
  const [branchResult, semesterResult, subjectResult, typeResult] = await Promise.all([
    client.from('branches').select('id, name').eq('is_active', true).order('name'),
    client.from('semesters').select('id, name, number').order('number'),
    client.from('subjects').select('id, name, branch_id, semester_id').eq('is_active', true).order('name'),
    client.from('resources').select('resource_type').eq('status', 'published').not('resource_type', 'is', null).limit(1000)
  ]);
  if (branchResult.error) console.error('Branch filter fetch failed:', branchResult.error.message);
  if (semesterResult.error) console.error('Semester filter fetch failed:', semesterResult.error.message);
  if (subjectResult.error) console.error('Subject filter fetch failed:', subjectResult.error.message);
  if (typeResult.error) console.error('Resource type filter fetch failed:', typeResult.error.message);
  let metadataResult = await client.from('resources')
    .select('unit, academic_year')
    .eq('status', 'published')
    .limit(1000);
  let unitColumnAvailable = true;
  if (metadataResult.error && ['42703', 'PGRST204'].includes(metadataResult.error.code)) {
    unitColumnAvailable = false;
    metadataResult = await client.from('resources')
      .select('academic_year')
      .eq('status', 'published')
      .limit(1000);
  }
  if (metadataResult.error) console.error('Resource filter values could not be loaded:', metadataResult.error.message);
  return {
    branches: branchResult.data || [],
    semesters: semesterResult.data || [],
    subjects: subjectResult.data || [],
    types: [...new Set((typeResult.data || []).map((row) => row.resource_type).filter(Boolean))],
    units: [...new Set((metadataResult.data || []).map((row) => row.unit).filter(Boolean))].sort(),
    academicYears: [...new Set((metadataResult.data || []).map((row) => row.academic_year).filter(Boolean))].sort().reverse(),
    unitColumnAvailable
  };
}

async function loadResources() {
  const client = window.rnSupabaseClient;
  if (!client) {
    window.rnResources = [];
    notifyResourcesLoaded('Resources are unavailable until Supabase is configured.');
    document.querySelectorAll('.resource-list').forEach((container) => {
      container.textContent = window.rnResourceError;
    });
    return;
  }

  const taxonomy = await loadResourceTaxonomy(client);

  const params = new URLSearchParams(window.location.search);
  if (getResourcePageName() === 'search') {
    notifyResourcesLoaded('', taxonomy);
    return;
  }
  if (isPaginatedResourcePage()) {
    ensureResourcePagingControls();
    try {
      await loadResourceBookmarks(client);
    } catch (bookmarkError) {
      window.rnBookmarkError = true;
      window.rnBookmarkedResourceIds = new Set();
      console.error('Saved resources could not be loaded:', bookmarkError);
      showToast(bookmarkError?.message || 'Saved resources could not be loaded.', 'error');
    }

    if (isResourceIndexPage()) populateResourceFilters([], taxonomy);
    window.rnResourceUnitColumnAvailable = taxonomy.unitColumnAvailable;
    const branchFilter = document.getElementById('resourceBranchFilter');
    const semesterFilter = document.getElementById('resourceSemesterFilter');
    const typeFilter = document.getElementById('resourceTypeFilter');
    const unitFilter = document.getElementById('resourceUnitFilter');
    const yearFilter = document.getElementById('resourceYearFilter');
    const dateFromFilter = document.getElementById('resourceDateFrom');
    const dateToFilter = document.getElementById('resourceDateTo');
    const searchFilter = document.getElementById('resourceSearch');
    const sortFilter = document.getElementById('resourceSort');
    if (branchFilter && params.has('branch')) branchFilter.value = params.get('branch');
    if (semesterFilter && params.has('semester')) semesterFilter.value = params.get('semester');
    if (typeFilter && params.has('type')) typeFilter.value = params.get('type');
    if (unitFilter && params.has('unit')) unitFilter.value = params.get('unit');
    if (yearFilter && params.has('academic_year')) yearFilter.value = params.get('academic_year');
    if (dateFromFilter && params.has('date_from')) dateFromFilter.value = params.get('date_from');
    if (dateToFilter && params.has('date_to')) dateToFilter.value = params.get('date_to');
    if (unitFilter && taxonomy.unitColumnAvailable === false && params.has('unit')) {
      params.delete('unit');
      window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`);
    }
    if (searchFilter && params.has('q')) searchFilter.value = params.get('q') || '';
    if (sortFilter && params.has('sort')) sortFilter.value = params.get('sort') || 'newest';
    await loadResourcePage();
    notifyResourcesLoaded('', taxonomy);

    const pendingAction = params.get('resource_action');
    const pendingResourceId = params.get('resource_id');
    if (pendingAction && pendingResourceId) {
      params.delete('resource_action');
      params.delete('resource_id');
      const cleanedUrl = new URL(window.location.href);
      cleanedUrl.search = params.toString();
      window.history.replaceState({}, '', cleanedUrl);
      const { data: pendingRow, error: pendingError } = await client
        .from('resources')
        .select('id, title, description, branch_id, semester_id, subject_id, resource_type, file_url, file_name, file_type, download_count, created_at, tags, branches(name), semesters(name), subjects(name)')
        .eq('id', pendingResourceId)
        .eq('status', 'published')
        .maybeSingle();
      if (pendingError || !pendingRow) {
        showToast('The requested resource is unavailable.', 'error');
      } else if (pendingAction === 'preview') {
        await triggerResourcePreview(mapSupabaseResource(pendingRow));
      } else if (pendingAction === 'download') {
        await triggerResourceDownload(mapSupabaseResource(pendingRow));
      } else if (pendingAction === 'report') {
        openResourceReport(mapSupabaseResource(pendingRow));
      }
    }
    return;
  }

  let resourceQuery = client
    .from('resources')
    .select('id, title, description, branch_id, semester_id, subject_id, resource_type, file_url, file_name, file_type, download_count, created_at, tags, branches(name), semesters(name), subjects(name)')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .range(0, 499);
  if (params.get('branch')) resourceQuery = resourceQuery.eq('branch_id', params.get('branch'));
  if (params.get('semester')) resourceQuery = resourceQuery.eq('semester_id', params.get('semester'));
  if (params.get('type')) resourceQuery = resourceQuery.eq('resource_type', params.get('type'));
  const { data, error } = await resourceQuery;

  if (error) {
    console.error('Supabase resource error:', error.message);
    window.rnResources = [];
    notifyResourcesLoaded('Unable to load resources. Check the database setup and try again.', taxonomy);
    document.querySelectorAll('.resource-list').forEach((container) => {
      container.textContent = 'Unable to load resources. Check the database setup and try again.';
    });
    return;
  }

  window.rnResources = (data || []).map(mapSupabaseResource);
  window.rnBookmarkError = false;
  try {
    await loadResourceBookmarks(client);
  } catch (bookmarkError) {
    window.rnBookmarkError = true;
    window.rnBookmarkedResourceIds = new Set();
    console.error('Saved resources could not be loaded:', bookmarkError);
    showToast(bookmarkError?.message || 'Saved resources could not be loaded.', 'error');
  }

  populateResourceFilters(window.rnResources, taxonomy);
  const branchFilter = document.getElementById('resourceBranchFilter');
  const semesterFilter = document.getElementById('resourceSemesterFilter');
  const typeFilter = document.getElementById('resourceTypeFilter');
  const searchFilter = document.getElementById('resourceSearch');
  if (branchFilter && params.has('branch')) branchFilter.value = params.get('branch');
  if (semesterFilter && params.has('semester')) semesterFilter.value = params.get('semester');
  if (typeFilter && params.has('type')) typeFilter.value = params.get('type');
  if (searchFilter && params.has('q')) searchFilter.value = params.get('q') || '';
  filterResourceList();
  notifyResourcesLoaded('', taxonomy);

  const pendingAction = params.get('resource_action');
  const pendingResourceId = params.get('resource_id');
  if (pendingAction && pendingResourceId) {
    params.delete('resource_action');
    params.delete('resource_id');
    const cleanedUrl = new URL(window.location.href);
    cleanedUrl.search = params.toString();
    window.history.replaceState({}, '', cleanedUrl);

    const { data: pendingRow, error: pendingError } = await client
      .from('resources')
      .select('id, title, description, branch_id, semester_id, subject_id, resource_type, file_url, file_name, file_type, download_count, created_at, tags, branches(name), semesters(name), subjects(name)')
      .eq('id', pendingResourceId)
      .eq('status', 'published')
      .maybeSingle();
    if (pendingError || !pendingRow) {
      showToast('The requested resource is unavailable.', 'error');
    } else if (pendingAction === 'preview') {
      await triggerResourcePreview(mapSupabaseResource(pendingRow));
    } else if (pendingAction === 'download') {
      await triggerResourceDownload(mapSupabaseResource(pendingRow));
    } else if (pendingAction === 'report') {
      openResourceReport(mapSupabaseResource(pendingRow));
    }
  }
}

document.addEventListener('click', async (event) => {
  const link = event.target instanceof Element
    ? event.target.closest('.download-btn[data-resource-id], .resource-preview-btn[data-resource-id], .bookmark-btn[data-resource-id], .report-resource-btn[data-resource-id]')
    : null;
  if (!link) return;

  event.preventDefault();
  if (link.classList.contains('bookmark-btn')) {
    await toggleResourceBookmark(link);
    return;
  }

  const requestedAction = link.classList.contains('report-resource-btn')
    ? 'report'
    : link.classList.contains('resource-preview-btn') ? 'preview' : 'download';
  const resourceId = link.dataset.resourceId;
  const resource = (window.rnResources || []).find((item) => item.id === resourceId) || {
    id: resourceId,
    title: link.dataset.resourceTitle || 'Resource',
    fileName: link.dataset.resourceFileName || '',
    fileType: 'PDF'
  };

  if (!window.rnSupabaseClient) {
    showToast('Resource access is unavailable until Supabase is configured.', 'error');
    return;
  }

  const { data: { session } = {}, error: sessionError } = await window.rnSupabaseClient.auth.getSession();
  if (sessionError) {
    console.error('Resource action session lookup failed:', sessionError.message);
    showToast('Unable to verify your sign-in. Please try again.', 'error');
    return;
  }
  if (!session) {
    const returnUrl = new URL(window.location.href);
    returnUrl.searchParams.set('resource_action', requestedAction);
    returnUrl.searchParams.set('resource_id', resource.id);
    const loginUrl = new URL('/login.html', window.location.origin);
    loginUrl.searchParams.set('next', `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`);
    window.location.assign(loginUrl.href);
    return;
  }

  if (requestedAction === 'report') {
    openResourceReport(resource);
  } else if (requestedAction === 'preview') {
    await triggerResourcePreview(resource);
  } else {
    await triggerResourceDownload(resource);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('resourceSearch')?.addEventListener('input', (event) => {
    syncResourceFilterParam('q', event.target.value.trim());
    clearTimeout(resourceSearchTimer);
    resourceSearchTimer = setTimeout(() => {
      if (isResourceIndexPage()) loadResourcePage();
      else filterResourceList();
    }, 250);
  });
  document.getElementById('resourceBranchFilter')?.addEventListener('change', (event) => {
    syncResourceFilterParam('branch', event.target.value);
    if (isResourceIndexPage()) loadResourcePage();
    else filterResourceList();
  });
  document.getElementById('resourceSemesterFilter')?.addEventListener('change', (event) => {
    syncResourceFilterParam('semester', event.target.value);
    if (isResourceIndexPage()) loadResourcePage();
    else filterResourceList();
  });
  document.getElementById('resourceTypeFilter')?.addEventListener('change', (event) => {
    syncResourceFilterParam('type', event.target.value);
    if (isResourceIndexPage()) loadResourcePage();
    else filterResourceList();
  });
  [
    ['resourceUnitFilter', 'unit'],
    ['resourceYearFilter', 'academic_year'],
    ['resourceDateFrom', 'date_from'],
    ['resourceDateTo', 'date_to']
  ].forEach(([id, param]) => {
    document.getElementById(id)?.addEventListener('change', (event) => {
      syncResourceFilterParam(param, event.target.value);
      if (isResourceIndexPage()) loadResourcePage();
    });
  });
  document.getElementById('resourceSort')?.addEventListener('change', (event) => {
    syncResourceFilterParam('sort', event.target.value === 'newest' ? '' : event.target.value);
    loadResourcePage();
  });
  document.getElementById('showBookmarkedResources')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    const active = button.classList.toggle('active');
    button.setAttribute('aria-pressed', String(active));
    if (isResourceIndexPage()) loadResourcePage();
    else filterResourceList();
  });
  document.getElementById('clearResourceFilters')?.addEventListener('click', () => {
    document.getElementById('resourceSearch').value = '';
    document.getElementById('resourceBranchFilter').value = '';
    document.getElementById('resourceSemesterFilter').value = '';
    document.getElementById('resourceSearch').value = '';
    const typeFilter = document.getElementById('resourceTypeFilter');
    if (typeFilter) typeFilter.value = '';
    const unitFilter = document.getElementById('resourceUnitFilter');
    const yearFilter = document.getElementById('resourceYearFilter');
    const dateFromFilter = document.getElementById('resourceDateFrom');
    const dateToFilter = document.getElementById('resourceDateTo');
    if (unitFilter) unitFilter.value = '';
    if (yearFilter) yearFilter.value = '';
    if (dateFromFilter) dateFromFilter.value = '';
    if (dateToFilter) dateToFilter.value = '';
    const params = new URLSearchParams(window.location.search);
    params.delete('branch');
    params.delete('semester');
    params.delete('type');
    params.delete('unit');
    params.delete('academic_year');
    params.delete('date_from');
    params.delete('date_to');
    params.delete('q');
    params.delete('sort');
    const query = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    const savedFilter = document.getElementById('showBookmarkedResources');
    savedFilter?.classList.remove('active');
    savedFilter?.setAttribute('aria-pressed', 'false');
    if (isResourceIndexPage()) loadResourcePage();
    else filterResourceList();
  });
  document.getElementById('resourceLoadMore')?.addEventListener('click', () => {
    loadResourcePage({ reset: false });
  });
  loadResources();
});
