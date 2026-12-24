/* Raisoni Nexus 2.0 — core runtime (loaded on every page, ~10 KB).
   Provides: DOM/format helpers, toasts, dialogs, state blocks, Supabase session helpers,
   header hydration (auth menu, notifications dot, drawer, theme), reveal-on-scroll, PWA registration.
   Page modules extend the global `NX` object. */
(function () {
  'use strict';
  const ROOT = document.documentElement.dataset.root || '';
  const NX = (window.NX = { ROOT });
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  NX.$ = $; NX.$$ = $$;

  /* ---------- helpers ---------- */
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  NX.esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
  NX.icon = (name, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="${ROOT}assets/icons/sprite.svg#i-${name}"/></svg>`;
  NX.html = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content; };
  NX.debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  NX.initials = (name) => String(name || 'S').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'S';
  NX.fmtDate = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-IN', o) : '');
  NX.fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
  NX.timeAgo = (d) => {
    const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
    const u = [[31536000, 'y'], [2592000, 'mo'], [86400, 'd'], [3600, 'h'], [60, 'm']];
    for (const [n, l] of u) if (s >= n) return `${Math.floor(s / n)}${l} ago`;
    return 'just now';
  };
  NX.fmtBytes = (n) => (!n ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  NX.todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  NX.safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  NX.withTimeout = (p, ms = 15000) => Promise.race([Promise.resolve(p), new Promise((_, rej) => setTimeout(() => rej(new Error('The request timed out. Check your connection and retry.')), ms))]);
  NX.store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } }
  };

  /* ---------- toasts / dialogs / state blocks ---------- */
  NX.toast = (message, type = 'success') => {
    const host = $('#toasts') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'toasts', className: 'toasts' }));
    const el = NX.html(`<div class="toast ${type === 'error' ? 'error' : 'success'}">${NX.icon(type === 'error' ? 'alert' : 'check-circle')}<span>${NX.esc(message)}</span></div>`).firstChild;
    host.appendChild(el);
    setTimeout(() => el.remove(), type === 'error' ? 5200 : 3200);
  };
  window.showToast = NX.toast; // compatibility with legacy admin scripts

  NX.dialog = (innerHtml, { label = 'Dialog' } = {}) => {
    const d = document.createElement('dialog');
    d.className = 'modal'; d.setAttribute('aria-label', label);
    d.innerHTML = `<div class="modal-body">${innerHtml}</div>`;
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    document.body.appendChild(d);
    d.showModal();
    return d;
  };
  NX.confirm = ({ title = 'Are you sure?', text = '', confirmLabel = 'Confirm', danger = false } = {}) => new Promise((resolve) => {
    const d = NX.dialog(`<div class="modal-head"><h3>${NX.esc(title)}</h3></div><p>${NX.esc(text)}</p><div class="modal-foot"><button class="btn btn-secondary" data-no type="button">Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes type="button">${NX.esc(confirmLabel)}</button></div>`, { label: title });
    let answer = false;
    d.querySelector('[data-yes]').addEventListener('click', () => { answer = true; d.close(); });
    d.querySelector('[data-no]').addEventListener('click', () => d.close());
    d.addEventListener('close', () => resolve(answer));
  });
  NX.skeleton = (el, n = 6, cls = 'sk-card') => { el.setAttribute('aria-busy', 'true'); el.innerHTML = Array.from({ length: n }, () => `<div class="skeleton ${cls}"></div>`).join(''); };
  NX.done = (el) => el.removeAttribute('aria-busy');
  NX.state = (el, { icon = 'inbox', title = 'Nothing here yet', text = '', action = null, error = false } = {}) => {
    NX.done(el);
    el.innerHTML = `<div class="state ${error ? 'error' : ''}" role="${error ? 'alert' : 'status'}" style="grid-column:1/-1"><div class="state-ico">${NX.icon(icon)}</div><h3>${NX.esc(title)}</h3>${text ? `<p>${NX.esc(text)}</p>` : ''}${action ? (action.href ? `<a class="btn btn-primary btn-sm" href="${NX.esc(action.href)}">${NX.esc(action.label)}</a>` : `<button class="btn btn-primary btn-sm" type="button" data-state-action>${NX.esc(action.label)}</button>`) : ''}</div>`;
    const b = $('[data-state-action]', el); if (b && action?.onClick) b.addEventListener('click', action.onClick);
  };
  NX.errorState = (el, retry, text = 'We could not load this right now. Check your connection and try again.') =>
    NX.state(el, { icon: 'alert', title: 'Something went wrong', text, error: true, action: retry ? { label: 'Try again', onClick: retry } : null });

  /* ---------- Supabase session helpers ---------- */
  const cfg = window.RN_SUPABASE_CONFIG || {};
  if (!window.rnSupabaseClient && window.supabase && cfg.url && cfg.anonKey && !/YOUR_PROJECT_REF/.test(cfg.url)) {
    window.rnSupabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
  }
  NX.client = window.rnSupabaseClient || null;
  NX.configured = !!NX.client;
  let sessionCache; let profileCache; let sessionPromise;
  NX.session = async () => {
    if (!NX.client) return null;
    if (sessionCache !== undefined) return sessionCache;
    sessionPromise = sessionPromise || NX.client.auth.getSession().then(({ data }) => (sessionCache = data?.session || null)).catch(() => (sessionCache = null));
    return sessionPromise;
  };
  NX.profile = async (force = false) => {
    const s = await NX.session(); if (!s) return null;
    if (profileCache && !force) return profileCache;
    const { data, error } = await NX.client.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    if (error) { console.error('Profile load failed:', error.message); return null; }
    return (profileCache = data);
  };
  NX.isAdminRole = (r) => ['admin', 'content_manager', 'student_support', 'admin_readonly'].includes(r);
  NX.requireAuth = async () => {
    const s = await NX.session();
    if (s) return s;
    const next = location.pathname.split('/').pop() + location.search + location.hash;
    location.replace(`${ROOT}login.html?next=${encodeURIComponent(next)}`);
    return new Promise(() => {});
  };
  NX.signOut = async () => { try { await NX.client?.auth.signOut(); } finally { sessionStorage.clear(); location.assign(`${ROOT}index.html`); } };
  if (NX.client) NX.client.auth.onAuthStateChange((_e, s) => { sessionCache = s; profileCache = null; });

  // Legacy API consumed by the admin scripts.
  window.rnSupabaseUtils = {
    getCurrentUserSession: NX.session,
    getUserProfile: () => NX.profile(true),
    ensureUserProfile: async (user) => {
      if (!NX.client || !user) return null;
      const { data, error } = await NX.client.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) { console.error('Profile selection error:', error.message); return null; }
      return data;
    },
    isAdminUser: async () => NX.isAdminRole((await NX.profile())?.role),
    isAdminRole: NX.isAdminRole
  };

  /* ---------- theme ---------- */
  function applyThemeLabel() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    $$('[data-theme-toggle]').forEach((b) => {
      b.setAttribute('aria-pressed', String(dark));
      const label = $('span', b); if (label) label.textContent = dark ? 'Light mode' : 'Dark mode';
      const use = $('use', b); if (use) use.setAttribute('href', `${ROOT}assets/icons/sprite.svg#i-${dark ? 'sun' : 'moon'}`);
    });
  }
  NX.setTheme = (t) => {
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('nx-theme', t); } catch { /* ignore */ }
    applyThemeLabel();
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-theme-toggle]');
    if (t) NX.setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    const so = e.target.closest('[data-signout]'); if (so) { e.preventDefault(); NX.signOut(); }
  });

  /* ---------- drawer, menus, search shortcut ---------- */
  const drawer = $('#nxDrawer');
  const setDrawer = (open) => {
    if (!drawer) return;
    drawer.classList.toggle('open', open);
    $$('[data-drawer-open]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) $('.drawer-panel a, .drawer-panel button', drawer)?.focus();
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-drawer-open]')) setDrawer(true);
    else if (e.target.closest('[data-drawer-close]') || e.target.closest('.drawer-panel a')) setDrawer(false);
    const m = $('.user-menu.open'); if (m && !e.target.closest('.user-wrap')) m.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { setDrawer(false); $('.user-menu.open')?.classList.remove('open'); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) {
      const s = $('.nx-search input'); if (s && s.offsetParent) { e.preventDefault(); s.focus(); }
    }
  });

  /* ---------- reveal on scroll ---------- */
  let io;
  NX.reveal = (root = document) => {
    const els = $$('.reveal:not(.in)', root);
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
    io = io || new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach((el) => io.observe(el));
  };

  /* ---------- notifications (derived from real notices, events, opportunities, resources) ---------- */
  const SEEN_KEY = 'nx-notif-seen';
  NX.notifSeen = () => NX.store.get(SEEN_KEY, new Date(Date.now() - 7 * 864e5).toISOString());
  NX.markNotifSeen = () => { NX.store.set(SEEN_KEY, new Date().toISOString()); sessionStorage.removeItem('nx-notif-count'); setDot(0); };
  function setDot(n) {
    const a = $('[data-notify]'); if (!a) return;
    let dot = $('.dot', a);
    if (n > 0 && !dot) { dot = document.createElement('span'); dot.className = 'dot'; a.appendChild(dot); }
    if (n <= 0 && dot) dot.remove();
    a.setAttribute('aria-label', n > 0 ? `Notifications, ${n} new` : 'Notifications');
  }
  async function refreshNotifDot() {
    const cached = sessionStorage.getItem('nx-notif-count');
    if (cached) { const c = JSON.parse(cached); if (Date.now() - c.t < 600000) return setDot(c.n); }
    const since = NX.notifSeen(); const today = NX.todayISO();
    const q = (t, f) => f(NX.client.from(t).select('id', { count: 'exact', head: true }).gt('created_at', since));
    try {
      const r = await Promise.all([
        q('notices', (x) => x.eq('published', true)), q('events', (x) => x.eq('published', true)),
        q('opportunities', (x) => x.eq('published', true)), q('resources', (x) => x.eq('status', 'published'))
      ]);
      const n = r.reduce((a, b) => a + (b.error ? 0 : b.count || 0), 0);
      sessionStorage.setItem('nx-notif-count', JSON.stringify({ n, t: Date.now() }));
      setDot(n);
    } catch { /* decorative */ }
    void today;
  }

  /* ---------- header hydration ---------- */
  async function hydrateHeader() {
    const slot = $('[data-auth-slot]'); const dslot = $('[data-drawer-auth]');
    if (!NX.client) return;
    const session = await NX.session();
    if (!session) return;
    const profile = await NX.profile();
    const name = profile?.name || session.user.email?.split('@')[0] || 'Student';
    const admin = NX.isAdminRole(profile?.role);
    const items = [
      ['grid', 'Dashboard', 'dashboard.html'], ['user', 'My profile', 'profile.html'], ['bookmark', 'Saved resources', 'profile.html#saved'],
      ['settings', 'Settings', 'settings.html']
    ];
    if (admin) items.push(['shield', 'Admin panel', 'admin/dashboard.html']);
    if (slot) {
      slot.innerHTML = `<span class="user-wrap"><button class="avatar" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Account menu for ${NX.esc(name)}" style="border:0;cursor:pointer">${NX.esc(NX.initials(name))}</button>
        <div class="user-menu" role="menu"><div class="user-menu-head"><strong>${NX.esc(name)}</strong><span class="xs muted">${NX.esc(session.user.email || '')}</span></div>
        ${items.map(([i, l, h]) => `<a role="menuitem" href="${ROOT}${h}">${NX.icon(i)}${l}</a>`).join('')}
        <button role="menuitem" type="button" data-signout>${NX.icon('log-out')}Sign out</button></div></span>`;
      const btn = $('button.avatar', slot); const menu = $('.user-menu', slot);
      btn.addEventListener('click', (e) => { e.stopPropagation(); const o = menu.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); });
    }
    if (dslot) dslot.innerHTML = `<div class="row" style="padding:6px 2px"><span class="avatar">${NX.esc(NX.initials(name))}</span><div><strong>${NX.esc(name)}</strong><div class="xs muted">${NX.esc(session.user.email || '')}</div></div></div>
      <a href="${ROOT}profile.html">${NX.icon('user')}My profile</a><a href="${ROOT}settings.html">${NX.icon('settings')}Settings</a>${admin ? `<a href="${ROOT}admin/dashboard.html">${NX.icon('shield')}Admin panel</a>` : ''}
      <button class="btn btn-secondary" type="button" data-signout>${NX.icon('log-out')}Sign out</button>`;
    refreshNotifDot();
  }

  /* ---------- boot ---------- */
  NX.ready = new Promise((r) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r()));
  NX.ready.then(() => {
    applyThemeLabel(); NX.reveal(); hydrateHeader();
    if (!NX.configured) console.warn('Supabase is not configured; data features are disabled.');
  });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', async () => {
      try {
        const registration = await navigator.serviceWorker.register(`${ROOT.startsWith('../') ? '/' : '/'}sw.js?v=20261225`);
        await registration.update();
        if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!sessionStorage.getItem('nx-sw-refreshed')) {
              sessionStorage.setItem('nx-sw-refreshed', '1');
              location.reload();
            }
          });
        }
      } catch (_) { /* service workers are optional */ }
    });
  }
})();
