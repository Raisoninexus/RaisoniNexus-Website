// Optional: write assets/js/supabase-config.js from environment variables (Vercel build command: `node scripts/generate-config.mjs`).
// Only the PUBLIC project URL and the publishable/anon key belong here. Never put a service-role key in this file.
import { writeFile } from 'node:fs/promises';
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) { console.log('SUPABASE_URL / SUPABASE_ANON_KEY not set; keeping the committed assets/js/supabase-config.js'); process.exit(0); }
if (/service_role/i.test(key) || key.split('.').length === 3 && /"role"\s*:\s*"service_role"/.test(Buffer.from(key.split('.')[1], 'base64url').toString())) { console.error('Refusing to write a service-role key into client code.'); process.exit(1); }
await writeFile(new URL('../assets/js/supabase-config.js', import.meta.url), `window.RN_SUPABASE_CONFIG = ${JSON.stringify({ url, anonKey: key }, null, 2)};\n`);
console.log('Wrote assets/js/supabase-config.js');
