// Figures for the "What would it buy?" scroll story, all derived from sourced data:
//   Sutter Health's 2024 Form 990 (lib/sources/sutter-990-2024.json, transcribed and checked),
//   ProPublica's summary of the same return (investment income), and BLS wage and benefit data for nurses.
import f990 from './sources/sutter-990-2024.json';
import bls from './sources/bls-rn.json';
import { getSutterFilings } from './sources/propublica';

const pdf = page => `${f990.pdfPath}#page=${page}`;

export async function getStoryFigures() {
  const filings = await getSutterFilings();
  const parent = filings.orgs.find(o => o.ein === 942788907);
  const filing = parent.filings.find(f => f.year === f990.taxYear) ?? parent.filings[0];

  // One registered nurse for a year: BLS mean wage, grossed up so benefits are included.
  const nurseYear = Math.round(bls.wage.meanAnnual / bls.benefits.wagesShareOfComp);
  const nurses = dollars => Math.floor(dollars / nurseYear);

  const execs = f990.people.filter(p => p.scheduleJ);
  const ceo = execs.find(p => /CEO/.test(p.title) && !p.roles.includes('former'));
  const ceoTotal = ceo.scheduleJ.total + ceo.scheduleJ.relatedTotal;
  const execTotal = execs.reduce((s, p) => s + p.scheduleJ.total + p.scheduleJ.relatedTotal, 0);
  const severance = f990.people.filter(p => p.severance);
  const severanceTotal = severance.reduce((s, p) => s + p.severance.amount, 0);
  const staffing = f990.topContractors.filter(c => /staffing/i.test(c.service));
  const staffingTotal = staffing.reduce((s, c) => s + c.amount, 0);

  return {
    taxYear: f990.taxYear,
    nurseYear,
    ceo: {
      name: ceo.name,
      title: 'President & CEO, Sutter Health',
      total: ceoTotal,
      bonus: ceo.scheduleJ.bonusIncentive,
      base: ceo.scheduleJ.base,
      bonusShare: ceo.scheduleJ.bonusIncentive / ceoTotal,
      nurses: nurses(ceoTotal),
      source: { label: `Schedule J, page ${ceo.scheduleJ.page}`, href: pdf(ceo.scheduleJ.page) },
    },
    execs: {
      count: execs.length,
      total: execTotal,
      nurses: nurses(execTotal),
      pays: execs.map(p => p.scheduleJ.total + p.scheduleJ.relatedTotal).sort((a, b) => b - a),
      severanceCount: severance.length,
      severanceTotal,
      source: { label: 'Schedule J, pages 64–65; severance, page 59', href: pdf(64) },
    },
    staffing: {
      names: staffing.map(c => c.name),
      total: staffingTotal,
      nurses: nurses(staffingTotal),
      source: { label: `Part VII, Section B, page ${f990.contractorsPage}`, href: pdf(f990.contractorsPage) },
    },
    investment: {
      total: filing.investmentIncome,
      nurses: nurses(filing.investmentIncome),
      rnWorkforce: bls.wage.employment,
      source: { label: 'Part VIII, line 3, page 9', href: pdf(9) },
    },
    bls,
    pdfPath: f990.pdfPath,
  };
}
