// Officer and director pay from Sutter Health's 2024 Form 990 (Part VII and Schedule J),
// transcribed from the filing in lib/sources/sutter-990-2024.json. Every row links to its page in the PDF.
import f990 from '../lib/sources/sutter-990-2024.json';

const usd = n => `$${n.toLocaleString('en-US')}`;
const millions = n => `$${(n / 1e6).toFixed(1)} million`;
const pdfPage = page => `${f990.pdfPath}#page=${page}`;

function PageLink({ page, children }) {
  return <a href={pdfPage(page)} target="_blank" rel="noopener noreferrer">{children ?? `p. ${page}`}</a>;
}

export default function OfficerPay() {
  const withJ = f990.people
    .filter(p => p.scheduleJ)
    .map(p => ({ ...p, grand: p.scheduleJ.total + p.scheduleJ.relatedTotal }))
    .sort((a, b) => b.grand - a.grand);
  const board = f990.people.filter(p => !p.scheduleJ);
  const ceo = withJ.find(p => /CEO/.test(p.title) && !p.roles.includes('former'));
  const cj = ceo.scheduleJ;
  const severance = f990.people.filter(p => p.severance).sort((a, b) => b.severance.amount - a.severance.amount);
  const staffing = f990.topContractors.filter(c => /staffing/i.test(c.service));

  return (
    <>
      <section aria-labelledby="who-got-paid">
        <h2 id="who-got-paid">Who got paid, tax year {f990.taxYear}</h2>
        <p className="describe">
          Nonprofits must list their officers, directors and best-paid employees by name in Part VII of the Form 990, and break
          down the pay of anyone over $150,000 in Schedule J. These figures are copied from Sutter Health’s{' '}
          <a href={f990.pdfPath} target="_blank" rel="noopener noreferrer">{f990.taxYear} return</a>; each row links to its page.
        </p>

        <div className="spotlight">
          <div className="spotlight-text">
            <p className="spotlight-name">{ceo.name}, {ceo.title.replace(', SH', ', Sutter Health')}</p>
            <p className="stat-num">{millions(cj.total)}</p>
            <p className="stat-label">total compensation for {f990.taxYear}, including</p>
            <ul className="breakdown">
              <li><strong>{millions(cj.bonusIncentive)}</strong> in bonus and incentive pay</li>
              <li><strong>{millions(cj.base)}</strong> in base salary</li>
              <li><strong>{usd(cj.retirementDeferred)}</strong> in retirement and deferred compensation</li>
              <li><strong>{usd(cj.nontaxableBenefits)}</strong> in nontaxable benefits</li>
            </ul>
          </div>
          <figure className="filing-crop">
            <a href={pdfPage(cj.page)} target="_blank" rel="noopener noreferrer">
              <img src="/sources/990-2024-schedule-j-ceo.png" alt={`Schedule J row from the filing: ${ceo.name}, base ${usd(cj.base)}, bonus and incentive ${usd(cj.bonusIncentive)}, other ${usd(cj.otherReportable)}, retirement ${usd(cj.retirementDeferred)}, nontaxable benefits ${usd(cj.nontaxableBenefits)}, total ${usd(cj.total)}.`} />
            </a>
            <figcaption>As filed: Schedule J, Part II, <PageLink page={cj.page}>page {cj.page} of the PDF</PageLink>.</figcaption>
          </figure>
          <figure className="filing-crop narrow">
            <a href={pdfPage(ceo.partVII.page)} target="_blank" rel="noopener noreferrer">
              <img src="/sources/990-2024-part-vii-ceo.png" alt={`Part VII row from the filing: ${ceo.name}, ${ceo.hoursPerWeek} hours a week, reportable compensation ${usd(ceo.partVII.fromOrg)}, other compensation ${usd(ceo.partVII.otherComp)}.`} />
            </a>
            <figcaption>As filed: Part VII, <PageLink page={ceo.partVII.page}>page {ceo.partVII.page} of the PDF</PageLink>.</figcaption>
          </figure>
        </div>

        <h3>Officers, key employees and highest-paid staff</h3>
        <p className="table-label">Schedule J, Part II. Sorted by total. “Total” is column E plus any pay from related organizations.</p>
        <div className="table-wrap">
          <table className="filings people">
            <caption className="sr-only">Sutter Health officer and key employee compensation, tax year {f990.taxYear}</caption>
            <thead>
              <tr>
                <th scope="col">Name and title</th>
                <th scope="col">Base salary</th>
                <th scope="col">Bonus &amp; incentive</th>
                <th scope="col">Other reportable</th>
                <th scope="col">Retirement &amp; deferred</th>
                <th scope="col">Nontaxable benefits</th>
                <th scope="col">From related orgs</th>
                <th scope="col">Total</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {withJ.map(p => {
                const j = p.scheduleJ;
                return (
                  <tr key={p.name}>
                    <th scope="row">
                      <span className="who">{p.name}{p.roles.includes('former') && <span className="tag">former</span>}</span>
                      <span className="what">{p.title}</span>
                    </th>
                    <td>{usd(j.base)}</td>
                    <td>{usd(j.bonusIncentive)}</td>
                    <td>{usd(j.otherReportable)}{p.severance && <sup><a href="#severance" aria-label="includes severance">*</a></sup>}</td>
                    <td>{usd(j.retirementDeferred)}</td>
                    <td>{usd(j.nontaxableBenefits)}</td>
                    <td>{usd(j.relatedTotal)}</td>
                    <td className="total">{usd(p.grand)}</td>
                    <td><PageLink page={j.page} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <h3 id="severance">Severance</h3>
        <p className="describe">
          Schedule J’s notes (<PageLink page={59}>page 59</PageLink>) say these departing executives received severance, which is
          included in “other reportable” above:
        </p>
        <ul className="notes compact">
          {severance.map(p => (
            <li key={p.name}>{p.name}, {p.title}: <strong>{usd(p.severance.amount)}</strong></li>
          ))}
        </ul>

        <h3>Board of directors</h3>
        <p className="describe">
          Directors listed in Part VII (<PageLink page={16}>pages 16–18</PageLink>) who were not broken out in Schedule J,
          with the hours a week the filing says they worked:
        </p>
        <ul className="board">
          {board.map(p => (
            <li key={p.name}>
              <span>{p.name}{p.title !== 'Director' && <span className="what"> · {p.title}</span>}</span>
              <span>{usd(p.partVII.fromOrg)} <span className="what">· {p.hoursPerWeek} hrs/week</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="contractors">
        <h2 id="contractors">Top contractors</h2>
        <p className="describe">
          The five independent contractors Sutter Health paid most in {f990.taxYear} (Part VII, Section B,{' '}
          <PageLink page={f990.contractorsPage}>page {f990.contractorsPage}</PageLink>).{' '}
          {staffing.length > 0 && <>Two are staffing agencies, together paid {millions(staffing.reduce((s, c) => s + c.amount, 0))}.</>}
        </p>
        <div className="table-wrap">
          <table className="filings contractors">
            <caption className="sr-only">Top five independent contractors, tax year {f990.taxYear}</caption>
            <thead><tr><th scope="col">Contractor</th><th scope="col">Service, as described</th><th scope="col">Paid</th></tr></thead>
            <tbody>
              {f990.topContractors.map(c => (
                <tr key={c.name}><th scope="row">{c.name}</th><td>{c.service}</td><td>{usd(c.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="source-line">
          The same page reports that {f990.peopleOver100k.count.toLocaleString('en-US')} people received more than $100,000 from
          Sutter Health, and {f990.contractorsOver100k.count} contractors were paid more than $100,000.
        </p>
      </section>
    </>
  );
}
