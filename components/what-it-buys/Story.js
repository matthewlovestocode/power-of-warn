'use client';
// The scroll story. All words and numbers live in the page itself; the 3D scene behind them is decoration
// that loads only when the browser can draw it and the visitor hasn't asked for reduced motion.
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { CNA_URL } from '../../lib/site';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

const usd = n => `$${Math.round(n).toLocaleString('en-US')}`;
const mil = n => `$${(n / 1e6).toFixed(1)} million`;
const num = n => n.toLocaleString('en-US');

function Src({ s }) {
  return <a className="src" href={s.href} target="_blank" rel="noopener noreferrer">Source: {s.label} ↗</a>;
}

// Static stand-in for the 3D nurses: one dot per nurse-year.
function Dots({ n, label }) {
  return <div className="dots" role="img" aria-label={label}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>;
}

function canUse3D() {
  if (window.location.hash === '#static') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export default function Story({ f }) {
  const progress = useRef(0);
  const sections = useRef([]);
  const [mode, setMode] = useState('pending'); // pending | 3d | static

  useEffect(() => { setMode(canUse3D() ? '3d' : 'static'); }, []);

  // progress is exactly i when card i is centred on screen, and moves smoothly between cards.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      // On phones the card arrives lower on screen, leaving the top third for the scene.
      const mid = window.scrollY + window.innerHeight * (window.innerWidth < 700 ? 0.64 : 0.5);
      const centres = sections.current.filter(Boolean).map(el => {
        const card = el.querySelector('.card') ?? el;
        const r = card.getBoundingClientRect();
        return r.top + window.scrollY + r.height / 2;
      });
      let p = 0;
      for (let i = 0; i < centres.length; i++) {
        if (mid >= centres[i]) p = i < centres.length - 1 ? i + Math.min(1, (mid - centres[i]) / (centres[i + 1] - centres[i])) : i;
      }
      progress.current = p;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, []);

  const S = i => el => { sections.current[i] = el; };
  const staticMode = mode === 'static';
  const { ceo, execs, staffing, investment, bls, nurseYear } = f;

  return (
    <div className={`wib ${staticMode ? 'wib-static' : ''}`}>
      {mode === '3d' && <Scene progress={progress} f={f} />}

      <section ref={S(0)} className="beat beat-intro">
        <div className="card">
          <p className="kicker">What would it buy?</p>
          <h1>One hospital system’s tax return, measured in nurses.</h1>
          <p>
            Every number on this page comes from Sutter Health’s {f.taxYear} Form 990, the tax return it filed with the IRS,
            and from federal data on what nurses in the Sacramento area are paid.
          </p>
          <p className="hint" aria-hidden="true">Scroll ↓</p>
        </div>
      </section>

      <section ref={S(1)} className="beat">
        <div className="card">
          <p className="big">{mil(ceo.total)}</p>
          <p>
            Sutter Health paid its {ceo.title.replace(', Sutter Health', '')}, {ceo.name}, <strong>{usd(ceo.total)}</strong> in {f.taxYear}.
          </p>
          <p>
            <strong>{mil(ceo.bonus)}</strong> of it, {Math.round(ceo.bonusShare * 100)}%, was bonus and incentive pay. Base
            salary was {mil(ceo.base)}.
          </p>
          <Src s={ceo.source} />
        </div>
      </section>

      <section ref={S(2)} className="beat">
        <div className="card">
          <p className="big">= {num(ceo.nurses)} nurses</p>
          <p>
            That is the cost of employing <strong>{num(ceo.nurses)} registered nurses</strong> in the Sacramento area for a
            full year, wages and benefits included.
          </p>
          {staticMode && <Dots n={ceo.nurses} label={`${ceo.nurses} dots, one per nurse`} />}
          <p className="fine">
            One nurse-year here is {usd(nurseYear)}: the average registered nurse wage in Sacramento-Roseville-Folsom,{' '}
            <a href={bls.wage.url} target="_blank" rel="noopener noreferrer">{usd(bls.wage.meanAnnual)}</a> ({bls.wage.reference}), divided
            by <a href={bls.benefits.url} target="_blank" rel="noopener noreferrer">{(bls.benefits.wagesShareOfComp * 100).toFixed(1)}%</a>,
            the share of a hospital nurse’s total compensation that is wages ({bls.benefits.reference}). Source: U.S. Bureau of Labor Statistics.
          </p>
        </div>
      </section>

      <section ref={S(3)} className="beat">
        <div className="card">
          <p className="big">{execs.count} executives, {mil(execs.total)}</p>
          <p>
            The return lists {execs.count} Sutter Health executives, current and former, with their pay broken out. Together they
            were paid <strong>{usd(execs.total)}</strong> in {f.taxYear}: the cost of <strong>{num(execs.nurses)} nurses</strong> for a year.
          </p>
          <p>{execs.severanceCount} of them who left received <strong>{mil(execs.severanceTotal)}</strong> in severance.</p>
          {staticMode && <Dots n={execs.nurses} label={`${execs.nurses} dots, one per nurse`} />}
          <Src s={execs.source} />
        </div>
      </section>

      <section ref={S(4)} className="beat beat-fly">
        <div className="card">
          <p className="big">{mil(staffing.total)}</p>
          <p>
            Sutter Health paid two firms whose work the return describes as “staffing services,” {staffing.names.join(' and ')},{' '}
            <strong>{usd(staffing.total)}</strong> in {f.taxYear}.
          </p>
          <p>That is equal to the cost of <strong>{num(staffing.nurses)} nurses</strong> on staff for a year.</p>
          {staticMode && <Dots n={staffing.nurses} label={`${staffing.nurses} dots, one per nurse`} />}
          <Src s={staffing.source} />
        </div>
      </section>

      <section ref={S(5)} className="beat">
        <div className="card">
          <p className="big">{mil(investment.total)}</p>
          <p>
            On top of what it earns from care, Sutter Health’s parent organization reported <strong>{usd(investment.total)}</strong> in
            investment income in {f.taxYear}.
          </p>
          <p>That alone would cover <strong>{num(investment.nurses)} nurses</strong> for a year.</p>
          {mode === '3d' && <p className="fine">Each bundle of cash is $100,000. The gold stack beside the pile is the CEO’s {mil(ceo.total)}, for scale.</p>}
          {staticMode && <Dots n={investment.nurses} label={`${investment.nurses} dots, one per nurse`} />}
          <Src s={investment.source} />
        </div>
      </section>

      <section ref={S(6)} className="beat beat-outro">
        <div className="card">
          <h2>These are Sutter Health’s own numbers.</h2>
          <p>
            Each one is on the return Sutter Health filed with the IRS. “Equal to the cost of” compares scale; it isn’t a claim
            that every dollar could move to staffing tomorrow. It does show what the choices are.
          </p>
          <ul className="links">
            <li><Link href="/the-numbers/">See every figure and source on The Numbers →</Link></li>
            <li><a href={f.pdfPath} target="_blank" rel="noopener noreferrer">Read the {f.taxYear} Form 990 (PDF) →</a></li>
            <li><a href={CNA_URL} target="_blank" rel="noopener noreferrer">Support the California Nurses Association →</a></li>
          </ul>
        </div>
      </section>
    </div>
  );
}
