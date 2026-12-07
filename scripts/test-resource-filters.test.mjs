import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const resourceScript = await readFile(new URL('../assets/js/resources.js', import.meta.url), 'utf8');
const supabaseScript = await readFile(new URL('../assets/js/supabase.js', import.meta.url), 'utf8');

function runResourceFilter({ resources, pathname, search = '', controls = {}, bookmarkedIds = [] }) {
  const elements = {
    resourceSearch: { value: controls.query || '' },
    resourceBranchFilter: { value: controls.branch || '' },
    resourceSemesterFilter: { value: controls.semester || '' },
    resourceTypeFilter: { value: controls.type || '' },
    resourceResultCount: { textContent: '' },
    resourceLoadMore: { hidden: false },
    showBookmarkedResources: { classList: { contains: (name) => name === 'active' && controls.bookmarked } }
  };
  const window = {
    location: { pathname, search },
    rnResources: resources,
    rnBookmarkedResourceIds: new Set(bookmarkedIds)
  };
  const document = {
    addEventListener() {},
    querySelectorAll() {
      return [];
    },
    getElementById(id) {
      return elements[id] || null;
    }
  };
  const context = {
    URLSearchParams,
    document,
    window,
    console
  };

  runInNewContext(resourceScript, context);
  runInNewContext('filterResourceList()', context);
  return {
    filteredIds: window.rnFilteredResources.map((item) => item.id),
    resultCount: elements.resourceResultCount.textContent
  };
}

function resource(id, overrides = {}) {
  return {
    id,
    title: 'General resource',
    description: '',
    branch: 'Engineering',
    branchId: 'branch-1',
    semester: 'Semester 1',
    semesterId: 'semester-1',
    subject: 'Physics',
    subjectId: 'physics',
    type: 'Notes',
    tags: [],
    ...overrides
  };
}

test('resource filtering combines search, branch, and type filters', () => {
  const result = runResourceFilter({
    pathname: '/resources.html',
    controls: { query: 'motion', branch: 'branch-1', type: 'Notes' },
    resources: [
      resource('match', { title: 'Motion notes', tags: ['motion'] }),
      resource('wrong-query', { title: 'Thermodynamics notes' }),
      resource('wrong-branch', { title: 'Motion notes', branchId: 'branch-2' }),
      resource('wrong-type', { title: 'Motion PYQ', type: 'PYQ' })
    ]
  });

  assert.deepEqual(result.filteredIds, ['match']);
  assert.equal(result.resultCount, '1 resource found');
});

test('subject filtering matches a subject slug and respects saved-only mode', () => {
  const result = runResourceFilter({
    pathname: '/subject.html',
    search: '?id=computer-science',
    controls: { bookmarked: true },
    bookmarkedIds: ['slug-match', 'wrong-subject'],
    resources: [
      resource('slug-match', { subject: 'Computer Science', subjectId: 'legacy-id' }),
      resource('wrong-subject', { subject: 'Electrical Engineering', subjectId: 'electrical-engineering' }),
      resource('not-saved', { subject: 'Computer Science', subjectId: 'computer-science' })
    ]
  });

  assert.deepEqual(result.filteredIds, ['slug-match']);
  assert.equal(result.resultCount, '1 resource found');
});

test('admin-role helper accepts only configured admin roles', () => {
  const window = { location: { protocol: 'http:', hostname: 'localhost' } };
  const document = { readyState: 'loading', addEventListener() {} };
  const context = { window, document, navigator: {}, console };
  runInNewContext(supabaseScript, context);

  const isAdminRole = window.rnSupabaseUtils.isAdminRole;
  for (const role of ['admin', 'content_manager', 'student_support', 'admin_readonly']) {
    assert.equal(isAdminRole(role), true);
  }
  for (const role of ['student', 'unknown', '', null]) {
    assert.equal(isAdminRole(role), false);
  }
});
