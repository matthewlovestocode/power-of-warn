'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import { CNA_URL } from '../lib/site';
import { person, MOUTHS } from '../lib/cartoons/no1';

// The boss, stamped huge behind the game: nodding, blinking and grinning as the margin comes in.
const BOSS = `<defs><pattern id="wash3" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#8f8a80" opacity=".08"/></pattern></defs>`
  + person({ hair: 'bald', top: 'wash3', shirt: true, exec: true, glasses: true, brows: 'up', jaw: true,
      headClass: 'nod', browsClass: 'browbounce', mouthHtml: `<g class="talk">${MOUTHS.grin}</g>` });
// His head swells a little with every vanity purchase.
const Boss = ({ ego = 0 }) => (
  <svg className="cartoon boss" style={{ '--ego': ego }} viewBox="-104 -78 208 250" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BOSS }} />
);

// All numbers are deliberately silly and fictional.
const START_NURSES = 12;
// The hospital opens one nurse short: an unfilled vacancy, so the scab market is usable from the first second.
// The vacancy itself earns nothing and harms no one; only the cuts the player makes do.
const VACANT = 1;
const made = s => Math.max(0, s.cuts - VACANT);
const SAVE_KEY = 'mf-save', AUTO_KEY = 'mf-auto';
const validSave = st => st && typeof st.margin === 'number' && Array.isArray(st.scabSlots) && Array.isArray(st.glory);
const FORUM_BOOST = [30, 20, 10, 5];
const MAX = { consult: 3, award: 5, scab: 6 };

// Vanity purchases: each one feeds the boss's ego (which the board rewards) and costs the nurses' goodwill.
const GLORY = [
  { id: 'banners', name: 'Power of One™ banners', desc: 'One in every lobby, hallway and break room.', cost: 50, morale: 3 },
  { id: 'lanyards', name: 'Power of One™ lanyards', desc: 'Handed out to all staff in place of raises.', cost: 90, morale: 5 },
  { id: 'portrait', name: 'Lobby portrait of yourself', desc: 'Oil on canvas. The eyes follow the nurses.', cost: 150, morale: 2 },
  { id: 'keynote', name: 'Keynote: “The Power of One”', desc: 'A standing ovation from a room of other executives.', cost: 240, morale: 2 },
  { id: 'memoir', name: 'Leadership memoir', desc: 'Chapter one: “I Did It All Myself.”', cost: 380, morale: 3 },
  { id: 'wing', name: 'Name a wing after yourself', desc: 'The staffing office stays in the basement.', cost: 600, morale: 4 },
  { id: 'statue', name: 'Bronze statue in the atrium', desc: 'Life-size, plus twenty percent.', cost: 900, morale: 5 },
];
const GLORY_LINES = {
  banners: 'The banners are up. The break room still has no chairs.',
  lanyards: 'Every nurse now wears your slogan. None of them got a raise.',
  portrait: 'Your portrait is hung. Visitors ask who the man is.',
  keynote: 'They loved the keynote. No nurses were in the room.',
  memoir: 'The memoir is out. The nurses are not in it.',
  wing: 'The wing bears your name. It is short three nurses.',
  statue: 'The statue is unveiled. It is the best-staffed thing in the building.',
};

// The scab market. Rival hospitals (all invented) bid for the same strike-breakers, so the price moves every second:
// up when someone else has a labour fight, down when they settle, and up again the more scabs you hold yourself.
const RIVALS = [
  { up: true, text: 'Mount Synergy locks out its nurses. Bidding war.' },
  { up: true, text: 'St. Margin’s offers quadruple pay plus a cruise.' },
  { up: true, text: 'Valley Shareholder Regional charters a jet for scabs.' },
  { up: true, text: 'The agency adds a “crisis convenience fee”.' },
  { up: false, text: 'Mount Synergy settles with its nurses. Scabs flood the market.' },
  { up: false, text: 'St. Margin’s signs safe staffing. Demand collapses.' },
  { up: false, text: 'Three hospitals settle in one week. Agency holds a clearance sale.' },
  { up: false, text: 'Valley Shareholder Regional runs out of money for scabs.' },
];
function market(s, n, a) {
  n.mktT = s.mktT + a.dt;
  if (n.mktT < 1) return;
  n.mktT = 0;
  n.newsT = s.newsT + 1;
  let heat = s.heat + (1 - s.heat) * 0.05;
  if (n.newsT >= 7) {
    n.newsT = 0;
    const ev = RIVALS[Math.floor(a.r3 * RIVALS.length) % RIVALS.length];
    heat = ev.up ? Math.min(2.4, heat + 0.5 + a.r1 * 0.4) : Math.max(0.5, heat - 0.5 - a.r1 * 0.4);
    n.news = ev.text; n.newsUp = ev.up;
    // A rival with deeper pockets can poach a scab straight off your floor.
    if (ev.up && s.scabs > 0 && a.r2 < 0.35) {
      n.scabSlots = s.scabSlots.slice(0, -1); n.scabs = s.scabs - 1;
      n.toast = 'A rival outbid you. One of your scabs left mid-shift.';
    }
  }
  const target = 60 * heat * (1 + 0.2 * s.scabs) * (s.strike ? 1.6 : 1);
  const price = Math.max(20, s.scabPrice + (target - s.scabPrice) * 0.3 + (a.r2 - 0.5) * 0.12 * s.scabPrice);
  n.heat = heat; n.scabPrice = price; n.scabHist = [...s.scabHist.slice(-23), price];
}

