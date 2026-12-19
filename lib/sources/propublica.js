// Sutter Health's own IRS Form 990 filings, read from ProPublica's Nonprofit Explorer API at build time.
// API docs: https://projects.propublica.org/nonprofits/api
// Terms: https://www.propublica.org/about/propublica-data-terms-of-use
//   (cite ProPublica; don't alter the figures; don't republish the dataset wholesale)
// If the API can't be reached during a build, the page falls back to the committed snapshot,
// refreshed with `npm run refresh-sources`.

import snapshot from './propublica-snapshot.json';
import { fetchOrgs } from './propublica-api.mjs';

export { API_DOCS, TERMS_URL, IRS_SEARCH_URL, ORGS } from './propublica-api.mjs';

// Live data when the build can reach the API; otherwise the committed snapshot, labeled as such.
export async function getSutterFilings() {
  try {
    return { ...(await fetchOrgs()), live: true };
  } catch (err) {
    console.warn(`[sources] Using snapshot from ${snapshot.retrievedAt}: ${err.message}`);
    return { ...snapshot, live: false };
  }
}
