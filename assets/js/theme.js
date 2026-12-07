const THEME_KEY = 'raisoni-nexus-theme-v2';
const PROFILE_PREFERENCES_KEY = 'rn_profile_preferences';
const ACCENTS = {
  violet: { primary: '#a99bff', secondary: '#64e6d1', accent: '#dcf58a' },
  blue: { primary: '#80baff', secondary: '#67e6ec', accent: '#d9f58b' },
  mint: { primary: '#62e4be', secondary: '#9bf3d0', accent: '#d9f58b' },
  coral: { primary: '#ff9c87', secondary: '#ffc279', accent: '#ffe49a' }
};

function applyTheme(theme) {
  const body = document.body;
  const isDark = theme !== 'light';
  body.classList.toggle('dark-mode', isDark);
  body.dataset.theme = isDark ? 'dark' : 'light';
  const toggle = document.querySelector('[data-theme-toggle]');
  if (toggle) {
    const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-pressed', String(isDark));
    toggle.title = label;
    toggle.textContent = isDark ? '☀' : '☾';
  }
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
}

function applyAppearancePreferences(preferences = {}) {
  const accent = ACCENTS[preferences.accent] ? preferences.accent : 'violet';
  const colors = ACCENTS[accent];
  document.body.dataset.accent = accent;
  document.body.style.setProperty('--primary', colors.primary);
  document.body.style.setProperty('--secondary', colors.secondary);
  document.body.style.setProperty('--accent', colors.accent);
  document.body.classList.toggle('reduce-motion', preferences.reduceMotion === true);
  if (preferences.theme === 'dark' || preferences.theme === 'light') {
    applyTheme(preferences.theme);
  }
}

function getAccountAppearance(session) {
  const saved = session?.user?.user_metadata?.[PROFILE_PREFERENCES_KEY];
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}

async function loadAccountAppearance() {
  const client = window.rnSupabaseClient;
  if (!client) return;

  try {
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    if (session) applyAppearancePreferences(getAccountAppearance(session));
  } catch (error) {
    console.error('Account appearance preferences could not be loaded:', error);
  }
}

async function saveThemePreference(theme) {
  const client = window.rnSupabaseClient;
  if (!client) return;

  try {
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) return;

    const preferences = getAccountAppearance(session);
    const { error } = await client.auth.updateUser({
      data: { [PROFILE_PREFERENCES_KEY]: { ...preferences, theme } }
    });
    if (error) throw error;
  } catch (error) {
    console.error('Theme preference could not be saved:', error);
    window.showToast?.('Theme changed on this device, but could not be saved to your account.', 'error');
  }
}

function initializeTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
  applyTheme(savedTheme);
  loadAccountAppearance();
  window.rnSupabaseClient?.auth.onAuthStateChange((_event, session) => {
    if (session) applyAppearancePreferences(getAccountAppearance(session));
  });

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-theme-toggle]');
    if (!trigger) return;
    const nextTheme = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
    applyTheme(nextTheme);
    saveThemePreference(nextTheme);
  });
}

window.RNAppearance = { apply: applyAppearancePreferences };

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeTheme);
} else {
  initializeTheme();
}