const fresh = () => ({
  margin: 0, earned: 0, taps: 0, cuts: VACANT, scabs: 0, scabSlots: [], glory: [], vanity: 0, forums: 0, consultants: 0, awards: 0,
  scabPrice: 60, scabHist: [60], heat: 1, mktT: 0, newsT: 0, news: 'Market open. Rival hospitals are circling.', newsUp: null,
  morale: 100, notice: null, strike: null, strikes: 0, rehired: 0, lights: 0, codes: 0, lost: 0, codeT: 0, alert: null, phase: 'play', reason: null, gemSeen: false, sheet: null,
  toast: 'You inherit a hospital one nurse short. Tap to harvest margin.',
});

const cost = {
  pr: s => 100 * 2 ** s.strike.pr,
  settle: s => Math.round(s.margin * 0.3),
  cut: s => Math.round(15 * 1.45 ** made(s)),
  forum: s => Math.round(40 * 1.8 ** s.forums),
  scab: s => Math.round(s.scabPrice),
  consult: s => 80 * 3 ** s.consultants,
  award: s => Math.round(200 * 2.5 ** s.awards),
};
const ego = s => s.glory.length;
const tapValue = s => 2 ** s.consultants + ego(s);
// Each scab is paid triple, so each one drains the margin the cuts were meant to produce.
// On strike the hospital diverts patients and cancels procedures, so the margin bleeds instead.
const perSec = s => (s.strike ? -(START_NURSES - s.cuts) : made(s) * 2 * 1.5 ** s.awards * (1 + 0.1 * ego(s))) - s.scabs * 1.5;

// Strikes. Low morale brings a 10-day notice (one second a day); ignore it, or hit zero, and the nurses walk.
// On the line, public support grows every day. At 100% the nurses win. The boss can settle, or spend to spin it.
const NOTICE_AT = 25, NOTICE_DAYS = 10;
const PR_DROP = [20, 12, 6, 3];
const supportRate = s => Math.max(0.8, 2.5 * (1 - 0.1 * s.scabs));
const rehireCount = s => Math.max(1, Math.ceil(s.cuts / 2));
const startStrike = n => ({ ...n, notice: null, alert: null, strikes: n.strikes + 1, sheet: 'strike',
  strike: { t: 0, pr: 0, support: Math.min(70, 25 + n.lost * 5 + ego(n) * 3 + n.strikes * 10) },
  toast: 'Picket lines are up. Patients are being diverted.' });
// Run after anything that moves morale.
function labor(n) {
  if (n.strike || n.phase !== 'play') return n;
  if (n.morale <= 0) return startStrike(n);
  if (n.morale <= NOTICE_AT && n.notice == null) return { ...n, notice: NOTICE_DAYS, toast: 'The nurses have served 10-day strike notice. Raise morale or they walk.' };
  if (n.morale > NOTICE_AT && n.notice != null) return { ...n, notice: null, toast: 'Strike averted. The notice is withdrawn. For now.' };
  return n;
}
const money = n => '$' + Math.floor(n).toLocaleString('en-US');

const CUT_LINES = [
  'One fewer nurse. The spreadsheet looks great.',
  'Efficiency! The call lights disagree.',
  'Another RN “optimised”. Margin is up.',
  'The remaining nurses are covering. For now.',
];

