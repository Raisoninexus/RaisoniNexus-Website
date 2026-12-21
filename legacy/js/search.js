const SEARCH_PAGE_SIZE = 12;
let searchTaxonomy = { branches: [], semesters: [], types: [] };
let searchPage = 0;
let searchTotal = 0;
let searchRequestId = 0;
let searchTimer;

function populateSearchFilters(taxonomy) {
  const branch = document.getElementById('filterBranch');
  const semester = document.getElementById('filterSemester');
  const type = document.getElementById('filterType');
  branch.replaceChildren(new Option('All branches', ''));
  semester.replaceChildren(new Option('All semesters', ''));
  type.replaceChildren(new Option('All types', ''));
  searchTaxonomy.branches.forEach((item) => branch.add(new Option(item.name, item.id)));
  searchTaxonomy.semesters.forEach((item) => semester.add(new Option(item.name, item.id)));
  searchTaxonomy.types.forEach((item) => type.add(new Option(item, item)));

  const params = new URLSearchParams(window.location.search);
  document.getElementById('searchInput').value = params.get('q') || '';
  if (params.has('branch')) {
    const option = [...branch.options].find((item) => item.value === params.get('branch') || item.textContent === params.get('branch'));
    if (option) branch.value = option.value;
  }
  if (params.has('semester')) {
    const option = [...semester.options].find((item) => item.value === params.get('semester') || item.textContent === params.get('semester'));
    if (option) semester.value = option.value;
  }
  if (params.has('type')) type.value = params.get('type') || '';
}

function syncSearchUrl() {
  const params = new URLSearchParams(window.location.search);
  const fields = [
    ['q', document.getElementById('searchInput').value.trim()],
    ['branch', document.getElementById('filterBranch').value],
    ['semester', document.getElementById('filterSemester').value],
    ['type', document.getElementById('filterType').value]
  ];
  fields.forEach(([key, value]) => value ? params.set(key, value) : params.delete(key));
  const query = params.toString();
  window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
}

function sanitizeSearchTerm(value) {
  return value.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
}

async function findSearchMatches(client, term) {
  if (!term) return { branchIds: [], semesterIds: [], subjectIds: [] };
  const pattern = `%${term}%`;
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

async function handleSearchQuery({ reset = true } = {}) {
  const client = window.rnSupabaseClient;
  const results = document.getElementById('searchResults');
  const status = document.getElementById('searchResultCount');
  const loadMore = document.getElementById('searchLoadMore');
  if (!client || !results) return;

  if (reset) {
    searchPage = 0;
    searchTotal = 0;
    searchRequestId += 1;
    results.textContent = 'Searching resources...';
  }
  const requestId = searchRequestId;
  const rawTerm = document.getElementById('searchInput').value.trim();
  const term = sanitizeSearchTerm(rawTerm);
  const branchId = document.getElementById('filterBranch').value;
  const semesterId = document.getElementById('filterSemester').value;
  const type = document.getElementById('filterType').value;
  if (loadMore) loadMore.disabled = true;
  if (!reset && status) status.textContent = 'Loading more results...';

  try {
    if (rawTerm && !term) {
      renderResourceCards('#searchResults', []);
      if (status) status.textContent = '0 resources found';
      if (loadMore) loadMore.hidden = true;
      return;
    }

    const matches = await findSearchMatches(client, term);
    if (requestId !== searchRequestId) return;
    let query = client.from('resources')
      .select('id, title, description, branch_id, semester_id, subject_id, resource_type, file_url, file_name, file_type, download_count, created_at, tags, branches(name), semesters(name), subjects(name)', { count: 'exact' })
      .eq('status', 'published');
    if (branchId) query = query.eq('branch_id', branchId);
    if (semesterId) query = query.eq('semester_id', semesterId);
    if (type) query = query.eq('resource_type', type);
    if (term) {
      const filters = [`title.ilike.%${term}%`, `description.ilike.%${term}%`];
      if (matches.branchIds.length) filters.push(`branch_id.in.(${matches.branchIds.join(',')})`);
      if (matches.semesterIds.length) filters.push(`semester_id.in.(${matches.semesterIds.join(',')})`);
      if (matches.subjectIds.length) filters.push(`subject_id.in.(${matches.subjectIds.join(',')})`);
      query = query.or(filters.join(','));
    }
    query = query.order('created_at', { ascending: false }).order('id', { ascending: true })
      .range(searchPage * SEARCH_PAGE_SIZE, searchPage * SEARCH_PAGE_SIZE + SEARCH_PAGE_SIZE - 1);

    const { data, error, count } = await query;
    if (error) throw error;
    if (requestId !== searchRequestId) return;

    const pageItems = (data || []).map(mapSupabaseResource);
    const current = reset ? [] : window.rnSearchResults || [];
    const seen = new Set(current.map((item) => item.id));
    window.rnSearchResults = [...current, ...pageItems.filter((item) => !seen.has(item.id))];
    searchTotal = count || 0;
    searchPage += 1;
    renderResourceCards('#searchResults', window.rnSearchResults);
    if (status) status.textContent = `Showing ${window.rnSearchResults.length} of ${searchTotal} ${searchTotal === 1 ? 'resource' : 'resources'}`;
    if (loadMore) loadMore.hidden = window.rnSearchResults.length >= searchTotal;
  } catch (error) {
    if (requestId !== searchRequestId) return;
    console.error('Resource search failed:', error);
    if (reset) {
      results.replaceChildren();
      const message = document.createElement('div');
      message.className = 'empty-state';
      message.textContent = 'Search could not be completed. Check your connection and retry.';
      const retry = document.createElement('button');
      retry.className = 'secondary-btn';
      retry.type = 'button';
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => handleSearchQuery());
      message.appendChild(retry);
      results.appendChild(message);
    }
    if (status) status.textContent = 'Search failed.';
  } finally {
    if (requestId === searchRequestId && loadMore) loadMore.disabled = false;
  }
}

function initializeSearchPage() {
  const searchInput = document.getElementById('searchInput');
  searchInput.addEventListener('input', () => {
    syncSearchUrl();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => handleSearchQuery(), 250);
  });
  document.querySelectorAll('#filterBranch, #filterSemester, #filterType').forEach((select) => {
    select.addEventListener('change', () => {
      syncSearchUrl();
      handleSearchQuery();
    });
  });
  document.getElementById('searchLoadMore').addEventListener('click', () => handleSearchQuery({ reset: false }));
  document.getElementById('clearSearchFilters').addEventListener('click', () => {
    searchInput.value = '';
    document.getElementById('filterBranch').value = '';
    document.getElementById('filterSemester').value = '';
    document.getElementById('filterType').value = '';
    syncSearchUrl();
    handleSearchQuery();
  });
  window.addEventListener('rn-resources-loaded', async (event) => {
    const detail = event.detail || {};
    if (detail.error) {
      document.getElementById('searchResults').textContent = detail.error;
      return;
    }
    searchTaxonomy = {
      branches: detail.branches || [],
      semesters: detail.semesters || [],
      types: detail.types || []
    };
    populateSearchFilters(searchTaxonomy);
    try {
      await loadResourceBookmarks(window.rnSupabaseClient);
      window.rnBookmarkError = false;
    } catch (error) {
      window.rnBookmarkError = true;
      window.rnBookmarkedResourceIds = new Set();
      console.error('Saved resources could not be loaded:', error);
    }
    handleSearchQuery();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeSearchPage, { once: true });
} else {
  initializeSearchPage();
}
