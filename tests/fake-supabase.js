/* TEST-ONLY in-memory stand-in for @supabase/supabase-js (never shipped to pages).
   Playwright serves this in place of the CDN bundle and seeds window.__FAKE = { tables, user, rpc, functions }.
   It implements just enough of the PostgREST query builder to exercise the real page code offline. */
(function () {
  const F = (window.__FAKE = window.__FAKE || { tables: {}, user: null, rpc: {}, functions: {}, log: [] });
  const REL = { branches: 'branch_id', semesters: 'semester_id', subjects: 'subject_id', resources: 'resource_id' };
  const fnOf = (h) => (typeof h === 'string' && h.startsWith('@fn:') ? (0, eval)('(' + h.slice(4) + ')') : h);
  const T = (n) => (F.tables[n] = F.tables[n] || []);
  const uid = () => 'id-' + Math.random().toString(36).slice(2, 10);
  const like = (v, pat) => new RegExp('^' + String(pat).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i').test(String(v ?? ''));
  function cmp(row, f) {
    const v = row[f.col];
    switch (f.op) {
      case 'eq': return v === f.val; case 'neq': return v !== f.val;
      case 'gt': return v > f.val; case 'gte': return v >= f.val; case 'lt': return v < f.val; case 'lte': return v <= f.val;
      case 'in': return f.val.includes(v); case 'ilike': return like(v, f.val); case 'is': return f.val === null ? v == null : v === f.val;
      case 'not': return !cmp(row, { col: f.col, op: f.val[0], val: f.val[1] });
      case 'or': return f.val.split(/,(?![^(]*\))/).some((part) => { const m = part.match(/^([\w]+)\.(\w+)\.(.*)$/); if (!m) return false; const val = m[2] === 'in' ? m[3].replace(/[()]/g, '').split(',') : m[2] === 'is' && m[3] === 'null' ? null : m[3]; return cmp(row, { col: m[1], op: m[2], val }); });
      case 'contains': return Array.isArray(v) && f.val.every((x) => v.includes(x));
    }
    return true;
  }
  function embed(row, sel) {
    const out = { ...row };
    for (const m of sel.matchAll(/(\w+)\(([\w,*]+)\)/g)) {
      const fk = REL[m[1]]; if (!fk) continue;
      out[m[1]] = T(m[1]).find((r) => r.id === row[fk]) || null;
    }
    return out;
  }
  class Q {
    constructor(t) { this.t = t; this.f = []; this.ord = []; this.act = 'select'; this.sel = '*'; this.opts = {}; }
    select(s = '*', o = {}) { if (this.act === 'select') { this.sel = s; this.opts = o; } else this.ret = true; return this; }
    insert(v) { this.act = 'insert'; this.val = v; return this; } update(v) { this.act = 'update'; this.val = v; return this; }
    upsert(v) { this.act = 'upsert'; this.val = v; return this; } delete() { this.act = 'delete'; return this; }
    order(c, o = {}) { this.ord.push([c, o.ascending !== false]); return this; } range(a, b) { this.rg = [a, b]; return this; } limit(n) { this.lim = n; return this; }
    maybeSingle() { this.one = 'maybe'; return this; } single() { this.one = 'single'; return this; }
    or(s) { this.f.push({ op: 'or', val: s }); return this; } not(c, op, v) { this.f.push({ col: c, op: 'not', val: [op, v] }); return this; }
    then(res, rej) { return this.run().then(res, rej); }
  }
  ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'ilike', 'is', 'contains'].forEach((op) => (Q.prototype[op] = function (col, val) { this.f.push({ col, op, val }); return this; }));
  Q.prototype.run = async function () {
    F.log.push([this.act, this.t]);
    if (F.fail && F.fail[this.t]) return { data: null, error: { message: 'forced failure', code: 'X' }, count: null };
    const rows = T(this.t);
    const match = (r) => this.f.every((f) => (f.op === 'or' ? cmp(r, f) : cmp(r, f)));
    if (this.act === 'insert' || this.act === 'upsert') {
      const arr = (Array.isArray(this.val) ? this.val : [this.val]).map((v) => ({ id: uid(), created_at: new Date().toISOString(), ...v }));
      if (F.user) arr.forEach((r) => { if (['projects', 'discussions', 'discussion_replies'].includes(this.t)) r.author_name = r.author_name || F.profile?.name || 'Student'; });
      rows.push(...arr);
      return { data: this.ret ? (Array.isArray(this.val) ? arr : arr[0]) : null, error: null };
    }
    if (this.act === 'update') { const hit = rows.filter(match); hit.forEach((r) => Object.assign(r, this.val)); return { data: hit, error: null }; }
    if (this.act === 'delete') { F.tables[this.t] = rows.filter((r) => !match(r)); return { data: null, error: null }; }
    let out = rows.filter(match);
    const total = out.length;
    for (const [c, asc] of [...this.ord].reverse()) out = [...out].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
    if (this.rg) out = out.slice(this.rg[0], this.rg[1] + 1); if (this.lim) out = out.slice(0, this.lim);
    if (this.opts.head) return { data: null, error: null, count: total };
    out = out.map((r) => embed(r, this.sel));
    const count = this.opts.count ? total : null;
    if (this.one) { if (!out.length) return this.one === 'single' ? { data: null, error: { message: 'no rows', code: 'PGRST116' } } : { data: null, error: null }; return { data: out[0], error: null, count }; }
    return { data: out, error: null, count };
  };
  const listeners = [];
  const authApi = {
    getSession: async () => ({ data: { session: F.user ? { user: F.user, access_token: 't' } : null }, error: null }),
    getUser: async () => ({ data: { user: F.user }, error: null }),
    onAuthStateChange: (cb) => { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
    signInWithPassword: async ({ email }) => { const u = (F.accounts || {})[email]; if (!u) return { data: null, error: { message: 'Invalid login credentials' } }; F.user = u; return { data: { user: u, session: { user: u } }, error: null }; },
    signUp: async ({ email, options }) => { F.signups = (F.signups || []).concat({ email, options }); return { data: { user: { id: uid(), identities: [1] }, session: null }, error: null }; },
    signOut: async () => { F.user = null; return { error: null }; },
    resetPasswordForEmail: async (email) => { F.resets = (F.resets || []).concat(email); return { error: null }; },
    updateUser: async () => ({ error: null }),
    signInWithOAuth: async () => ({ data: { url: '#google' }, error: null })
  };
  window.supabase = {
    createClient: () => ({
      from: (t) => new Q(t),
      auth: authApi,
      rpc: async (name, args) => { F.log.push(['rpc', name]); const h = fnOf(F.rpc[name]); if (h === undefined) return { data: null, error: { message: `rpc ${name} not found`, code: 'PGRST202' } }; return { data: typeof h === 'function' ? h(args) : h, error: null }; },
      functions: { invoke: async (name, o) => { F.log.push(['fn', name, o?.body]); const h = fnOf(F.functions[name]); if (!F.user && name === 'download-resource') return { data: null, error: { message: 'Authentication required', context: { json: async () => ({ error: 'Authentication required to download study materials.' }) } } }; return h ? { data: typeof h === 'function' ? h(o?.body) : h, error: null } : { data: null, error: { message: 'fn missing' } }; } },
      storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }), createSignedUrl: async () => ({ data: { signedUrl: 'https://example.test/signed' }, error: null }) }) }
    })
  };
})();