function reducer(s, a) {
  switch (a.type) {
    case 'tick': {
      if (s.phase !== 'play' || s.sheet) return s;
      const gain = perSec(s) * a.dt;
      const n = { ...s, margin: Math.max(0, s.margin + gain), earned: s.earned + Math.max(0, gain), lights: s.lights + (s.strike ? 0 : made(s) * 0.4 * a.dt) };
      market(s, n, a);
      if (s.strike) {
        const support = Math.min(100, s.strike.support + supportRate(s) * a.dt);
        n.strike = { ...s.strike, t: s.strike.t + a.dt, support };
        if (support >= 100) return { ...n, phase: 'end', reason: 'strike' };
        return n;
      }
      if (s.notice != null) {
        n.notice = s.notice - a.dt;
        if (n.notice <= 0) return startStrike(n);
      }
      // Code blues: the fewer nurses on the floor, the more often they come and the less likely anyone is free.
      // Each one has two beats: the call goes out, then a few seconds later we learn whether anyone got there.
      if (s.alert) {
        if (s.alert.t > a.dt) n.alert = { ...s.alert, t: s.alert.t - a.dt };
        else if (s.alert.stage === 'call') {
          n.alert = { ...s.alert, stage: s.alert.saved ? 'saved' : 'lost', t: 3.5 };
          if (!s.alert.saved) n.lost = s.lost + 1;
        } else n.alert = null;
      }
      if (made(s) > 0) {
        n.codeT = s.codeT + a.dt;
        if (!s.alert && n.codeT >= Math.max(5, 15 - made(s))) {
          n.codeT = 0;
          n.codes = s.codes + 1;
          n.alert = { id: n.codes, room: 200 + Math.floor(a.r2 * 300), saved: a.r1 < (START_NURSES - s.cuts + s.scabs * 0.5) / START_NURSES, stage: 'call', t: 3 };
        }
      }
      return n;
    }
    case 'tap':
      if (s.phase !== 'play' || s.sheet) return s;
      return { ...s, margin: s.margin + tapValue(s), earned: s.earned + tapValue(s), taps: s.taps + 1 };
    case 'buy': {
      if (s.phase !== 'play' || s.sheet || s.strike) return s;
      const price = cost[a.id](s);
      if (s.margin < price) return s;
      const n = { ...s, margin: s.margin - price };
      if (a.id === 'cut') {
        n.cuts += 1;
        n.morale = Math.max(0, s.morale - 12);
        n.toast = CUT_LINES[s.cuts % CUT_LINES.length];
        if (START_NURSES - n.cuts === 1) return { ...n, phase: 'one' };
        if (n.cuts === 3 && !s.gemSeen) { n.sheet = 'gems'; n.gemSeen = true; }
      }
      if (a.id === 'forum') {
        n.morale = Math.min(100, s.morale + (FORUM_BOOST[s.forums] ?? 2));
        n.forums += 1;
        n.toast = s.forums === 0 ? 'Morale restored! “See? She’s a nurse like you!”' : 'Less effective this time. The nurses noticed the script.';
      }
      if (a.id === 'consult') {
        if (s.consultants >= MAX.consult) return s;
        n.consultants += 1;
        n.toast = 'The consultants have reported back. They recommend fewer nurses.';
      }
      if (a.id === 'award') {
        if (s.awards >= MAX.award) return s;
        n.awards += 1;
        n.toast = 'Another trophy for the shelf. The nurses were not consulted.';
      }
      return labor(n);
    }
    case 'glory': {
      if (s.phase !== 'play' || s.sheet || s.glory.includes(a.id)) return s;
      const g = GLORY.find(x => x.id === a.id);
      if (!g || s.margin < g.cost) return s;
      const n = { ...s, margin: s.margin - g.cost, vanity: s.vanity + g.cost, glory: [...s.glory, g.id], morale: Math.max(0, s.morale - g.morale), toast: GLORY_LINES[g.id] };
      // Buying yourself a statue while the nurses are on the picket line goes over badly.
      if (s.strike) return { ...n, strike: { ...s.strike, support: Math.min(99, s.strike.support + 8) }, toast: GLORY_LINES[g.id] + ' The picket line saw it too.' };
      return labor(n);
    }
    case 'hire': {
      // Fly a scab into one specific empty slot.
      if (s.phase !== 'play' || s.sheet) return s;
      if (a.slot < START_NURSES - s.cuts || s.scabSlots.includes(a.slot)) return s;
      const price = cost.scab(s);
      if (s.scabs >= MAX.scab) return { ...s, toast: 'The agency has no more scabs to send.' };
      if (s.margin < price) return { ...s, toast: `Flying in a scab costs ${money(price)}. Keep harvesting.` };
      const n = { ...s, margin: s.margin - price, scabs: s.scabs + 1, scabSlots: [...s.scabSlots, a.slot], morale: Math.max(0, s.morale - 10),
        toast: s.scabs === 0 ? 'A scab crosses the line. Triple the pay, and no idea where the crash cart is.' : 'Another scab flown in. Cheaper than staffing safely? Not even close.' };
      if (s.strike) return { ...n, toast: 'A strike-breaker crosses the picket line at triple pay.' };
      return labor(n);
    }
    case 'fire': {
      if (s.phase !== 'play' || s.sheet || !s.scabSlots.includes(a.slot)) return s;
      return labor({ ...s, scabs: s.scabs - 1, scabSlots: s.scabSlots.filter(i => i !== a.slot), morale: Math.min(100, s.morale + 5),
        toast: 'Scab sent home. The agency keeps its fee.' });
    }
    case 'close': return { ...s, sheet: null };
    case 'note': return { ...s, toast: a.toast };
    // A saved game is merged over a fresh one, so saves from older versions of the game still load.
    case 'load': return { ...fresh(), ...a.state, toast: a.toast || 'Saved game loaded. Back to the harvest.' };
    case 'pr': {
      if (s.phase !== 'play' || s.sheet || !s.strike) return s;
      const price = cost.pr(s);
      if (s.margin < price) return s;
      const drop = PR_DROP[s.strike.pr] ?? 2;
      return { ...s, margin: s.margin - price, strike: { ...s.strike, pr: s.strike.pr + 1, support: Math.max(0, s.strike.support - drop) },
        toast: s.strike.pr === 0 ? 'Full-page ad: “We value our nurses.” Support dips a little.' : 'Another ad. People have started reading the picket signs instead.' };
    }
    case 'settle': {
      if (s.phase !== 'play' || s.sheet || !s.strike) return s;
      const back = rehireCount(s), cuts = s.cuts - back, scabSlots = s.scabSlots.filter(i => i >= START_NURSES - cuts);
      return { ...s, margin: s.margin - cost.settle(s), cuts, scabSlots, scabs: scabSlots.length, rehired: s.rehired + back,
        strike: null, morale: 70, codeT: 0,
        toast: `Settled. ${back} ${back === 1 ? 'nurse is' : 'nurses are'} back at the bedside. Safer patients, thinner margin.` };
    }
    case 'gems': return { ...s, sheet: null, toast: a.buy ? 'Your bonus shares bought 500 imaginary Gems. Neither is real. Neither was the open forum.' : 'Wise. Back to the harvest.' };
    case 'collect': return { ...s, phase: 'end', reason: 'one' };
    case 'reset': return fresh();
    default: return s;
  }
}

