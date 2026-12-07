const BUTTON_ICON_PATHS = {
  home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  library: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z',
  notes: 'M8 3h8l5 5v13H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm8 0v5h5M9 13h7m-7 4h7',
  question: 'M9.1 9a3 3 0 1 1 5.8 1c-.8 1.6-2.9 1.8-2.9 4m0 4h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
  assignment: 'M8 4h8m-7 4h6m-6 4h8m-8 4h5M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z',
  flask: 'M9 3h6m-5 0v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3M7 16h10',
  search: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16m6 14 4 4',
  info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  mail: 'M3 5h18v14H3z m0 1 9 7 9-7',
  preview: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12',
  download: 'M12 3v12m0 0 5-5m-5 5-5-5M5 21h14',
  explore: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16m6 14 4 4',
  branches: 'M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 9h.01M15 9h.01M9 12h.01M15 12h.01',
  request: 'M4 5h16v14H4zM8 9h8m-8 4h8m-8 4h5',
  send: 'M22 2 11 13m11-11-7 20-4-9-9-4 20-7Z',
  profile: 'M20 21a8 8 0 0 0-16 0m8-8a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  account: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8m11 0v6m-3-3h6',
  login: 'M10 17l5-5-5-5m5 5H3m12-9h5v18h-5',
  logout: 'M14 17l5-5-5-5m5 5H7m8-9h4v18h-4',
  password: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4',
  back: 'M19 12H5m0 0 7-7m-7 7 7 7',
  clear: 'M18 6 6 18M6 6l12 12'
};

