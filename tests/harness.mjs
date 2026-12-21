// Offline UI test harness: static server + Playwright with the Supabase client replaced by tests/fake-supabase.js.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
export const siteRoot = path.resolve(here, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

export async function serve(port = 0) {
  const server = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    let file = path.join(siteRoot, p);
    try { if (!(await stat(file)).isFile()) throw 0; } catch { file += '.html'; }
    try { const buf = await readFile(file); res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }); res.end(buf); }
    catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}
export async function browser() { return chromium.launch(); }
const fakeJs = await readFile(path.join(here, 'fake-supabase.js'), 'utf8');
export async function openPage(b, { device, seed, viewport = { width: 1280, height: 800 } } = {}) {
  const ctx = await b.newContext(device ? { ...devices[device] } : { viewport });
  const page = await ctx.newPage();
  const errors = []; const failed = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) errors.push(m.text()); });
  // Playwright runs the most recently registered matching route first: register the catch-all FIRST.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, (r) => r.fulfill({ contentType: 'text/javascript', body: fakeJs }));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (seed) await page.addInitScript((s) => { window.__FAKE = s; }, seed);
  page.errors = errors; page.failed = failed; page.on('requestfailed', (r) => { if (!/fonts|cdn|example/.test(r.url())) failed.push(r.url()); });
  return page;
}