const NurseIcon = ({ gone, strong, scab, picket }) => (
  <svg viewBox="0 0 24 28" className={`nurse ${scab ? 'scab' : gone ? 'gone' : ''} ${strong ? 'strong' : ''}`} aria-hidden="true">
    <circle cx="12" cy="8" r="5.5" />
    <path d="M2.500 27 Q2.500 15.500 12 15.500 Q21.500 15.500 21.500 27 Z" />
    {scab ? <text x="12" y="25.500" textAnchor="middle" fontSize="7.500" fontWeight="700">$$$</text>
      : gone && <text x="12" y="25" textAnchor="middle" fontSize="9" fontWeight="700">$</text>}
    {picket && <g className="sign"><path d="M20.500 17 V6" /><rect x="16.500" y="0.750" width="7" height="6" rx="0.800" /></g>}
  </svg>
);

// Sound effects are synthesized with Web Audio: no audio files, nothing to license.
function makeSound() {
  let ctx = null;
  const tone = (freq, at, dur, { type = 'square', gain = 0.06, to = null } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  };
  const sounds = {
    tap: () => tone(880, 0, 0.07, { gain: 0.03, to: 1320 }),
    buy: () => { tone(523, 0, 0.09); tone(784, 0.09, 0.14); },
    call: () => { for (let i = 0; i < 3; i++) { tone(659, i * 0.5, 0.22, { type: 'sine', gain: 0.12 }); tone(880, i * 0.5 + 0.24, 0.22, { type: 'sine', gain: 0.12 }); } },
    // Two whistle blasts, then a drum beat for the picket line.
    strike: () => { tone(2100, 0, 0.18, { type: 'sine', gain: 0.07, to: 2500 }); tone(2100, 0.25, 0.3, { type: 'sine', gain: 0.07, to: 2500 }); for (let i = 0; i < 4; i++) tone(110, 0.7 + i * 0.3, 0.16, { type: 'triangle', gain: 0.16, to: 60 }); },
    saved: () => { tone(523, 0, 0.12, { type: 'triangle', gain: 0.1 }); tone(659, 0.12, 0.12, { type: 'triangle', gain: 0.1 }); tone(784, 0.24, 0.3, { type: 'triangle', gain: 0.1 }); },
    // A falling tone, then a flatline.
    lost: () => { tone(440, 0, 0.9, { type: 'sawtooth', gain: 0.09, to: 55 }); tone(440, 1.0, 1.6, { type: 'sine', gain: 0.1 }); },
  };
  return name => {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      sounds[name]();
    } catch { /* no audio available: play silently */ }
  };
}