function createButtonIcon(iconName) {
  if (!BUTTON_ICON_PATHS[iconName]) return null;

  const namespace = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(namespace, 'svg');
  icon.setAttribute('class', 'button-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.dataset.icon = iconName;

  const path = document.createElementNS(namespace, 'path');
  path.setAttribute('d', BUTTON_ICON_PATHS[iconName]);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  icon.appendChild(path);

  if (iconName === 'preview') {
    const pupil = document.createElementNS(namespace, 'circle');
    pupil.setAttribute('cx', '12');
    pupil.setAttribute('cy', '12');
    pupil.setAttribute('r', '3');
    pupil.setAttribute('fill', 'none');
    pupil.setAttribute('stroke', 'currentColor');
    pupil.setAttribute('stroke-width', '2');
    icon.appendChild(pupil);
  }

  return icon;
}

function decorateButtonIcons(root = document) {
  const controls = [];
  if (root.matches?.('[data-button-icon]')) controls.push(root);
  controls.push(...root.querySelectorAll('[data-button-icon]'));

  controls.forEach((control) => {
    const currentIcon = control.querySelector('svg.button-icon');
    if (currentIcon?.dataset.icon === control.dataset.buttonIcon) return;
    currentIcon?.remove();
    const icon = createButtonIcon(control.dataset.buttonIcon);
    if (!icon) return;
    control.classList.add('button-with-icon');
    control.prepend(icon);
  });
}

window.RNButtonIcons = {
  create: createButtonIcon,
  decorate: decorateButtonIcons
};

const NAV_ICON_BY_PAGE = {
  'index.html': 'home',
  'branches.html': 'branches',
  'resources.html': 'library',
  'pyq.html': 'notes',
  'notes.html': 'notes',
  'question-bank.html': 'question',
  'assignments.html': 'assignment',
  'lab-manuals.html': 'flask',
  'syllabus.html': 'library',
  'notices.html': 'info',
  'semester.html': 'assignment',
  'subject.html': 'notes',
  'branch.html': 'branches',
  'search.html': 'search',
  'about.html': 'info',
  'contact.html': 'mail',
  'privacy.html': 'info',
  'profile.html': 'profile'
};

function decorateNavigationIcons() {
  if (document.body.classList.contains('admin-body')) return;
  document.querySelectorAll('.nav-links a[href]').forEach((link) => {
    const page = new URL(link.href, window.location.href).pathname.split('/').pop();
    const iconName = NAV_ICON_BY_PAGE[page];
    if (!iconName) return;
    const existing = link.querySelector('.nav-icon');
    if (existing?.dataset.icon === iconName) return;
    existing?.remove();
    const icon = createButtonIcon(iconName);
    if (!icon) return;
    icon.classList.add('nav-icon');
    link.prepend(icon);
  });
}

async function showStudentWelcome() {
  const welcomeType = new URLSearchParams(window.location.search).get('welcome');
  if (welcomeType !== 'created' && welcomeType !== 'login') return;

  const session = await window.rnSupabaseUtils?.getCurrentUserSession();
  if (!session) return;

  const profile = await window.rnSupabaseUtils.getUserProfile();
  const displayName = profile?.name
    || session.user?.user_metadata?.full_name
    || session.user?.email?.split('@')[0]
    || 'Student';
  const heroActions = document.querySelector('.hero-actions');
  if (!heroActions) return;

  const welcomeMessage = document.createElement('p');
  welcomeMessage.className = 'student-welcome';
  welcomeMessage.setAttribute('role', 'status');
  welcomeMessage.textContent = welcomeType === 'created'
    ? `Welcome, ${displayName}! Your account is ready.`
    : `Welcome back, ${displayName}!`;
  heroActions.before(welcomeMessage);
  showToast(welcomeType === 'created' ? 'Your account was created successfully.' : `Welcome back, ${displayName}!`, 'success');

  const url = new URL(window.location.href);
  url.searchParams.delete('welcome');
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
}

async function redirectAfterStudentAuth() {
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next) return false;
  let destination;
  try {
    destination = new URL(next, window.location.origin);
  } catch {
    return false;
  }
  if (destination.origin !== window.location.origin || destination.pathname === '/login.html') return false;

  try {
    const session = await window.rnSupabaseUtils.getCurrentUserSession();
    if (!session) return false;
    const profile = await window.rnSupabaseUtils.getUserProfile();
    const target = window.rnSupabaseUtils.isAdminRole(profile?.role)
      ? '/admin/dashboard.html'
      : `${destination.pathname}${destination.search}${destination.hash}`;
    window.location.assign(target);
    return true;
  } catch (error) {
    console.error('Post-authentication redirect failed:', error);
    showToast('Sign-in completed, but the requested page could not be opened.', 'error');
    return false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (await redirectAfterStudentAuth()) return;
  decorateButtonIcons(document);
  decorateNavigationIcons();
  showStudentWelcome();
  document.querySelector('.nav-actions a[href="admin/login.html"]')?.remove();

  document.querySelectorAll('.footer li').forEach((item) => {
    if (!item.textContent.trim().startsWith('Email:')) return;
    const email = 'RaisoniNexus@gmail.com';
    const link = document.createElement('a');
    link.href = `mailto:${email}`;
    link.textContent = email;
    item.replaceChildren(document.createTextNode('Email: '), link);
  });

  document.querySelectorAll('[data-social-link]').forEach((link) => {
    const url = window.RN_SOCIAL_LINKS?.[link.dataset.socialLink];
    if (!url) {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      return;
    }
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.removeAttribute('aria-disabled');
  });

  const mobileToggle = document.querySelector('.mobile-toggle');
  const nav = document.querySelector('.nav-links');
  if (mobileToggle && nav) {
    if (!nav.id) nav.id = 'primary-navigation';
    mobileToggle.setAttribute('aria-controls', nav.id);
    mobileToggle.setAttribute('aria-expanded', 'false');
    mobileToggle.setAttribute('aria-label', 'Open menu');

    const setMobileNavOpen = (isOpen) => {
      nav.classList.toggle('open', isOpen);
      mobileToggle.setAttribute('aria-expanded', String(isOpen));
      mobileToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      mobileToggle.textContent = isOpen ? '×' : '☰';
    };

    mobileToggle.addEventListener('click', () => {
      setMobileNavOpen(!nav.classList.contains('open'));
    });
    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMobileNavOpen(false));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('open')) setMobileNavOpen(false);
    });
  }

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const hero = document.querySelector('.nexus-hero');
    if (hero && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      hero.addEventListener('pointermove', (event) => {
        const bounds = hero.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width) * 100;
        const y = ((event.clientY - bounds.top) / bounds.height) * 100;
        hero.style.setProperty('--glow-x', `${Math.max(0, Math.min(100, x))}%`);
        hero.style.setProperty('--glow-y', `${Math.max(0, Math.min(100, y))}%`);
      });
      hero.addEventListener('pointerleave', () => {
        hero.style.removeProperty('--glow-x');
        hero.style.removeProperty('--glow-y');
      });
    }

    document.querySelectorAll('.magnetic').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const px = (x / rect.width - 0.5) * 16;
        const py = (y / rect.height - 0.5) * -16;
        card.style.setProperty('--rx', `${py}deg`);
        card.style.setProperty('--ry', `${px}deg`);
      });

      card.addEventListener('pointerleave', () => {
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
      });
    });
  }

});
