// Draws the terminal-style intro sections of the profile (whoami, experience, projects, stack)
// as animated SVGs, in two themes: blue on dark (matching the Singularity telemetry) and black on light.
// Edit CONTENT below, then run:  node scripts/sections/generate.mjs
// The Update Profile workflow also runs it, so editing this file on GitHub is enough.

import { mkdir, writeFile } from 'node:fs/promises';

// ---- Content ------------------------------------------------------------------------------
const CONTENT = {
  whoami: {
    bio: [
      "Engineering student at ESILV, Paris · Diplôme d'Ingénieur, Data & AI major.",
      'ICT graduate from USTH, Hanoi · 1.5 years shipping backend and full-stack products.',
      'now moving into data pipelines, data warehousing and machine learning.',
    ],
    rows: [
      ['FOCUS', 'Data Engineering · Backend APIs · Machine Learning'],
      ['STATUS', 'open to a Data Engineering / AI internship or alternance · Apr 2027'],
      ['EDUCATION', "Diplôme d'Ingénieur (Data & AI major), ESILV · BSc ICT, USTH"],
      ['BASED', 'Paris, France'],
    ],
  },
  experience: [
    {
      when: 'OCT 2025 — MAR 2026',
      role: 'Full-stack Developer',
      org: 'BlueOC, Hanoi',
      what: 'React & Redux Toolkit, REST API integration, feature-flag rollout, unit testing',
    },
    {
      when: 'MAY 2025 — OCT 2025',
      role: 'Backend Intern',
      org: 'SETA International, Hanoi',
      what: 'REST endpoints with FastAPI & Pydantic, Docker-containerized services',
    },
    {
      when: 'NOV 2024 — APR 2025',
      role: 'Backend Intern',
      org: 'MCI Technology Solutions, Hanoi',
      what: 'API features with Django REST Framework, debugging and performance work',
    },
  ],
  projects: [
    {
      code: 'MSN-01',
      name: 'Hanoi Cuisine',
      stack: 'FastAPI · PostgreSQL · Redis · Docker',
      what: 'Map of Hanoi food places with live weather (OpenWeatherMap, Nominatim)',
    },
    {
      code: 'MSN-02',
      name: 'Job Application Assistant',
      stack: 'FastAPI · Selenium · PostgreSQL',
      what: 'Scrapes LinkedIn & Indeed job listings and ranks them by profile fit',
    },
    {
      code: 'MSN-03',
      name: 'UrbanSound8K Classification',
      stack: 'Python · CNN · PyTorch',
      what: 'Spectrogram-based deep learning for urban sound recognition',
    },
    {
      code: 'MSN-04',
      name: 'Pacman CSP Solver',
      stack: 'Python · Algorithms',
      what: 'Pacman puzzles solved with backtracking, forward checking and AC-3',
    },
  ],
  stack: [
    ['LANGUAGES', 'Python · Java · JavaScript · SQL'],
    ['BACKEND', 'FastAPI · Django REST Framework · Node.js'],
    ['FRONT END', 'React · Redux Toolkit · Axios'],
    ['DATA & ML', 'PostgreSQL · MySQL · MongoDB · Redis · PyTorch · scikit-learn'],
    ['DEVOPS & TOOLS', 'Docker · Git · Linux · Selenium'],
  ],
};

const SECTIONS = [
  ['s01', '01', 'WHO AM I', '~/01-who-am-i'],
  ['s02', '02', 'MISSION LOG', '~/02-experience'],
  ['s03', '03', 'FLIGHT LOG', '~/03-projects'],
  ['s04', '04', 'TELEMETRY', '~/04-telemetry'],
  ['s05', '05', 'INSTRUMENTS', '~/05-stack'],
];
// --------------------------------------------------------------------------------------------

const THEMES = {
  dark: { fg: '#E3F4FF', accent: '#7DD3FC', muted: '#9DBBDD', dim: '#5E7FA6', rule: '#23476F' },
  light: { fg: '#000000', accent: '#000000', muted: '#2B2B2B', dim: '#5A5A5A', rule: '#B5B5B5' },
};