export default function MarginFarm() {
  const [s, dispatch] = useReducer(reducer, undefined, fresh);
  const [soundOn, setSoundOn] = useState(true);
  const sound = useRef(null);
  const play = name => { if (soundOn) (sound.current ??= makeSound())(name); };

  useEffect(() => { if (localStorage.getItem('mf-sound') === 'off') setSoundOn(false); }, []);
  const toggleSound = () => setSoundOn(on => { localStorage.setItem('mf-sound', on ? 'off' : 'on'); return !on; });

  // Play the code blue call, then its outcome, as each beat begins.
  const stage = s.phase === 'play' ? s.alert?.stage : null;
  useEffect(() => { if (stage) play(stage); }, [stage, s.alert?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s.strikes) play('strike'); }, [s.strikes]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pops, setPops] = useState([]);

  // Save, load and restart. One save slot, kept on this device only.
  const [hasSave, setHasSave] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => { setHasSave(!!localStorage.getItem(SAVE_KEY)); }, []);
  const saveGame = () => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, state: s }));
      setHasSave(true);
      dispatch({ type: 'note', toast: 'Game saved on this device.' });
    } catch { dispatch({ type: 'note', toast: 'Could not save: this browser is blocking storage.' }); }
  };
  const loadGame = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY))?.state;
      if (!validSave(saved)) throw new Error('bad save');
      dispatch({ type: 'load', state: saved });
    } catch { dispatch({ type: 'note', toast: 'No saved game could be loaded.' }); }
  };
  // Auto-save: every few seconds, and whenever the page is hidden or closed, into its own slot so it never
  // overwrites a manual save. A run in progress is picked up again on the next visit.
  const latest = useRef(s);
  latest.current = s;
  useEffect(() => {
    try {
      const auto = JSON.parse(localStorage.getItem(AUTO_KEY))?.state;
      if (validSave(auto) && auto.phase !== 'end' && auto.earned > 0) dispatch({ type: 'load', state: auto, toast: 'Picked up where you left off.' });
    } catch { /* no usable auto-save: start fresh */ }
    const write = () => {
      try {
        const st = latest.current;
        if (st.phase === 'end') localStorage.removeItem(AUTO_KEY);
        else localStorage.setItem(AUTO_KEY, JSON.stringify({ v: 1, state: st }));
      } catch { /* storage blocked: play without auto-save */ }
    };
    const t = setInterval(write, 4000);
    const onHide = () => { if (document.visibilityState === 'hidden') write(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', write);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', write); };
  }, []);
  const restart = () => {
    if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 3000); return; }
    setConfirmReset(false);
    try { localStorage.removeItem(AUTO_KEY); } catch { /* ignore */ }
    dispatch({ type: 'reset' });
  };
  const [tab, setTab] = useState('ops');
  const popId = useRef(0);

  useEffect(() => {
    const t = setInterval(() => dispatch({ type: 'tick', dt: 0.1, r1: Math.random(), r2: Math.random(), r3: Math.random() }), 100);
    return () => clearInterval(t);
  }, []);

  const tap = e => {
    dispatch({ type: 'tap' });
    play('tap');
    const r = e.currentTarget.getBoundingClientRect();
    const id = ++popId.current;
    const x = e.clientX ? e.clientX - r.left : r.width / 2;
    setPops(p => [...p.slice(-12), { id, x, v: tapValue(s) }]);
    setTimeout(() => setPops(p => p.filter(q => q.id !== id)), 700);
  };

  const nurses = START_NURSES - s.cuts;
  // Fake ticker: the share price and the boss's cut both climb in step with the margin harvested.
  const price = (10 + s.earned * 0.02) * (1 + 0.05 * ego(s)), pct = (price / 10 - 1) * 100, cut = s.earned * 0.08;
  // The scab market: live price, change since the last tick of the market, and a sparkline.
  const scabCost = cost.scab(s), hist = s.scabHist, prev = hist[hist.length - 2] ?? hist[0];
  const mktPct = (s.scabPrice / hist[0] - 1) * 100, mktUp = s.scabPrice >= prev;
  const lo = Math.min(...hist), hi = Math.max(...hist), span = Math.max(1, hi - lo);
  const spark = hist.map((v, i) => `${(hist.length === 1 ? 100 : i / (hist.length - 1) * 100).toFixed(1)},${(33 - (v - lo) / span * 30).toFixed(1)}`).join(' ');
  const openSlot = Array.from({ length: START_NURSES }, (_, i) => i).find(i => i >= nurses && !s.scabSlots.includes(i)) ?? -1;
  const upgrades = [
    { id: 'cut', name: 'Skill-mix optimisation', desc: 'Cut one RN. More margin every second.', tag: `${nurses} left` },
    { id: 'forum', name: 'Stage an “Open Forum”', desc: 'One scripted nurse on video. Morale goes up. Probably.', tag: `×${s.forums}` },
    { id: 'consult', name: 'Hire consultants', desc: 'Doubles every tap. Their advice never changes.', tag: `${s.consultants}/${MAX.consult}`, max: s.consultants >= MAX.consult },
    { id: 'award', name: 'Awards season', desc: 'Chase a “Most Influential” trophy. Margin grows 50% faster.', tag: `${s.awards}/${MAX.award}`, max: s.awards >= MAX.award },
  ];

  if (s.phase === 'end') {
    return (
      <section className="game end">
        <p className="f-hand end-kicker">
          {s.reason === 'one'
            ? 'You got down to one nurse. Then she called the other eleven.'
            : 'The nurses held the line. The whole town joined them, and the board settled without you.'}
        </p>
        <h1 className="f-slab end-title">THE POWER OF <span>MANY</span></h1>
        <div className="ward ward-end" aria-label="All twelve nurses, together">
          {Array.from({ length: START_NURSES }, (_, i) => <NurseIcon key={i} strong />)}
        </div>
        <ul className="tally f-hand">
          <li><b>{money(s.earned)}</b> margin harvested</li>
          <li><b>{made(s) + s.rehired}</b> nurses cut</li>
          <li><b>{Math.floor(s.lights).toLocaleString('en-US')}</b> call lights left unanswered</li>
          {s.codes > 0 && <li className="grave"><b>{s.lost}</b> of {s.codes} code blues with no one free to respond</li>}
          {s.scabs > 0 && <li><b>{s.scabs}</b> scab nurses flown in at triple pay</li>}
          <li><b>{s.forums}</b> scripted forums staged</li>
          {s.strikes > 0 && <li><b>{s.strikes}</b> {s.strikes === 1 ? 'strike' : 'strikes'} called{s.rehired > 0 && <>, <b>{s.rehired}</b> nurses won back</>}</li>}
          {s.vanity > 0 && <li><b>{money(s.vanity)}</b> spent glorifying yourself</li>}
          <li><b>{s.awards}</b> trophies collected</li>
        </ul>
        <div className="real">
          <h2>Have you ever lost a loved one in a hospital?</h2>
          <p>
            This game is satire. The choices in it are not. Hospitals are making them right now: fewer nurses, more patients for each one, bigger margins.
            When a nurse has too many patients, people die who did not have to.
          </p>
          <p><strong>That is why supporting nurses matters. Life is not a game.</strong></p>
        </div>
        <div className="end-actions">
          <a className="btn primary" href={CNA_URL} target="_blank" rel="noopener noreferrer">Stand with nurses</a>
          <button className="btn" onClick={() => dispatch({ type: 'reset' })}>Play again</button>
          {hasSave && <button className="btn" onClick={loadGame}>Load saved game</button>}
        </div>
      </section>
    );
  }

  return (
    <section className="game">
      <Boss ego={ego(s)} />
      <div className={`light ${stage === 'call' ? 'call' : stage === 'lost' ? 'lost' : ''}`} key={stage === 'lost' ? `lost-${s.alert.id}` : 'light'} aria-hidden="true" />
      <h1 className="game-title">
        <svg viewBox="0 0 64 32" aria-hidden="true"><path d="M2 20 h12 l4 -9 l5 16 l5 -22 l5 18 l4 -6 h6 l14 -13 m-7 0 h7 v7" /></svg>
        Margin Farm
        <button className="sound" onClick={toggleSound} aria-pressed={soundOn}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 h4 l5 -4 v14 l-5 -4 h-4 Z" />{soundOn ? <path d="M16 9 q3 3 0 6 M18.500 6.500 q5.500 5.500 0 11" /> : <path d="M16 9 l5 6 M21 9 l-5 6" />}</svg>
          <span><span className="sound-word">Sound </span>{soundOn ? 'on' : 'off'}</span>
        </button>
      </h1>
      <p className="game-pitch">You are the CEO. The hospital is your farm. Harvest the margin.</p>
      <p className="autosave">Your game saves automatically on this device.</p>
      <div className="savebar" role="group" aria-label="Game">
        <button onClick={saveGame}>Save</button>
        <button onClick={loadGame} disabled={!hasSave}>Load</button>
        <button onClick={restart} className={confirmReset ? 'sure' : ''}>{confirmReset ? 'Tap again to restart' : 'Restart'}</button>
      </div>

      <div className="hud">
        <div className="ticker" role="img" aria-label={`Fictional share price ${price.toFixed(2)} dollars, up ${pct.toFixed(0)} percent. Warner T’s cut: ${money(cut)}.`}>
          <div className="ticker-run" aria-hidden="true">
            {[0, 1].map(k => (
              <span key={k}>
                <b>WARN</b> <i>▲ ${price.toFixed(2)} (+{pct.toFixed(0)}%)</i>
                <u>•</u> <b>Warner T’s cut</b> 8% of every margin dollar = <i>{money(cut)}</i>
                <u>•</u> <b>Ego index</b> <i>▲ {ego(s)}</i>
                <u>•</u> <em>not a real stock</em> <u>•</u>{' '}
              </span>
            ))}
          </div>
        </div>
        <div className="hud-main">
          <span className="hud-label">Margin</span>
          <strong>{money(s.margin)}</strong>
          <span className="hud-rate">{perSec(s) < 0 ? '' : '+'}{perSec(s).toFixed(1)}/sec</span>
        </div>
        <div className="meters">
          <div><span>Nurses</span><b>{s.strike ? 'On strike' : `${nurses}/${START_NURSES}`}{s.scabs > 0 && <small> +{s.scabs} scab</small>}</b></div>
          {s.strike ? (
            <div>
              <span>Public support</span>
              <i className="bar"><i style={{ width: `${s.strike.support}%` }} className="support" /></i>
            </div>
          ) : (
            <div>
              <span>Morale</span>
              <i className="bar"><i style={{ width: `${s.morale}%` }} className={s.morale < 30 ? 'low' : ''} /></i>
            </div>
          )}
          <div><span>Patients lost</span><b className={s.lost ? 'alarm' : ''}>{s.lost}</b></div>
        </div>
      </div>

      {s.strike ? (
        <p className="labor on" role="status"><b>ON STRIKE · Day {Math.floor(s.strike.t / 2) + 1}</b> Public support {Math.floor(s.strike.support)}%. At 100% the nurses win.</p>
      ) : s.notice != null && (
        <p className="labor" role="status"><b>STRIKE NOTICE</b> The nurses walk out in {Math.ceil(s.notice)} {Math.ceil(s.notice) === 1 ? 'day' : 'days'} unless morale recovers.</p>
      )}

      <div className="ward" role="group" aria-label={`${nurses} of ${START_NURSES} staff nurses on the floor${s.scabs ? `, plus ${s.scabs} scab nurses` : ''}`}>
        {Array.from({ length: START_NURSES }, (_, i) => {
          if (i < nurses) return <span key={i} className={`slot ${s.strike ? 'picket' : ''}`} style={{ '--i': i }}><NurseIcon picket={!!s.strike} /></span>;
          const scab = s.scabSlots.includes(i);
          return (
            <button key={i} className={`slot ${scab ? 'is-scab' : 'is-empty'}`}
              aria-label={scab ? 'Send this scab nurse home' : `Empty slot: fly in a scab nurse for ${money(cost.scab(s))}`}
              onClick={() => { if (!scab && s.margin >= cost.scab(s) && s.scabs < MAX.scab) play('buy'); dispatch({ type: scab ? 'fire' : 'hire', slot: i }); }}>
              <NurseIcon gone scab={scab} />
            </button>
          );
        })}
      </div>
      <div className={`market ${mktUp ? 'up' : 'down'}`}>
        <div className="mkt-head"><b>SCABR™</b> strike-breaker exchange <em>satire</em></div>
        <div className="mkt-body">
          <div className="mkt-price" aria-label={`Price of one scab nurse: ${money(scabCost)}, ${mktUp ? 'rising' : 'falling'}`}>
            <strong>{money(scabCost)}</strong>
            <span>{mktUp ? '▲' : '▼'} {Math.abs(mktPct).toFixed(0)}% <small>per scab</small></span>
          </div>
          <svg className="mkt-chart" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={spark} />
          </svg>
        </div>
        <p className={`mkt-news ${s.newsUp == null ? '' : s.newsUp ? 'up' : 'down'}`} role="status">{s.news}</p>
        <div className="mkt-actions">
          <button className="mkt-buy" disabled={openSlot < 0 || s.scabs >= MAX.scab || s.margin < scabCost}
            onClick={() => { play('buy'); dispatch({ type: 'hire', slot: openSlot }); }}>
            {openSlot < 0 ? 'No empty slots' : s.scabs >= MAX.scab ? 'Agency sold out' : <>Fly one in · {money(scabCost)}</>}
          </button>
          <span className="mkt-own">On your floor <b>{s.scabs}/{MAX.scab}</b></span>
        </div>
        <p className="mkt-hint">Rival hospitals bid for the same scabs, so the price moves. Each one drains margin at triple pay. Tap a scab in the ward to send them home.</p>
      </div>

      <p className={`code ${s.alert ? s.alert.stage : 'quiet'}`} role="status">
        {s.alert
          ? <><b>CODE BLUE · Room {s.alert.room}</b> {s.alert.stage === 'call' ? 'Paging any available nurse…' : s.alert.saved ? 'A team got there in time.' : 'No one was free to respond. Patient lost.'}</>
          : s.strike ? <>Patients diverted. Elective procedures cancelled. The margin is bleeding.</>
          : made(s) ? <>Call lights waiting: {Math.floor(s.lights)}</> : s.cuts ? <>One vacancy unfilled. Every call light still answered, for now.</> : <>Fully staffed. Every call light answered.</>}
      </p>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'ops'} className={tab === 'ops' ? 'on' : ''} onClick={() => setTab('ops')}>Run the hospital</button>
        <button role="tab" aria-selected={tab === 'glory'} className={tab === 'glory' ? 'on' : ''} onClick={() => setTab('glory')}>Glorify yourself <em>{ego(s)}/{GLORY.length}</em></button>
      </div>

      {tab === 'ops' && s.strike ? (
        <div className="shop">
          <p className="shop-note">Every day on the line costs you margin and wins the nurses support. Each strike-breaker you fly in slows that support a little, at triple pay.</p>
          <button className="upgrade settle" onClick={() => { play('saved'); dispatch({ type: 'settle' }); }}>
            <span className="u-name">Settle with the nurses</span>
            <span className="u-desc">Bring back {rehireCount(s)} {rehireCount(s) === 1 ? 'nurse' : 'nurses'} and sign safe staffing. Costs 30% of your margin.</span>
            <span className="u-cost">{money(cost.settle(s))}</span>
          </button>
          <button className="upgrade" disabled={s.margin < cost.pr(s)} onClick={() => { play('buy'); dispatch({ type: 'pr' }); }}
            style={{ '--p': Math.min(1, s.margin / cost.pr(s)) }}>
            <span className="u-name">Run a PR campaign <em>×{s.strike.pr}</em></span>
            <span className="u-desc">Full-page ads about how much you value nurses. Works less each time.</span>
            <span className="u-cost">{money(cost.pr(s))}</span>
          </button>
        </div>
      ) : tab === 'ops' ? (
        <div className="shop">
          {upgrades.map(u => {
            const price = cost[u.id](s), can = !u.max && s.margin >= price;
            return (
              <button key={u.id} className="upgrade" disabled={!can} onClick={() => { play('buy'); dispatch({ type: 'buy', id: u.id }); }}
                style={{ '--p': u.max ? 0 : Math.min(1, s.margin / price) }}>
                <span className="u-name">{u.name} <em>{u.tag}</em></span>
                <span className="u-desc">{u.desc}</span>
                <span className="u-cost">{u.max ? 'MAXED' : money(price)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="shop">
          <p className="shop-note">Each one swells your ego: +10% margin per second, +$1 per tap and a higher share price. The nurses notice every purchase.</p>
          {GLORY.map(g => {
            const owned = s.glory.includes(g.id), can = !owned && s.margin >= g.cost;
            return (
              <button key={g.id} className={`upgrade ${owned ? 'owned' : ''}`} disabled={!can} onClick={() => { play('buy'); dispatch({ type: 'glory', id: g.id }); }}
                style={{ '--p': owned ? 0 : Math.min(1, s.margin / g.cost) }}>
                <span className="u-name">{g.name}</span>
                <span className="u-desc">{g.desc}</span>
                <span className="u-cost">{owned ? 'OWNED' : money(g.cost)}</span>
              </button>
            );
          })}
        </div>
      )}

      <p className="real-note">
        <strong>Life is not a game.</strong> This is what hospitals do now. If you have ever lost a loved one in a hospital, you know why supporting nurses matters.
      </p>

      <div className="tapbar">
        <p className="toast" aria-live="polite">{s.toast}</p>
        <button className="tap"
          onPointerDown={tap}
          onClick={e => { if (e.detail === 0) tap(e); }}>
          HARVEST MARGIN <small>+{money(tapValue(s))}</small>
          {pops.map(p => <span key={p.id} className="pop" style={{ left: p.x }}>+{money(p.v)}</span>)}
        </button>
      </div>

      {s.sheet === 'gems' && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label="Special offer">
          <div className="sheet">
            <p className="sheet-flag">LIMITED TIME!</p>
            <h2>Skip staffing ratios for 500 Gems</h2>
            <p>Why wait for margin the slow way? Premium executives pay to skip the hard parts.</p>
            <button className="btn primary" onClick={() => dispatch({ type: 'gems', buy: true })}>Pay with CEO bonus shares</button>
            <button className="btn" onClick={() => dispatch({ type: 'gems', buy: false })}>No thanks</button>
            <p className="sheet-note">Part of the joke: nothing is for sale and no payment is taken.</p>
          </div>
        </div>
      )}

      {s.sheet === 'strike' && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label="The nurses are on strike">
          <div className="sheet strike-sheet">
            <p className="sheet-flag">{s.strikes > 1 ? `STRIKE No. ${s.strikes}` : 'THEY GAVE YOU NOTICE'}</p>
            <h2>The nurses are on strike</h2>
            <p>Patients are being diverted and your margin is bleeding. Public support for the nurses grows every day. If it reaches 100%, they win.</p>
            <p>You can settle and bring nurses back, or pay to spin it.</p>
            <button className="btn primary" onClick={() => { setTab('ops'); dispatch({ type: 'close' }); }}>Face the picket line</button>
          </div>
        </div>
      )}

      {s.phase === 'one' && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label="Achievement unlocked">
          <div className="sheet">
            <p className="sheet-flag">ACHIEVEMENT UNLOCKED</p>
            <h2 className="f-slab one-title">THE POWER OF <span>ONE</span></h2>
            <p>One nurse. One whole hospital. Exactly as the slogan promised.</p>
            <button className="btn primary" onClick={() => dispatch({ type: 'collect' })}>Collect your bonus</button>
          </div>
        </div>
      )}
    </section>
  );
}
