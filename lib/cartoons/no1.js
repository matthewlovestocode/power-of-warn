// Cartoon No. 1 — "A Nurse Like You". Returns the inner markup of an SVG (see viewBox in index.js).
// Fonts come from CSS classes (f-slab, f-hand, f-serif) defined in app/globals.css.
export const INK = '#1a1a1a', RED = '#c5222b', PAPER = '#fbf8ef';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const lines = (x, y, arr, size, lh, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" ${attrs}>${arr.map((t, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(t)}</tspan>`).join('')}</text>`;
const S = `stroke="${INK}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"`;
const limb = (d, fill, w) => `<path d="${d}" stroke="${INK}" stroke-width="${w + 5}" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;

const BROWS = { up: [-27, -25, -9, -29, 9, -29, 27, -25], skeptic: [-26, -17, -8, -15, 8, -30, 26, -25],
                angry: [-26, -24, -8, -15, 8, -15, 26, -24], worried: [-26, -16, -8, -24, 8, -24, 26, -16] };
export const MOUTHS = {
  grin: `<path d="M-30 12 Q0 54 30 12 Q0 22 -30 12 Z" fill="#fff" ${S}/><path d="M-22 21 Q0 30 22 21 M-10 17 V36 M0 18 V40 M10 17 V36" stroke="${INK}" stroke-width="1.300" fill="none"/><path d="M-36 8 q4 4 6 4 M36 8 q-4 4 -6 4" ${S} fill="none"/>`,
  flat: `<path d="M-13 28 q13 2 26 -1" ${S} fill="none"/>`,
  frown: `<path d="M-14 32 Q0 21 14 31" ${S} fill="none"/>`,
  smirk: `<path d="M-12 28 Q4 32 17 20" ${S} fill="none"/>`,
  nervous: `<path d="M-15 28 q3.750 -6 7.500 0 t7.500 0 t7.500 0 t7.500 0" ${S} fill="none"/>`,
};

export function person(o) {
  const b = BROWS[o.brows || 'up'], ey = o.eyesDown ? 3 : -6, skin = o.skin || PAPER;
  const cap = `<path d="M-45 -6 Q-50 -58 0 -56 Q50 -58 45 -6 Q30 -36 0 -33 Q-30 -36 -45 -6 Z" fill="${o.hairFill}" ${S}/>`;
  let back = '', front = '';
  if (o.hair === 'long') { back = `<path d="M-54 66 Q-68 -64 0 -60 Q68 -64 54 66 Z" fill="${o.hairFill}" ${S}/>`; front = cap; }
  if (o.hair === 'curly') {
    back = [...Array(11)].map((_, i) => { const a = Math.PI * (1 + i / 10); return `<circle cx="${(Math.cos(a) * 50).toFixed(1)}" cy="${(Math.sin(a) * 50 - 6).toFixed(1)}" r="18" fill="${o.hairFill}" ${S}/>`; }).join('');
    front = cap;
  }
  if (o.hair === 'short') front = cap;
  if (o.hair === 'bun') front = `<circle cx="0" cy="-64" r="17" fill="${o.hairFill}" ${S}/>` + cap;
  if (o.hair === 'bald') front = `<path d="M-44 -22 q-12 6 -6 30 M-48 -16 q-8 8 -2 22 M44 -22 q12 6 6 30 M48 -16 q8 8 2 22" ${S} fill="none"/>
     <path d="M-20 -40 q20 -7 40 0 M-14 -48 q14 -5 28 0" stroke="${INK}" stroke-width="1.400" fill="none" stroke-linecap="round"/>
     <path d="M-43 -30 q-14 10 -9 40 q8 -2 9 -12 q-5 -12 0 -28 Z M43 -30 q14 10 9 40 q-8 -2 -9 -12 q5 -12 0 -28 Z" fill="#fff" ${S}/>
     <path d="M-49 -16 q-3 10 0 20 M49 -16 q3 10 0 20" stroke="${INK}" stroke-width="1.200" fill="none"/>`;
  const mouth = o.mouthHtml || MOUTHS[o.mouth || 'flat'];
  return `
    <path d="M-15 40 v36 h30 v-36" fill="${skin}" ${S}/>
    <path d="M-92 170 Q-94 82 -4 70 Q92 78 93 170 Z" fill="${PAPER}" ${S}/>
    <path d="M-92 170 Q-94 82 -4 70 Q92 78 93 170 Z" fill="url(#${o.top})" stroke="none"/>
    ${o.suit ? `<path d="M-22 72 L0 116 L22 72 Z" fill="#fff" ${S}/><path d="M-6 80 h12 l5 44 l-11 14 l-11 -14 Z" fill="${INK}" ${S}/><path d="M-22 72 L-40 104 L-8 140 M22 72 L40 104 L8 140" fill="none" ${S}/>`
             : o.shirt ? `<path d="M-18 72 L0 108 L18 72" fill="${skin}" ${S}/><path d="M-24 68 L-4 104 L-34 108 Z M24 68 L4 104 L34 108 Z" fill="#fff" ${S}/><path d="M0 110 V170 M-58 132 h20" stroke="${INK}" stroke-width="1.600" fill="none"/><circle cx="0" cy="128" r="2" fill="${INK}"/><circle cx="0" cy="152" r="2" fill="${INK}"/>`
             : `<path d="M-20 72 L0 100 L20 72" fill="${skin}" ${S}/><path d="M-50 120 h22 v20 h-22 Z" fill="none" stroke="${INK}" stroke-width="1.500"/>`}
    <g class="bob ${o.headClass || ''}" style="${o.headStyle || ''}">
      ${back}
      <path d="M-44 -6 q-12 2 -9 14 q4 8 10 4 M44 -6 q12 2 9 14 q-4 8 -10 4" fill="${skin}" ${S}/>
      <path d="M-44 -8 Q-46 -52 0 -52 Q46 -52 44 -8 Q${o.jaw ? '48 52 0 66 Q-48 52' : '42 46 0 50 Q-42 46'} -44 -8 Z" fill="${skin}" ${S}/>
      ${front}
      <g class="${o.eyesClass || 'blink'}" style="${o.eyesStyle || ''}">
        <path d="M-21 ${ey - 5} q5 -4 10 0 M11 ${ey - 5} q5 -4 10 0" stroke="${INK}" stroke-width="1.400" fill="none"/>
        <circle cx="-16" cy="${ey}" r="3.200" fill="${INK}"/><circle cx="16" cy="${ey}" r="3.200" fill="${INK}"/>
      </g>
      ${o.glasses ? `<path d="M-30 -17 h24 q3 0 3 3 v13 q0 4 -4 4 h-21 q-4 0 -4 -4 v-13 q0 -3 2 -3 Z M6 -17 h24 q2 0 2 3 v13 q0 4 -4 4 h-21 q-4 0 -4 -4 v-13 q0 -3 3 -3 Z" fill="#fff" fill-opacity=".35" stroke="${INK}" stroke-width="3.400" stroke-linejoin="round"/><path d="M-3 -10 q3 -3 6 0 M-32 -12 L-45 -8 M32 -12 L45 -8" stroke="${INK}" stroke-width="2.600" fill="none" stroke-linecap="round"/>` : ''}
      <path class="${o.browsClass || ''}" d="M${b[0]} ${b[1]} Q${(b[0] + b[2]) / 2} ${Math.min(b[1], b[3]) - 3} ${b[2]} ${b[3]} M${b[4]} ${b[5]} Q${(b[4] + b[6]) / 2} ${Math.min(b[5], b[7]) - 3} ${b[6]} ${b[7]}" stroke="${INK}" stroke-width="${o.exec ? 2 : 3.600}" stroke-linecap="round" fill="none"/>
      <path d="${o.exec ? 'M2 -2 q16 18 3 27 q-7 2 -10 -2' : 'M1 0 q8 10 -3 15'}" ${S} fill="none"/>
      ${mouth}${o.extra || ''}
    </g>`;
}

const tile = (x, y, w, h, bg, inner, label, active) => {
  const lw = label.length * 8.2 + 18;
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${PAPER}"/>
    <rect x="-10" y="${h * .08}" width="${w + 20}" height="${h}" fill="url(#${bg})" opacity=".8"/>${inner}
    <rect x="8" y="${h - 34}" width="${lw}" height="26" fill="${PAPER}" stroke="${INK}" stroke-width="1.600"/>
    <text x="17" y="${h - 15}" class="f-hand" font-size="17" fill="${INK}">${esc(label)}</text></svg>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="${active ? 6 : 2.600}"/>`;
};