const W = 1000;
const L = 48;
const R = W - 48;
const MONO = `ui-monospace, 'SFMono-Regular', 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svg(h, label, body, extraCss = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" fill="none" role="img" aria-label="${esc(label)}">
<style>
text{font-family:${MONO}}
.r{opacity:0;animation:rise .7s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.cur{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
${extraCss}
@media (prefers-reduced-motion:reduce){*{animation:none!important;opacity:1!important;stroke-dashoffset:0!important}}
</style>
${body}
</svg>
`;
}

const d = (s) => `style="animation-delay:${s.toFixed(2)}s"`;

function sectionHeader([id, num, label, path], c) {
  const labelX = L + 82;
  const ruleX1 = labelX + label.length * 15.5 + 28;
  const pathW = path.length * 8.4;
  const ruleX2 = R - pathW - 34;
  const len = Math.max(0, ruleX2 - ruleX1);
  const css = `.rule{stroke-dasharray:${len};stroke-dashoffset:${len};animation:draw 1.2s cubic-bezier(.2,.7,.2,1) .25s forwards}
@keyframes draw{to{stroke-dashoffset:0}}
.trav{animation:trav 6s linear 1.5s infinite;opacity:0}
@keyframes trav{0%{transform:translateX(0);opacity:0}10%{opacity:1}90%{opacity:1}100%{transform:translateX(${len}px);opacity:0}}`;
  const body = `<text class="r" ${d(0)} x="${L}" y="62" font-size="48" fill="${c.accent}">${num}</text>
<text class="r" ${d(0.12)} x="${labelX}" y="52" font-size="15" letter-spacing="5" fill="${c.fg}">${esc(label)}</text>
<line class="rule" x1="${ruleX1}" y1="47" x2="${ruleX2}" y2="47" stroke="${c.rule}" stroke-width="1.5"/>
<circle class="trav" cx="${ruleX1}" cy="47" r="2.6" fill="${c.accent}"/>
<text class="r" ${d(0.3)} x="${R - 14}" y="52" text-anchor="end" font-size="14" fill="${c.dim}">${esc(path)}</text>
<rect class="cur" x="${R - 9}" y="40" width="9" height="15" fill="${c.accent}"/>`;
  return svg(80, `${num} — ${label.toLowerCase()}`, body, css);
}

function whoami(c) {
  const { bio, rows } = CONTENT.whoami;
  let y = 30;
  let t = 0.1;
  const parts = [];
  for (const line of bio) {
    parts.push(`<text class="r" ${d(t)} x="${L}" y="${y}" font-size="17" fill="${c.fg}">${esc(line)}</text>`);
    y += 30;
    t += 0.12;
  }
  y += 4;
  parts.push(`<line class="r" ${d(t)} x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="${c.rule}" stroke-width="1.5"/>`);
  y += 34;
  for (const [k, v] of rows) {
    t += 0.12;
    parts.push(
      `<g class="r" ${d(t)}><text x="${L}" y="${y}" font-size="12.5" letter-spacing="3" fill="${c.dim}">${esc(k)}</text>` +
        `<text x="${L + 160}" y="${y}" font-size="16" fill="${k === 'STATUS' ? c.accent : c.fg}">${esc(v)}</text></g>`
    );
    y += 34;
  }
  return svg(y - 8, 'whoami: bio, focus, status, education', parts.join('\n'));
}

