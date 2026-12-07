const PROFILE_PREFERENCES_KEY = 'rn_profile_preferences';
const PROFILE_ACCENTS = ['violet', 'blue', 'mint', 'coral'];
const PROFILE_AVATARS = ['✦', '🎓', '📚', '🪐', '⚡', '🌱'];

function getProfilePreferences(user) {
  const candidate = user.user_metadata?.[PROFILE_PREFERENCES_KEY];
  const saved = candidate && typeof candidate === 'object' && !Array.isArray(candidate)
    ? candidate
    : {};
  return {
    bio: typeof saved.bio === 'string' ? saved.bio.slice(0, 160) : '',
    avatar: PROFILE_AVATARS.includes(saved.avatar) ? saved.avatar : '✦',
    accent: PROFILE_ACCENTS.includes(saved.accent) ? saved.accent : 'violet',
    theme: saved.theme === 'light' ? 'light' : 'dark',
    reduceMotion: saved.reduceMotion === true
  };
}

function renderProfilePreferences(preferences) {
  const form = document.querySelector('[data-profile-settings-form]');
  form.elements.bio.value = preferences.bio;
  form.elements.avatar.value = preferences.avatar;
  form.elements.accent.value = preferences.accent;
  form.elements.theme.value = preferences.theme;
  form.elements.reduceMotion.checked = preferences.reduceMotion;
  document.querySelector('[data-profile-avatar]').textContent = preferences.avatar;
  document.querySelector('[data-profile-bio]').textContent = preferences.bio || 'Learning something new, one day at a time.';
  window.RNAppearance?.apply(preferences);
}

function showProfileSettingsStatus(message, isError = false) {
  const status = document.querySelector('[data-profile-settings-status]');
  status.textContent = message;
  status.classList.toggle('is-error', isError);
}

async function saveProfileSettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('[type="submit"]');
  const displayName = form.elements.displayName.value.trim();
  const bio = form.elements.bio.value.trim();
  const preferences = {
    bio,
    avatar: form.elements.avatar.value,
    accent: form.elements.accent.value,
    theme: form.elements.theme.value,
    reduceMotion: form.elements.reduceMotion.checked
  };

  if (displayName.length < 2 || displayName.length > 60 || bio.length > 160) {
    showProfileSettingsStatus('Use a display name between 2 and 60 characters and a bio under 160 characters.', true);
    return;
  }
  if (!PROFILE_AVATARS.includes(preferences.avatar)
    || !PROFILE_ACCENTS.includes(preferences.accent)
    || !['dark', 'light'].includes(preferences.theme)) {
    showProfileSettingsStatus('Choose one of the available profile styles and try again.', true);
    return;
  }

  submitButton.disabled = true;
  showProfileSettingsStatus('Saving your personal space...');
  try {
    const session = await window.rnSupabaseUtils.getCurrentUserSession();
    if (!session) {
      window.location.replace('login.html');
      return;
    }

    const { error: profileError } = await window.rnSupabaseClient
      .from('profiles')
      .update({ name: displayName })
      .eq('id', session.user.id);
    if (profileError) throw profileError;

    const { error: metadataError } = await window.rnSupabaseClient.auth.updateUser({
      data: {
        full_name: displayName,
        [PROFILE_PREFERENCES_KEY]: preferences
      }
    });
    if (metadataError) {
      console.error('Profile appearance preferences could not be saved:', metadataError.message);
      document.querySelector('[data-profile-name]').textContent = displayName;
      showProfileSettingsStatus('Your name was saved, but appearance settings were not. Please try saving again.', true);
      return;
    }

    document.querySelector('[data-profile-name]').textContent = displayName;
    renderProfilePreferences(preferences);
    showProfileSettingsStatus('Your space is updated and saved to your account.');
  } catch (error) {
    console.error('Profile settings could not be saved:', error);
    showProfileSettingsStatus('Your changes could not be saved. Please try again.', true);
  } finally {
    submitButton.disabled = false;
  }
}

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
    const preferences = getProfilePreferences(session.user);

    const [branchResult, semesterResult] = await Promise.all([
      profile.branch_id
        ? client.from('branches').select('name').eq('id', profile.branch_id).maybeSingle()
        : Promise.resolve({ data: null }),
      profile.semester_id
        ? client.from('semesters').select('name').eq('id', profile.semester_id).maybeSingle()
        : Promise.resolve({ data: null })
    ]);

    const displayName = profile.name
      || session.user.user_metadata?.full_name
      || session.user.email?.split('@')[0]
      || 'Student';
    document.querySelector('[data-profile-name]').textContent = displayName;
    document.querySelector('[data-profile-settings-form]').elements.displayName.value =
      displayName;
    document.querySelector('[data-profile-email]').textContent = profile.email || session.user.email || 'Not set';
    document.querySelector('[data-profile-branch]').textContent = branchResult.data?.name || 'Campus details not set';
    document.querySelector('[data-profile-semester]').textContent = semesterResult.data?.name || 'Semester not set';
    renderProfilePreferences(preferences);
    status.hidden = true;
    details.hidden = false;
    await loadStudentResourceCollections(client, session.user.id);
  } catch (error) {
    console.error('Student profile failed to load:', error);
    status.textContent = 'Unable to load your profile right now. Please try again later.';
  }
}

document.querySelector('[data-profile-settings-form]')?.addEventListener('submit', saveProfileSettings);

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