export default function no1() {
  // The CEO (host), pointing at the scripted nurse
  const ceo = `
    <g transform="rotate(-3 100 70)"><rect x="22" y="24" width="170" height="92" fill="${PAPER}" ${S}/><rect x="30" y="32" width="154" height="76" fill="none" stroke="${INK}" stroke-width="1.200"/>
      ${lines(107, 64, ['THE POWER', 'OF ONE'], 19, 26, `text-anchor="middle" class="f-slab" fill="${INK}"`)}</g>
    <g transform="rotate(2 280 80)"><rect x="212" y="30" width="138" height="98" fill="${PAPER}" ${S}/><rect x="220" y="38" width="122" height="82" fill="#fff" stroke="${INK}" stroke-width="1.200"/>
      <path d="M220 104 q30 -16 60 -4 q30 10 62 -8 V120 H220 Z" fill="url(#hatchB)" stroke="${INK}" stroke-width="1.400"/>
      <path d="M276 100 q2 -16 -2 -24 M278 100 q4 -14 8 -22" stroke="${INK}" stroke-width="2" fill="none"/>
      <path d="M252 76 q-8 -16 10 -22 q8 -14 24 -6 q18 -4 20 12 q10 10 -4 18 q-28 8 -50 -2 Z" fill="url(#wash1)" stroke="${INK}" stroke-width="1.600"/></g>
    <g transform="translate(160 232) scale(1.2)">
      ${person({ hair: 'bald', top: 'wash3', shirt: true, exec: true, glasses: true, brows: 'up', jaw: true, headClass: 'nod', browsClass: 'browbounce', mouthHtml: `<g class="talk">${MOUTHS.grin}</g>` })}
      <g class="jab">${limb('M74 128 L138 66', '#ece7db', 24)}
      <path d="M134 54 q14 -10 22 2 q4 12 -8 18 q-14 2 -14 -20 Z" fill="${PAPER}" ${S}/>${limb('M152 56 L184 44', PAPER, 7)}</g>
    </g>`;

  // The nurse handed a script
  const scripted = `<g transform="translate(172 252) scale(1.1)">
      ${person({ skin: '#e6dfd0', hair: 'bun', hairFill: INK, top: 'wash2', brows: 'worried', eyesDown: true, eyesClass: 'scan', headStyle: 'animation-duration:1.9s',
        mouthHtml: `<g class="m-nervous">${MOUTHS.nervous}</g><g class="m-forced"><path d="M-23 20 Q0 42 23 20 Q0 27 -23 20 Z" fill="#fff" ${S}/><path d="M-11 24 V33 M0 25 V35 M11 24 V33" stroke="${INK}" stroke-width="1.300"/></g>`,
        extra: `<path class="drip" d="M56 -36 q9 14 0 20 q-9 -6 0 -20 Z" fill="#fff" stroke="${INK}" stroke-width="1.800"/><path class="drip" style="animation-delay:-.7s" d="M66 -8 q6 9 0 13 q-6 -4 0 -13 Z" fill="#fff" stroke="${INK}" stroke-width="1.800"/>` })}
      <g class="tremble"><g transform="translate(44 -4) rotate(-4)">
        <rect x="-56" y="66" width="104" height="84" fill="#fff" ${S}/>
        <text x="-4" y="89" text-anchor="middle" class="f-hand" font-size="19" fill="${RED}">SCRIPT</text>
        <path d="M-44 100 q40 -3 80 0 M-44 112 q36 3 74 0 M-44 124 q40 -3 80 0 M-44 136 q28 3 56 0" stroke="${INK}" stroke-width="1.400" fill="none"/>
        <path d="M-70 106 q10 -8 20 2 q2 12 -10 14 q-12 -2 -10 -16 Z M38 106 q12 -8 22 2 q2 12 -10 14 q-12 -2 -12 -16 Z" fill="#e6dfd0" ${S}/>
      </g></g>
    </g>
    <g class="cue"><g class="wiggle">${limb('M384 236 L320 216', '#3a3a3a', 24)}
    <g transform="rotate(8 290 190)"><rect x="250" y="160" width="86" height="52" fill="#fff" ${S}/>
      <text x="293" y="195" text-anchor="middle" class="f-hand" font-size="25" fill="${INK}">SMILE!</text></g>
    <path d="M308 206 q14 -8 24 4 q0 14 -12 16 q-14 -2 -12 -20 Z" fill="${PAPER}" ${S}/></g></g>
    <path d="M150 120 L174 152 L198 118" fill="#fff" ${S}/>
    <path d="M30 14 Q180 4 336 14 Q356 16 354 60 Q356 116 334 120 Q180 128 28 120 Q10 116 12 64 Q10 18 30 14 Z" fill="#fff" ${S}/>
    <path d="M153 119 L174 148 L195 118 Z" fill="#fff"/>
    ${['“Speaking as a nurse like you —', 'pause, look sincere — I think', 'ONE of us is plenty!”'].map((t, i) =>
      `<text x="183" y="${46 + i * 29}" font-size="22" text-anchor="middle" class="f-hand l${i + 1}" fill="${INK}">${esc(t)}</text>`).join('')}`;

  // The audience
  const audience = [
    ['ICU', 'hatchB', { skin: '#cfc7b8', hair: 'curly', hairFill: INK, top: 'wash1', brows: 'skeptic', mouth: 'flat' }],
    ['Med-Surg', 'hatchA', { hair: 'long', hairFill: 'url(#hair)', top: 'wash2', brows: 'angry', mouth: 'frown' }],
    ['ED', 'hatchB', { skin: '#e6dfd0', hair: 'short', hairFill: INK, top: 'wash1', brows: 'skeptic', mouth: 'smirk' }],
    ['L&D', 'hatchA', { skin: '#cfc7b8', hair: 'bun', hairFill: INK, top: 'wash2', brows: 'angry', mouth: 'flat',
      extra: `${limb('M60 150 Q70 60 30 14', '#cfc7b8', 20)}<path d="M-28 -18 q30 -14 58 0 q6 16 -4 22 q-30 10 -54 -2 q-8 -8 0 -20 Z M-18 -16 v18 M-4 -19 v20 M10 -19 v20" fill="#cfc7b8" ${S}/>` }],
  ].map(([label, bg, o], i) => tile(60 + i * 188, 595, 176, 180, bg, `<g transform="translate(88 82) scale(.72)">${person({ ...o,
      headStyle: `animation-duration:${2.4 + i * .5}s;animation-delay:-${i * .9}s`, eyesStyle: `animation-delay:-${i * 1.3}s` })}</g>`, label)).join('');

  // Chat
  const chat = [['ICU', ['is she… reading', 'that?']], ['ED', ['she just said', '“pause” out loud']],
                ['Med-Surg', ['whose hand is', 'holding the', 'cue card??']], ['L&D', ['one nurse is', 'NOT plenty']]];
  let cy = 268, chatSvg = '';
  chat.forEach(([who, msg], i) => {
    chatSvg += `<g class="chat-${i + 1}"><text x="830" y="${cy}" class="f-hand" font-size="16" fill="${RED}">${esc(who)}:</text>
      ${lines(830, cy + 24, msg, 21, 23, `class="f-hand" fill="${INK}"`)}
      <path d="M830 ${cy + 14 + msg.length * 23} q90 5 180 -1" stroke="${INK}" stroke-width="1" fill="none" opacity=".5"/></g>`;
    cy += 50 + msg.length * 23;
  });
  chatSvg = `<g class="chat-all">${chatSvg}</g><g class="chat-off">` + lines(920, cy + 14, ['~ the host has', 'disabled chat ~'], 19, 22, `text-anchor="middle" class="f-hand" font-style="italic" fill="${INK}"`) + '</g>';

  return `
    <defs>
      <filter id="wob" x="-3%" y="-3%" width="106%" height="106%">
        <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="11" result="a"/>
        <feDisplacementMap in="SourceGraphic" in2="a" scale="6" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="3" result="b"/>
        <feDisplacementMap in="d" in2="b" scale="1.800"/>
      </filter>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .2  0 0 0 0 .12  0 0 0 .55 -.22"/></filter>
      <pattern id="hatchA" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0 V9" stroke="${INK}" stroke-width="1" opacity=".55"/></pattern>
      <pattern id="hatchB" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)"><path d="M0 0 V11" stroke="${INK}" stroke-width="1" opacity=".5"/></pattern>
      <pattern id="cross" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 V6 M0 0 H6" stroke="${INK}" stroke-width="1.300"/></pattern>
      <pattern id="hair" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(80)"><rect width="5" height="5" fill="${PAPER}"/><path d="M0 0 V5" stroke="${INK}" stroke-width="1.300"/></pattern>
      <pattern id="wash1" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#8f8a80" opacity=".45"/></pattern>
      <pattern id="wash3" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#8f8a80" opacity=".08"/></pattern>
      <pattern id="wash2" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#8f8a80" opacity=".22"/></pattern>
    </defs>
    <rect width="1080" height="1080" fill="#f7f3e8"/>
    <g filter="url(#wob)">
      <rect x="40" y="148" width="1000" height="652" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M40 190 H1040" stroke="${INK}" stroke-width="2"/>
      <circle class="rec" cx="66" cy="170" r="7" fill="${RED}"/>
      <text x="82" y="177" class="f-hand" font-size="22" fill="${INK}">REC ·  “Open Forum” — all questions welcome*</text>
      <text x="1022" y="176" text-anchor="end" class="f-hand" font-size="17" fill="${INK}">*pre-approved questions only</text>
      ${tile(60, 204, 364, 376, 'hatchA', ceo, 'Warner T. (host)', true)}
      ${tile(436, 204, 364, 376, 'hatchB', scripted, 'Nurse (reading)')}
      ${audience}
      <rect x="814" y="204" width="212" height="571" fill="${PAPER}" stroke="${INK}" stroke-width="2.600"/>
      <text x="830" y="234" class="f-hand" font-size="24" fill="${INK}">Chat</text>
      <path d="M828 242 q40 4 62 0" stroke="${INK}" stroke-width="2" fill="none"/>
      ${chatSvg}

      <text x="540" y="878" text-anchor="middle" class="f-serif" font-style="italic" font-size="36" fill="${INK}">“See? She’s a nurse — just like you!”</text>

      <path d="M44 920 q500 -8 992 0" stroke="${INK}" stroke-width="2.500" fill="none"/>
      <text x="540" y="972" text-anchor="middle" class="f-slab" font-size="28" fill="${INK}">RECORD PROFITS. <tspan fill="${RED}">DOWNGRADED NURSE STAFFING.</tspan></text>
    </g>
    <rect width="1080" height="1080" filter="url(#grain)" opacity=".5" pointer-events="none"/>`;
}
