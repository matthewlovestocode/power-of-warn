// Fetches Sutter Health's Form 990 summary data from ProPublica's Nonprofit Explorer API.
// Shared by the site build (lib/sources/propublica.js) and scripts/refresh-sources.mjs.

export const API_BASE = 'https://projects.propublica.org/nonprofits/api/v2';
export const API_DOCS = 'https://projects.propublica.org/nonprofits/api';
export const TERMS_URL = 'https://www.propublica.org/about/propublica-data-terms-of-use';
export const IRS_SEARCH_URL = 'https://apps.irs.gov/app/eos/';

// Current filers in the Sutter system. Sutter East Bay and Central Valley Hospitals stopped filing after 2017.
export const ORGS = [
  { ein: 942788907, role: 'Parent organization (system headquarters)' },
  { ein: 940562680, role: 'Hospital affiliate (Bay Area hospitals)' },
  { ein: 941156621, role: 'Hospital affiliate (Sacramento Valley hospitals)' },
];

const YEARS = 6;

// Only the fields the page shows, exactly as ProPublica reports them.
function trim(json, role) {
  const o = json.organization;
  return {
    ein: o.ein,
    name: o.name,
    city: o.city,
    state: o.state,
    role,
    profileUrl: `https://projects.propublica.org/nonprofits/organizations/${o.ein}`,
    apiUrl: `${API_BASE}/organizations/${o.ein}.json`,
    filings: json.filings_with_data
      .filter(f => f.formtype === 0)
      .slice(0, YEARS)
      .map(f => ({
        year: f.tax_prd_yr,
        period: f.tax_prd,
        totalRevenue: f.totrevenue,
        totalExpenses: f.totfuncexpns,
        investmentIncome: f.invstmntinc,
        officerPay: f.compnsatncurrofcr,
        otherWages: f.othrsalwages,
        netAssetsEnd: f.totnetassetend,
        pdfUrl: f.pdf_url,
      })),
  };
}

export async function fetchOrgs() {
  const orgs = [];
  let dataSource;
  for (const { ein, role } of ORGS) {
    const res = await fetch(`${API_BASE}/organizations/${ein}.json`, {
      headers: { 'User-Agent': 'nonprofit-explorer-client' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`ProPublica API ${res.status} for EIN ${ein}`);
    const json = await res.json();
    dataSource = json.data_source;
    orgs.push(trim(json, role));
  }
  return { retrievedAt: new Date().toISOString(), dataSource, orgs };
}
