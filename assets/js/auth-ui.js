/* Student authentication UI (login, register, forgot password, password recovery).
   Logic preserved from the original: Supabase email/password + Google OAuth, welcome-email Edge Function,
   ?next= redirects (same-origin only), admin roles routed to the admin panel. */
(function () {
  const NX = window.NX; const { esc } = NX; const wrap = document.querySelector('.auth-wrap'); if (!wrap) return;
  const box = document.getElementById('authBox'); const qs = new URLSearchParams(location.search);
  let mode = wrap.dataset.mode; if (mode === 'login' && qs.get('mode') === 'signup') mode = 'signup';
  const recovery = qs.has('recovery');
  const nextQ = () => { const n = qs.get('next'); return n ? `?next=${encodeURIComponent(n)}` : ''; };
  const safeNext = (d) => { const n = qs.get('next'); if (!n) return d; try { const u = new URL(n, location.origin); if (u.origin !== location.origin || /login\.html|register\.html/.test(u.pathname)) return d; return u.pathname.replace(/^\//, '') + u.search + u.hash; } catch { return d; } };
  const msg = (t, c = 'err') => { const m = box.querySelector('.form-msg'); if (m) { m.className = `form-msg ${c}`; m.textContent = t; } };
  const busy = (form, on, label) => { const b = form.querySelector('[type=submit]'); b.disabled = on; if (label) b.dataset.l = b.dataset.l || b.textContent; b.textContent = on ? label : b.dataset.l; };
  function signupError(e) {
    const map = { email_exists: 'An account already exists for this email. Sign in or reset your password.', user_already_exists: 'An account already exists for this email. Sign in or reset your password.', over_email_send_rate_limit: 'The email sending limit has been reached. Please wait before trying again.', over_request_rate_limit: 'Too many attempts from this network. Wait a few minutes and try again.', signup_disabled: 'Account creation is currently disabled. Contact the administrator.', weak_password: 'Choose a stronger password that meets the requirements.', email_address_invalid: 'Enter a valid email address.' };
    if (map[e?.code]) return map[e.code]; if (e?.status === 429) return 'Too many attempts. Wait a few minutes, then try again.'; if (e?.status >= 500) return 'The account service could not save your account right now. Try later.';
    if (e instanceof TypeError || e?.name === 'AuthRetryableFetchError') return 'Could not reach the account service. Check your connection.'; return 'We could not create the account with those details. Check them and try again.';
  }
  const pw = (id, label, ac, extra = '') => `<div class="field"><label class="label" for="${id}">${label}</label><div class="pw"><input class="input" id="${id}" name="${id}" type="password" minlength="8" autocomplete="${ac}" required ${extra}><button type="button" data-eye aria-label="Show password">${NX.icon('eye')}</button></div></div>`;
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-eye]'); if (!b) return; const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', i.type === 'password' ? 'Show password' : 'Hide password'); });

  async function welcomeEmail(user) { try { const { error } = await NX.client.functions.invoke('welcome-email', { body: { user_id: user.id } }); if (error) NX.toast('Your account is ready, but the welcome email could not be sent.', 'error'); } catch { /* non-critical */ } }
  async function afterAuth(user, fresh) {
    const p = await window.rnSupabaseUtils.ensureUserProfile(user);
    if (!p) { await NX.client.auth.signOut(); throw new Error('Your profile is unavailable. Contact the administrator.'); }
    if (p.is_active === false) { await NX.client.auth.signOut(); throw new Error('Your account is deactivated. Contact the administrator.'); }
    if (NX.isAdminRole(p.role)) return location.replace('admin/dashboard.html');
    location.assign(safeNext(fresh ? 'dashboard.html?welcome=created' : 'dashboard.html'));
  }
  function render() {
    if (!NX.client) { box.innerHTML = `<h1>Unavailable</h1><div class="state error"><p>Sign-in is unavailable until the platform database is configured.</p></div>`; return; }
    if (recovery) {
      box.innerHTML = `<h1>Choose a new password</h1><p>Use at least 8 characters.</p><form id="f" novalidate>${pw('password', 'New password', 'new-password')}${pw('confirm', 'Confirm password', 'new-password')}<p class="form-msg" role="alert"></p><button class="btn btn-primary btn-block btn-lg" type="submit">Update password</button></form>`;
      box.querySelector('#f').addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target; const a = f.password.value; if (a.length < 8) return msg('Use at least 8 characters.'); if (a !== f.confirm.value) return msg('Passwords do not match.');
        busy(f, true, 'Updating…'); const { error } = await NX.client.auth.updateUser({ password: a }); busy(f, false); if (error) return msg(error.message);
        await NX.client.auth.signOut(); history.replaceState({}, '', location.pathname); NX.toast('Password updated. Please sign in.'); setTimeout(() => location.assign('login.html'), 900); });
      return;
    }
    if (mode === 'forgot') {
      box.innerHTML = `<h1>Forgot your password?</h1><p>Enter your account email and we'll send a reset link.</p><form id="f" novalidate><div class="field"><label class="label" for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email" required></div><p class="form-msg" role="status" aria-live="polite"></p><button class="btn btn-primary btn-block btn-lg" type="submit">Send reset link</button></form><p class="center small" style="margin-top:18px"><a href="login.html">${NX.icon('arrow-left')} Back to sign in</a></p>`;
      box.querySelector('#f').addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target; const email = f.email.value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Enter a valid email address.');
        busy(f, true, 'Sending…'); const { error } = await NX.client.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/login.html?recovery=1` }); busy(f, false);
        if (error) return msg(error.message); msg('If that account exists, a password reset email is on its way.', 'ok'); });
      return;
    }
    const su = mode === 'signup';
    box.innerHTML = `<h1>${su ? 'Create your account' : 'Welcome back'}</h1><p>${su ? 'Free for every G.H. Raisoni student.' : 'Sign in to download materials and open your dashboard.'}</p>
      <button class="btn btn-secondary btn-block" type="button" id="g"><b style="color:#4285F4;font-size:1.1rem" aria-hidden="true">G</b> Continue with Google</button><div class="or">or use email</div>
      <form id="f" novalidate>${su ? '<div class="field"><label class="label" for="name">Full name</label><input class="input" id="name" name="name" autocomplete="name" required maxlength="80"></div>' : ''}
      <div class="field"><label class="label" for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email" required></div>
      ${pw('password', 'Password', su ? 'new-password' : 'current-password')}${su ? '<p class="help" style="margin-top:-6px">At least 8 characters.</p>' : `<p class="small" style="margin:-4px 0 12px;text-align:right"><a href="forgot-password.html">Forgot password?</a></p>`}
      <p class="form-msg" role="alert"></p><button class="btn btn-primary btn-block btn-lg" type="submit">${su ? 'Create account' : 'Sign in'}</button></form>
      <p class="center small" style="margin-top:18px">${su ? `Already have an account? <a href="login.html${nextQ()}">Sign in</a>` : `New here? <a href="register.html${nextQ()}">Create a student account</a>`}</p>`;
    box.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; const email = f.email.value.trim(); const password = f.password.value;
      if (!/^\S+@\S+\.\S+$/.test(email) || !password) return msg('Enter your email and password.');
      if (su && (f.name.value.trim().length < 2)) return msg('Enter your full name.'); if (su && password.length < 8) return msg('Use at least 8 characters.');
      busy(f, true, su ? 'Creating…' : 'Signing in…');
      try {
        if (su) {
          const { data, error } = await NX.client.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/login.html?welcome=created${nextQ().replace('?', '&')}`, data: { full_name: f.name.value.trim() } } });
          if (error) throw error;
          if (data.user?.identities?.length === 0) throw Object.assign(new Error(), { code: 'email_exists' });
          if (data.session) { await welcomeEmail(data.user); return afterAuth(data.user, true); }
          box.innerHTML = `<div class="state"><div class="state-ico">${NX.icon('mail')}</div><h3>Check your email</h3><p>We sent a confirmation link to <b>${esc(email)}</b>. Confirm it, then sign in.</p><a class="btn btn-primary btn-sm" href="login.html">Go to sign in</a></div>`; return;
        }
        const { data, error } = await NX.client.auth.signInWithPassword({ email, password }); if (error) throw error;
        await afterAuth(data.user, false);
      } catch (err) { msg(su ? signupError(err) : (err.message || 'Sign-in failed.')); busy(f, false); }
    });
    box.querySelector('#g').addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true;
      try { const dest = new URL('/dashboard.html', location.hostname === 'localhost' || location.protocol === 'file:' ? location.origin : location.origin); const n = qs.get('next'); if (n) dest.searchParams.set('next', n);
        const { data, error } = await NX.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: dest.href, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
        if (error) throw error; if (!data?.url) throw new Error('Google sign-in did not return an authorization URL.'); location.assign(data.url); }
      catch (err) { b.disabled = false; msg(err.message || 'Google sign-in failed.'); } });
  }
  NX.ready.then(async () => {
    render();
    // Already signed in: send people onward (also handles OAuth/email-confirmation returns).
    if (!recovery && NX.client) { const s = await NX.session(); if (s) { if (qs.get('welcome') === 'created') welcomeEmail(s.user); afterAuth(s.user, false).catch((e) => msg(e.message)); } }
  });
})();
