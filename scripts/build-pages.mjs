// Static page builder: src/pages/**/*.html + src/partials/*.html  ->  project root.
// Output HTML is committed, so Vercel needs no build step. Run `npm run build:pages` after editing src/.
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const pagesDir = path.join(root, 'src/pages');
const partialsDir = path.join(root, 'src/partials');

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p));
    else if (p.endsWith('.html')) out.push(p);
  }
  return out;
}

const partials = {};
for (const f of await readdir(partialsDir)) partials[f.replace(/\.html$/, '')] = await readFile(path.join(partialsDir, f), 'utf8');

function parse(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  const meta = {};
  if (m) for (const line of m[1].split('\n')) { const i = line.indexOf(':'); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return { meta, body: m ? src.slice(m[0].length) : src };
}

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

function render(tpl, vars) {
  let out = tpl;
  for (let i = 0; i < 4; i++) out = out.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, n) => { if (!(n in partials)) throw new Error(`Missing partial ${n}`); return partials[n]; });
  out = out.replace(/\{\{cur:([\w-]+)\}\}/g, (_, k) => (vars.active === k ? 'aria-current="page"' : ''));
  out = out.replace(/\{\{css\}\}/g, list(vars.css).map((c) => {
    const [name, query] = c.split('?', 2);
    return `<link rel="stylesheet" href="${vars.root}assets/css/${name}.css${query ? `?${query}` : ''}">`;
  }).join('\n'));
  out = out.replace(/\{\{js\}\}/g, list(vars.js).map((j) => {
    const [name, query] = j.split('?', 2);
    return `<script src="${vars.root}assets/js/${name}.js${query ? `?${query}` : ''}" defer></script>`;
  }).join('\n'));
  out = out.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : ''));
  return out;
}

let count = 0;
for (const file of await walk(pagesDir)) {
  const rel = path.relative(pagesDir, file);
  const { meta, body } = parse(await readFile(file, 'utf8'));
  const depth = rel.split(path.sep).length - 1;
  const vars = {
    layout: 'site', active: '', css: '', js: '', body: '', description: 'Raisoni Nexus — the student ecosystem for GH Raisoni College: study materials, community, projects, opportunities and events.',
    ...meta, root: '../'.repeat(depth), content: body.trim(), robots: meta.noindex ? 'noindex,nofollow' : 'index,follow', page: rel.replace(/\\/g, '/')
  };
  vars.pageTitle = meta.title && meta.title !== 'Home' ? `${meta.title} | Raisoni Nexus` : 'Raisoni Nexus — Learn. Connect. Grow.';
  if (!partials[`layout-${vars.layout}`]) throw new Error(`No layout ${vars.layout} for ${rel}`);
  // Render content first so partial tokens inside the page resolve too.
  vars.content = render(vars.content, vars);
  const html = render(partials[`layout-${vars.layout}`], vars).replace(/\n{3,}/g, '\n\n');
  const target = path.join(root, rel);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html);
  count++;
}
console.log(`Built ${count} pages.`);
