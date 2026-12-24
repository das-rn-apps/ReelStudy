import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.resolve(__dirname, '../src/data/videos.ts');

const source = fs.readFileSync(catalogPath, 'utf8');
const ids = [...source.matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1]);

if (ids.length === 0) {
  console.error('ERROR: No video IDs found in src/data/videos.ts');
  process.exit(1);
}

const seen = new Set();
const duplicates = [];
const malformed = [];
for (const id of ids) {
  if (seen.has(id)) duplicates.push(id);
  seen.add(id);
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) malformed.push(id);
}

let failures = 0;

if (duplicates.length > 0) {
  console.error(`FAIL duplicate IDs: ${duplicates.join(', ')}`);
  failures += duplicates.length;
}
if (malformed.length > 0) {
  console.error(`FAIL malformed IDs: ${malformed.join(', ')}`);
  failures += malformed.length;
}

const uniqueIds = [...seen];
const results = await Promise.all(
  uniqueIds.map(async (id) => {
    const endpoint = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(id)}&format=json`;
    try {
      const res = await fetch(endpoint);
      if (!res.ok) {
        return { ok: false, id, detail: `HTTP ${res.status}` };
      }
      const data = await res.json();
      if (
        typeof data?.title !== 'string' ||
        data.title.trim().length === 0 ||
        typeof data?.author_name !== 'string' ||
        data.author_name.trim().length === 0
      ) {
        return { ok: false, id, detail: 'Invalid oEmbed JSON payload' };
      }
      return { ok: true, id, detail: `HTTP 200 | ${data.author_name} | ${data.title}` };
    } catch (err) {
      return { ok: false, id, detail: err instanceof Error ? err.message : String(err) };
    }
  })
);

for (const result of results) {
  if (result.ok) {
    console.log(`OK   ${result.id} — ${result.detail}`);
  } else {
    console.error(`FAIL ${result.id} — ${result.detail}`);
    failures += 1;
  }
}

const passed = results.length - results.filter((r) => !r.ok).length;
console.log(`\nSummary: ${passed}/${uniqueIds.length} unique video IDs passed oEmbed HTTP 200 (${failures} failure(s)).`);

if (failures > 0) {
  process.exit(1);
}
