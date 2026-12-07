async function loadStudentProfile() {
  const status = document.querySelector('[data-profile-status]');
  const details = document.querySelector('[data-profile-details]');
  const client = window.rnSupabaseClient;
  if (!client) {
    status.textContent = 'Student profiles are unavailable until the account service is configured.';
    return;
  }

  try {
    const session = await window.rnSupabaseUtils.getCurrentUserSession();
    if (!session) {
      window.location.replace('login.html');
      return;
    }

    const profile = await window.rnSupabaseUtils.getUserProfile();
    if (!profile) {
      status.textContent = 'Unable to load your profile. Please try again or contact the administrator.';
      return;
    }
    if (window.rnSupabaseUtils.isAdminRole(profile.role)) {
      window.location.replace('admin/dashboard.html');
      return;
    }

    const [branchResult, semesterResult] = await Promise.all([
      profile.branch_id
        ? client.from('branches').select('name').eq('id', profile.branch_id).maybeSingle()
        : Promise.resolve({ data: null }),
      profile.semester_id
        ? client.from('semesters').select('name').eq('id', profile.semester_id).maybeSingle()
        : Promise.resolve({ data: null })
    ]);

    document.querySelector('[data-profile-name]').textContent = profile.name || 'Not set';
    document.querySelector('[data-profile-email]').textContent = profile.email || session.user.email || 'Not set';
    document.querySelector('[data-profile-branch]').textContent = branchResult.data?.name || 'Not set';
    document.querySelector('[data-profile-semester]').textContent = semesterResult.data?.name || 'Not set';
    status.hidden = true;
    details.hidden = false;
    await loadStudentResourceCollections(client, session.user.id);
  } catch (error) {
    console.error('Student profile failed to load:', error);
    status.textContent = 'Unable to load your profile right now. Please try again later.';
  }
}

function renderProfileResource(container, resource, action) {
  const item = document.createElement('article');
  item.className = 'card profile-resource';
  const title = document.createElement('h3');
  title.textContent = resource.title || 'Untitled resource';
  const meta = document.createElement('p');
  meta.className = 'meta';
  meta.textContent = [
    resource.subjects?.name,
    resource.resource_type,
    resource.semesters?.name
  ].filter(Boolean).join(' · ') || 'Study resource';
  const link = document.createElement('a');
  link.className = 'secondary-btn';
  const params = new URLSearchParams({
    resource_action: action,
    resource_id: resource.id
  });
  link.href = `resources.html?${params.toString()}`;
  link.textContent = action === 'preview' ? 'Open resource' : 'Download again';
  item.append(title, meta, link);
  container.appendChild(item);
}

async function loadStudentResourceCollections(client, userId) {
  const bookmarksContainer = document.querySelector('[data-profile-bookmarks]');
  const viewsContainer = document.querySelector('[data-profile-views]');
  const bookmarksStatus = document.querySelector('[data-profile-bookmarks-status]');
  const viewsStatus = document.querySelector('[data-profile-views-status]');
  const resourceFields = 'id, title, resource_type, subjects(name), semesters(name)';
  const [bookmarks, views] = await Promise.all([
    client.from('bookmarks')
      .select(`resource_id, resources(${resourceFields})`)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(12),
    client.from('resource_views')
      .select(`resource_id, viewed_at, resources(${resourceFields})`)
      .eq('user_id', userId)
      .order('viewed_at', { ascending: false })
      .limit(30)
  ]);

  if (bookmarks.error) {
    console.error('Saved resources could not be loaded:', bookmarks.error.message);
    bookmarksStatus.textContent = 'Saved resources could not be loaded.';
  } else {
    const savedResources = (bookmarks.data || []).map((row) => row.resources).filter(Boolean);
    bookmarksStatus.textContent = savedResources.length
      ? `${savedResources.length} saved resource${savedResources.length === 1 ? '' : 's'}`
      : 'You have not saved any resources yet.';
    savedResources.forEach((resource) => renderProfileResource(bookmarksContainer, resource, 'preview'));
  }

  if (views.error) {
    console.error('Recently viewed resources could not be loaded:', views.error.message);
    viewsStatus.textContent = 'Recently viewed resources could not be loaded.';
  } else {
    const seen = new Set();
    const recentResources = (views.data || [])
      .filter((row) => row.resources && !seen.has(row.resource_id) && seen.add(row.resource_id))
      .map((row) => row.resources)
      .slice(0, 12);
    viewsStatus.textContent = recentResources.length
      ? `${recentResources.length} recently viewed resource${recentResources.length === 1 ? '' : 's'}`
      : 'Resources you preview will appear here.';
    recentResources.forEach((resource) => renderProfileResource(viewsContainer, resource, 'preview'));
  }
}

document.querySelector('[data-profile-logout]')?.addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  const { error } = await window.rnSupabaseClient.auth.signOut();
  if (error) {
    button.disabled = false;
    showToast('Unable to log out right now. Please try again.', 'error');
    return;
  }
  window.location.replace('index.html');
});

loadStudentProfile();