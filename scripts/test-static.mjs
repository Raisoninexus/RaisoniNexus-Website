import { readdir, readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (['.git', 'node_modules', 'legacy', 'src'].includes(entry.name)) continue; // src = page templates (compiled to root); legacy = archived
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else files.push(fullPath);
  }
  return files;
}

const files = await walk(root);
const jsFiles = files.filter((file) => file.endsWith('.js'));
let failures = 0;

for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failures += 1;
    console.error(`JavaScript syntax failed: ${path.relative(root, file)}\n${result.stderr || result.stdout}`);
  }
}

const htmlFiles = files.filter((file) => file.endsWith('.html'));
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((match) => match[1]);
  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|javascript:)/.test(ref)) continue;
    const cleanRef = ref.replace(/^\//, '').split(/[?#]/)[0];
    const target = path.resolve(path.dirname(file), cleanRef);
    try {
      await stat(target);
    } catch {
      failures += 1;
      console.error(`Missing local reference: ${path.relative(root, file)} -> ${ref}`);
    }
  }
}

for (const required of ['manifest.webmanifest', 'sw.js', 'vercel.json', 'assets/icons/sprite.svg']) {
  try {
    await stat(path.resolve(root, required));
  } catch {
    failures += 1;
    console.error(`Missing required PWA/AI file: ${required}`);
  }
}

if (failures) {
  console.error(`Static validation failed with ${failures} issue(s).`);
  process.exit(1);
}
console.log(`Static validation passed: ${jsFiles.length} JavaScript files, ${htmlFiles.length} HTML files.`);
