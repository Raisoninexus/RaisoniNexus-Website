/* Dependency-free SVG charts for the admin workspace: NX.charts.line / bar / donut. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['#7047EB', '#2878F0', '#16BFA4', '#FF8B42', '#FF5E91'];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nice = (max) => { if (max <= 4) return 4; const p = 10 ** Math.floor(Math.log10(max)); const n = max / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
  const short = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));

  function frame(el, label) {
    el.classList.add('chart');
    el.innerHTML = '';
    const wrap = document.createElement('div'); wrap.className = 'chart-wrap';
    el.appendChild(wrap);
    wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', label);
    return wrap;
  }
  function tipper(wrap) {
    const tip = document.createElement('div'); tip.className = 'chart-tip'; tip.hidden = true; wrap.appendChild(tip);
    return (e, text) => {
      if (!text) { tip.hidden = true; return; }
      const r = wrap.getBoundingClientRect(); tip.textContent = text; tip.hidden = false;
      tip.style.left = `${Math.min(r.width - 120, Math.max(0, e.clientX - r.left + 10))}px`; tip.style.top = `${Math.max(0, e.clientY - r.top - 34)}px`;
    };
  }
  function legend(wrap, series) {
    if (series.length < 2) return;
    const l = document.createElement('div'); l.className = 'chart-legend';
    l.innerHTML = series.map((s, i) => `<span><i style="background:${s.color || COLORS[i % 5]}"></i>${esc(s.name)}</span>`).join('');
    wrap.parentElement.appendChild(l);
  }
  /* labels: string[]; series: [{name, values:number[], color?}] */
  function axes(labels, series, kind, opts) {
    const W = 640, H = opts.height || 240, m = { l: 38, r: 10, t: 10, b: 26 };
    const max = nice(Math.max(1, ...series.flatMap((s) => s.values)));
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = labels.length;
    const x = (i) => m.l + (kind === 'bar' ? (iw / n) * (i + .5) : n < 2 ? iw / 2 : (iw / (n - 1)) * i);
    const y = (v) => m.t + ih - (v / max) * ih;
    let g = '';
    for (let t = 0; t <= 4; t++) { const v = (max / 4) * t; g += `<line class="ax" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="tx" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${short(Math.round(v))}</text>`; }
    const step = Math.ceil(n / 7);
    labels.forEach((lb, i) => { if (i % step === 0 || i === n - 1) g += `<text class="tx" x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(lb)}</text>`; });
    return { W, H, m, iw, ih, n, x, y, g, max };
  }
  function line(el, { labels = [], series = [], height, label = 'Line chart', unit = '' } = {}) {
    const wrap = frame(el, label);
    if (!labels.length || !series.some((s) => s.values.some((v) => v > 0))) { wrap.innerHTML = '<p class="muted" style="padding:24px 0;text-align:center">No activity in this period.</p>'; wrap.removeAttribute('role'); return; }
    const a = axes(labels, series, 'line', { height });
    let body = a.g;
    series.forEach((s, si) => {
      const c = s.color || COLORS[si % 5];
      const pts = s.values.map((v, i) => `${a.x(i).toFixed(1)},${a.y(v).toFixed(1)}`);
      body += `<path class="area" fill="${c}" d="M${a.x(0)},${a.y(0)} L${pts.join(' L')} L${a.x(a.n - 1)},${a.y(0)}Z"/><polyline class="ln" stroke="${c}" points="${pts.join(' ')}"/>`;
    });
    body += labels.map((_, i) => `<rect data-i="${i}" x="${a.x(i) - a.iw / a.n / 2}" y="${a.m.t}" width="${a.iw / a.n}" height="${a.ih}" fill="transparent"/>`).join('');
    wrap.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 ${a.W} ${a.H}" preserveAspectRatio="xMidYMid meet" focusable="false">${body}</svg>`);
    const tip = tipper(wrap);
    wrap.querySelectorAll('rect[data-i]').forEach((r) => {
      r.addEventListener('pointermove', (e) => { const i = +r.dataset.i; tip(e, `${labels[i]}: ${series.map((s) => `${s.name ? `${s.name} ` : ''}${s.values[i]}`).join(' · ')}${unit}`); });
      r.addEventListener('pointerleave', () => tip(null));
    });
    legend(wrap, series);
  }
  function bar(el, { labels = [], series = [], height, label = 'Bar chart', unit = '' } = {}) {
    const wrap = frame(el, label);
    if (!labels.length || !series.some((s) => s.values.some((v) => v > 0))) { wrap.innerHTML = '<p class="muted" style="padding:24px 0;text-align:center">No data in this period.</p>'; wrap.removeAttribute('role'); return; }
    const a = axes(labels, series, 'bar', { height });
    const gw = (a.iw / a.n) * .7, bw = gw / series.length;
    let body = a.g;
    series.forEach((s, si) => s.values.forEach((v, i) => {
      const h = a.ih - (a.y(v) - a.m.t);
      body += `<rect class="bar" data-i="${i}" data-s="${si}" x="${a.x(i) - gw / 2 + bw * si}" y="${a.y(v)}" width="${Math.max(2, bw - 2)}" height="${Math.max(0, h)}" fill="${s.color || COLORS[si % 5]}"/>`;
    }));
    wrap.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 ${a.W} ${a.H}" focusable="false">${body}</svg>`);
    const tip = tipper(wrap);
    wrap.querySelectorAll('rect.bar').forEach((r) => {
      r.addEventListener('pointermove', (e) => { const i = +r.dataset.i; const s = series[+r.dataset.s]; tip(e, `${labels[i]}: ${s.values[i]}${unit}${series.length > 1 ? ` (${s.name})` : ''}`); });
      r.addEventListener('pointerleave', () => tip(null));
    });
    legend(wrap, series);
  }
  function donut(el, { items = [], label = 'Donut chart' } = {}) {
    const wrap = frame(el, label);
    const total = items.reduce((t, d) => t + d.value, 0);
    if (!total) { wrap.innerHTML = '<p class="muted" style="padding:24px 0;text-align:center">No data in this period.</p>'; wrap.removeAttribute('role'); return; }
    const R = 70, C = 2 * Math.PI * R; let off = 0;
    const arcs = items.map((d, i) => { const len = (d.value / total) * C; const s = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${d.color || COLORS[i % 5]}" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"><title>${esc(d.label)}: ${d.value}</title></circle>`; off += len; return s; }).join('');
    wrap.insertAdjacentHTML('afterbegin', `<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 180 180" style="width:170px;flex:none" focusable="false">${arcs}<text x="90" y="88" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor">${total}</text><text x="90" y="106" text-anchor="middle" class="tx">total</text></svg><ul class="chart-legend" style="flex-direction:column;margin:0;padding:0;list-style:none">${items.map((d, i) => `<li><i style="background:${d.color || COLORS[i % 5]}"></i>${esc(d.label)} — <strong>${d.value}</strong></li>`).join('')}</ul></div>`);
  }
  window.NX = window.NX || {};
  window.NX.charts = { line, bar, donut, COLORS };
})();
