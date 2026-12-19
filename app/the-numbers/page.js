import Link from 'next/link';
import { getSutterFilings, API_DOCS, TERMS_URL, IRS_SEARCH_URL } from '../../lib/sources/propublica';
import OfficerPay from '../../components/OfficerPay';
import f990 from '../../lib/sources/sutter-990-2024.json';

export const metadata = {
  title: 'The Numbers',
  description: "Figures from Sutter Health's own IRS Form 990 tax returns, with links to every filing.",
};

const full = n => (n == null ? '—' : `$${n.toLocaleString('en-US')}`);
function short(n) {
  if (n == null) return '—';
  const a = Math.abs(n), sign = n < 0 ? '−' : '';
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(2)} billion`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(1)} million`;
  return `${sign}$${a.toLocaleString('en-US')}`;
}
const einText = n => { const s = String(n).padStart(9, '0'); return `${s.slice(0, 2)}-${s.slice(2)}`; };
const ein = n => <span className="nowrap">{einText(n)}</span>;
const day = iso => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

function FilingTable({ org }) {
  return (
    <>
    <p className="table-label">{org.name}, EIN {ein(org.ein)}: Form 990 by tax year.</p>
    <div className="table-wrap">
      <table className="filings">
        <caption className="sr-only">{org.name}, EIN {einText(org.ein)}: Form 990 by tax year</caption>
        <thead>
          <tr>
            <th scope="col">Tax year</th>
            <th scope="col">Total revenue</th>
            <th scope="col">Total expenses</th>
            <th scope="col">Investment income</th>
            <th scope="col" className="wide">Pay to current officers, directors &amp; key employees</th>
            <th scope="col">Filing</th>
          </tr>
        </thead>
        <tbody>
          {org.filings.map(f => (
            <tr key={f.period}>
              <th scope="row">{f.year}</th>
              <td>{full(f.totalRevenue)}</td>
              <td>{full(f.totalExpenses)}</td>
              <td>{full(f.investmentIncome)}</td>
              <td>{full(f.officerPay)}</td>
              <td>{f.pdfUrl ? <a href={f.pdfUrl} target="_blank" rel="noopener noreferrer">Form 990 (PDF)</a> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

export default async function TheNumbers() {
  const data = await getSutterFilings();
  const [parent, ...affiliates] = data.orgs;
  const latest = parent.filings[0];
  const prior = parent.filings[1];

  return (
    <article className="numbers">
      <h1 className="page-title">The Numbers</h1>
      <p className="intro">
        The cartoons and the game are satire. This page is not. Every figure here comes from Sutter Health’s own
        tax returns (IRS Form 990), which nonprofits must file every year, as published by{' '}
        <a href="https://projects.propublica.org/nonprofits/" target="_blank" rel="noopener noreferrer">ProPublica’s Nonprofit Explorer</a>.
        Every figure links back to the filing it came from.
      </p>

      <section aria-labelledby="latest">
        <h2 id="latest">Sutter Health, tax year {latest.year}</h2>
        <p className="describe">From the parent organization’s Form 990 ({parent.name}, {parent.city}, EIN {ein(parent.ein)}).</p>
        <div className="stats">
          <div className="stat">
            <span className="stat-num">{short(latest.officerPay)}</span>
            <span className="stat-label">paid to current officers, directors and key employees</span>
            {prior && <span className="stat-note">{short(prior.officerPay)} the year before</span>}
          </div>
          <div className="stat">
            <span className="stat-num">{short(latest.investmentIncome)}</span>
            <span className="stat-label">in investment income</span>
          </div>
          <div className="stat">
            <span className="stat-num">{short(latest.totalRevenue)}</span>
            <span className="stat-label">total revenue</span>
          </div>
          <div className="stat">
            <span className="stat-num">{short(latest.totalRevenue - latest.totalExpenses)}</span>
            <span className="stat-label">revenue left over after expenses</span>
          </div>
        </div>
        <p className="source-line">
          Source: <a href={latest.pdfUrl} target="_blank" rel="noopener noreferrer">Sutter Health Form 990, tax year {latest.year}</a>, via ProPublica Nonprofit Explorer.
        </p>
      </section>

      <OfficerPay />

      <section aria-labelledby="by-year">
        <h2 id="by-year">Year by year</h2>
        <FilingTable org={parent} />
      </section>

      <section aria-labelledby="hospitals">
        <h2 id="hospitals">The hospital affiliates</h2>
        <p className="describe">
          Sutter’s hospitals file their own returns under separate affiliates, so the parent’s revenue is only part of
          the system’s. These are the two hospital affiliates that currently file.
        </p>
        {affiliates.map(org => (
          <div key={org.ein} className="affiliate">
            <h3>{org.name} <span className="role">{org.role}</span></h3>
            <FilingTable org={org} />
          </div>
        ))}
      </section>

      <section aria-labelledby="reading">
        <h2 id="reading">How to read these numbers</h2>
        <ul className="notes">
          <li><strong>The tax year is the year the money covers</strong>, not the year the return was filed. Returns are filed many months after the year ends.</li>
          <li><strong>“Pay to current officers, directors and key employees” is a total for several people</strong>, not one salary. Each person’s pay is broken out in Schedule J of the PDF.</li>
          <li><strong>Don’t add the returns together.</strong> Money moves between the parent and its affiliates, and the same executives can be reported on more than one return.</li>
          <li><strong>“Revenue left over after expenses”</strong> is total revenue minus total expenses as reported on the return. It is not the system’s audited operating margin.</li>
          <li><strong>The officer and director figures were copied by hand</strong> from the scanned {f990.taxYear} return, which has no searchable text. Every Schedule J row was checked against Part VII: the three pay columns add up to the Part VII figure for that person, and all 28 rows match.</li>
          <li><strong>The return’s own Part VII total doesn’t equal the sum of its rows.</strong> Line 1d on <a href={`${f990.pdfPath}#page=${f990.partVIITotals.page}`} target="_blank" rel="noopener noreferrer">page {f990.partVIITotals.page}</a> reports {full(f990.partVIITotals.fromOrg)}; the rows listed add up to more. This page shows each row as filed.</li>
          <li><strong>The headline “paid to current officers” figure comes from ProPublica’s summary of the return</strong>, which uses a different line from the Part VII table, so the two don’t match exactly.</li>
          <li><strong>Schedule J’s “Total” includes retirement contributions and benefits</strong>, not just salary. Its last column, pay reported as deferred on an earlier return, is already counted and isn’t added again here.</li>
          <li>Figures are reproduced as filed. ProPublica notes that the data may contain errors or omissions; the PDFs are the authoritative copy.</li>
        </ul>
      </section>

      <section aria-labelledby="sources" className="sources">
        <h2 id="sources">Sources</h2>
        <p>
          Data provided by <a href={API_DOCS} target="_blank" rel="noopener noreferrer">ProPublica’s Nonprofit Explorer API</a>,
          used under ProPublica’s <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">Data Terms of Use</a>.
          ProPublica draws on these IRS datasets:
        </p>
        <ul>
          <li><a href="https://www.irs.gov/charities-non-profits/exempt-organizations-business-master-file-extract-eo-bmf" target="_blank" rel="noopener noreferrer">IRS Exempt Organizations Business Master File Extract (EO BMF)</a></li>
          <li><a href="https://www.irs.gov/uac/soi-tax-stats-annual-extract-of-tax-exempt-organization-financial-data" target="_blank" rel="noopener noreferrer">IRS Annual Extract of Tax-Exempt Organization Financial Data</a></li>
        </ul>
        <p>Organizations on this page:</p>
        <ul>
          {data.orgs.map(o => (
            <li key={o.ein}>
              {o.name}, EIN {ein(o.ein)}: <a href={o.profileUrl} target="_blank" rel="noopener noreferrer">all filings on ProPublica</a>
            </li>
          ))}
        </ul>
        <p>
          Officer and director pay: <a href={f990.pdfPath} target="_blank" rel="noopener noreferrer">Sutter Health Form 990, tax year {f990.taxYear}</a> (PDF,
          as filed with the IRS; DLN {f990.dln}), Part VII and Schedule J. Our copy was downloaded from{' '}
          <a href={f990.pdfOriginalUrl} target="_blank" rel="noopener noreferrer">ProPublica</a>.
        </p>
        <p>
          To check a return with the IRS directly, search by EIN in the IRS{' '}
          <a href={IRS_SEARCH_URL} target="_blank" rel="noopener noreferrer">Tax Exempt Organization Search</a>.
        </p>
        <p className="retrieved">
          Data retrieved {day(data.retrievedAt)}{data.live ? ', when this page was last published.' : ' (saved copy; the live source could not be reached when this page was published).'}
        </p>
      </section>

      <p className="back"><Link href="/">← back to the cartoons</Link></p>
    </article>
  );
}