function experience(c) {
  const items = CONTENT.experience;
  const lineX = L + 210;
  const step = 96;
  const top = 26;
  const h = top + items.length * step + 4;
  const lineLen = (items.length - 1) * step + 20;
  const css = `.vline{stroke-dasharray:${lineLen};stroke-dashoffset:${lineLen};animation:draw 1.4s cubic-bezier(.2,.7,.2,1) .1s forwards}
@keyframes draw{to{stroke-dashoffset:0}}
.ping{transform-box:fill-box;transform-origin:center;animation:ping 2.4s ease-out 1.6s infinite;opacity:0}
@keyframes ping{0%{transform:scale(1);opacity:.7}100%{transform:scale(3.2);opacity:0}}`;
  const parts = [`<line class="vline" x1="${lineX}" y1="${top}" x2="${lineX}" y2="${top + lineLen}" stroke="${c.rule}" stroke-width="1.5"/>`];
  items.forEach((it, i) => {
    const y = top + i * step;
    const t = 0.25 + i * 0.22;
    if (i === 0) parts.push(`<circle class="ping" cx="${lineX}" cy="${y}" r="5" fill="${c.accent}"/>`);
    parts.push(
      `<g class="r" ${d(t)}>` +
        `<text x="${L}" y="${y + 5}" font-size="13" letter-spacing="1.5" fill="${c.dim}">${esc(it.when)}</text>` +
        `<circle cx="${lineX}" cy="${y}" r="5" fill="${i === 0 ? c.accent : 'none'}" stroke="${c.accent}" stroke-width="1.5"/>` +
        `<text x="${lineX + 30}" y="${y + 6}" font-size="18" fill="${c.fg}">${esc(it.role)}<tspan fill="${c.accent}">  ·  ${esc(it.org)}</tspan></text>` +
        `<text x="${lineX + 30}" y="${y + 34}" font-size="14" fill="${c.muted}">${esc(it.what)}</text>` +
        `</g>`
    );
  });
  return svg(h, 'Professional experience timeline', parts.join('\n'), css);
}

function projects(c) {
  const items = CONTENT.projects;
  const step = 78;
  const top = 26;
  const parts = [];
  items.forEach((p, i) => {
    const y = top + i * step;
    const t = 0.1 + i * 0.16;
    parts.push(
      `<g class="r" ${d(t)}>` +
        `<text x="${L}" y="${y + 4}" font-size="13" letter-spacing="1.5" fill="${c.accent}">${esc(p.code)}</text>` +
        `<text x="${L + 92}" y="${y + 5}" font-size="18" fill="${c.fg}">${esc(p.name)}</text>` +
        `<text x="${R}" y="${y + 4}" text-anchor="end" font-size="13" fill="${c.dim}">${esc(p.stack)}</text>` +
        `<text x="${L + 92}" y="${y + 32}" font-size="14" fill="${c.muted}">${esc(p.what)}</text>` +
        (i < items.length - 1
          ? `<line x1="${L + 92}" y1="${y + 54}" x2="${R}" y2="${y + 54}" stroke="${c.rule}" stroke-width="1" stroke-dasharray="2 6"/>`
          : '') +
        `</g>`
    );
  });
  return svg(top + items.length * step - 30, `${items.length} selected projects`, parts.join('\n'));
}

function stack(c) {
  const rows = CONTENT.stack;
  let y = 28;
  const parts = [];
  rows.forEach(([k, v], i) => {
    parts.push(
      `<g class="r" ${d(0.1 + i * 0.12)}><text x="${L}" y="${y}" font-size="12.5" letter-spacing="3" fill="${c.dim}">${esc(k)}</text>` +
        `<text x="${L + 200}" y="${y}" font-size="16" fill="${c.fg}">${esc(v).replace(/ · /g, ` <tspan fill="${c.accent}">·</tspan> `)}</text></g>`
    );
    y += 36;
  });
  return svg(y - 12, 'Technical stack', parts.join('\n'));
}

const OUT = 'assets/sections';
await mkdir(OUT, { recursive: true });
for (const [theme, c] of Object.entries(THEMES)) {
  for (const s of SECTIONS) await writeFile(`${OUT}/${s[0]}-${theme}.svg`, sectionHeader(s, c));
  await writeFile(`${OUT}/whoami-${theme}.svg`, whoami(c));
  await writeFile(`${OUT}/experience-${theme}.svg`, experience(c));
  await writeFile(`${OUT}/projects-${theme}.svg`, projects(c));
  await writeFile(`${OUT}/stack-${theme}.svg`, stack(c));
}
console.log(`Wrote ${SECTIONS.length * 2 + 8} section SVGs to ${OUT}/`);
