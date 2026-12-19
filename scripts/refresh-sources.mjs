// Refreshes lib/sources/propublica-snapshot.json, the fallback used when a build can't reach ProPublica.
import { writeFile } from 'node:fs/promises';

const { fetchOrgs } = await import('../lib/sources/propublica-api.mjs');
const data = await fetchOrgs();
const out = new URL('../lib/sources/propublica-snapshot.json', import.meta.url);
await writeFile(out, JSON.stringify(data, null, 2) + '\n');
console.log(`Saved ${data.orgs.length} organizations, retrieved ${data.retrievedAt}`);
