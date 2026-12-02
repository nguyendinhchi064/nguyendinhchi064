// Generates the Singularity artwork (hero, telemetry, end card) from live GitHub data.
// Run by .github/workflows/singularity.yml once a day. No npm dependencies (Node 20+).
//
//   GH_TOKEN  Personal access token (classic) with read:user. The default GITHUB_TOKEN
//             cannot read a user's contribution calendar.
//   GH_LOGIN  GitHub username (the workflow passes the repo owner).
//   SAMPLE=1  Use generated sample data instead of calling the API (local preview only).

import { mkdir, writeFile } from 'node:fs/promises';
import { THEMES, heroSvg, telemetrySvg, transmissionEndSvg } from './art.mjs';

// Recolour the dark theme: blue accretion disk, halo and sunrise instead of the original amber.
// (The light theme is a grey "photographic negative" and is left as it is.)
Object.assign(THEMES.dark, {
  diskLo: '#1f4f8f',
  diskMid: '#4fa8ff',
  diskHi: '#e3f4ff',
  halo: '#7cc8ff',
  haze: '#3b8cff',
  hazeOpacity: 0.18,
});

// ---- Edit these to change the text in the artwork ---------------------------------------
const CONFIG = {
  name: 'Dinh Chi NGUYEN',
  headline: 'Data & AI engineering student · Full-stack developer',
  missionName: 'ESILV',
  signoff: 'See you on the other side',
  // Languages to leave out of "Spectral composition", e.g. ['Jupyter Notebook'].
  excludeLanguages: [],
};
// -------------------------------------------------------------------------------------------

const OUT = 'assets';

// Make the hero subtitle (the line under the name) bigger and brighter than the template's
// thin 16px grey, so it reads clearly next to the large name.
const SUBTITLE_COLOR = { dark: '#9fdcff', light: '#111111' };
function boostHeroSubtitle(svg, theme) {
  return svg.replace(
    /<text class="sub" ([^>]*?)y="486"([^>]*?)font-weight="300" font-size="16" letter-spacing="2" fill="[^"]*"/,
    `<text class="sub" $1y="494"$2font-weight="400" font-size="22" letter-spacing="2.4" fill="${SUBTITLE_COLOR[theme]}"`
  );
}

// The telemetry card is drawn 1200px wide and GitHub shrinks it to ~70%, so the template's 10-12px
// labels end up ~7px on screen. Scale the small text up (labels 10-12 -> 12.5-15, values 38 -> 44).
function boostTelemetryText(svg) {
  return svg
    .replace(/font-size="12" letter-spacing="3"/g, 'font-size="15" letter-spacing="3"') // MISSION TELEMETRY
    .replace(/font-size="12" letter-spacing="2"/g, 'font-size="15" letter-spacing="2"') // ESILV · @LOGIN
    .replace(/font-size="11" letter-spacing="2"/g, 'font-size="14" letter-spacing="1.6"') // readout labels, SPECTRAL COMPOSITION
    .replace(/y="(178|290)"( font-family="[^"]*") font-size="10" letter-spacing="1.5"/g,
      (m, y, f) => `y="${Number(y) + 3}"${f} font-size="12.5" letter-spacing="0.8"`) // units under the values
    .replace(/font-weight="300" font-size="38"/g, 'font-weight="300" font-size="44"') // big values
    .replace(/font-size="10" letter-spacing="1" /g, 'font-size="13" letter-spacing="1" ') // month names
    .replace(/font-size="10" letter-spacing="2" /g, 'font-size="12.5" letter-spacing="1.5" '); // orbit caption
}

// The template only labels a language when its slice of the bar is wider than 74px, so with one
// dominant language (e.g. Jupyter Notebook ~75%) the rest go unnamed. Replace those labels with a
// legend under the bar that names every slice: 3 columns x 2 rows, same shades as the bar.
function addLanguageLegend(svg, languages, theme) {
  const c = THEMES[theme];
  let langs = languages.slice(0, 5);
  const rest = 1 - langs.reduce((s, l) => s + l.share, 0);
  if (rest > 0.01) langs = [...langs, { name: 'Other', share: rest }];
  const shades = [1, 0.72, 0.52, 0.38, 0.26, 0.16];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const items = langs
    .map((l, i) => {
      const x = 470 + (i % 3) * 224;
      const y = 391 + Math.floor(i / 3) * 22;
      const pct = l.share < 0.01 ? '<1' : Math.round(l.share * 100);
      return (
        `<rect x="${x}" y="${y - 10}" width="10" height="10" fill="${c.hud}" fill-opacity="${shades[i]}"/>` +
        `<text x="${x + 16}" y="${y}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13" letter-spacing="1" fill="${c.muted}">${esc(l.name.toUpperCase())} ${pct}%</text>`
      );
    })
    .join('');
  const cleaned = svg.replace(/<text x="[\d.]+" y="390"[^>]*>[^<]*<\/text>/g, '');
  const i = cleaned.lastIndexOf('</svg>');
  return cleaned.slice(0, i) + `<g class="seg" style="animation-delay:1.9s">${items}</g>\n` + cleaned.slice(i);
}

const QUERY = `query($login: String!) {
  user(login: $login) {
    login
    name
    createdAt
    followers { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC,
                 orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
  }
}`;

async function fetchProfile(login, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'singularity-profile' },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) {
    throw new Error(`GitHub API error (${res.status}): ${JSON.stringify(json.errors || json)}`);
  }
  const u = json.data.user;
  const cal = u.contributionsCollection.contributionCalendar;
  const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount }));

  const repos = u.repositories.nodes;
  const bytes = new Map();
  for (const r of repos) {
    for (const e of r.languages.edges) {
      if (CONFIG.excludeLanguages.includes(e.node.name)) continue;
      bytes.set(e.node.name, (bytes.get(e.node.name) || 0) + e.size);
    }
  }
  const totalBytes = [...bytes.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = [...bytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, size]) => ({ name, share: size / totalBytes }));

  return {
    login: u.login,
    joinedYear: new Date(u.createdAt).getUTCFullYear(),
    followers: u.followers.totalCount,
    totalStars: repos.reduce((s, r) => s + r.stargazerCount, 0),
    repos: repos.map((r) => ({ name: r.name, stars: r.stargazerCount })),
    languages,
    contributions: { total: cal.totalContributions, days },
  };
}

function sampleProfile(login) {
  const days = [];
  const today = new Date();
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const count = Math.random() < 0.55 ? Math.round(Math.random() * 9) : 0;
    days.push({ date: d.toISOString().slice(0, 10), count });
  }
  return {
    login,
    joinedYear: today.getUTCFullYear() - 2,
    followers: 12,
    totalStars: 9,
    repos: [],
    languages: [
      { name: 'Jupyter Notebook', share: 0.75 }, { name: 'Python', share: 0.09 },
      { name: 'CSS', share: 0.07 }, { name: 'Java', share: 0.045 }, { name: 'HTML', share: 0.02 },
      { name: 'JavaScript', share: 0.015 }, { name: 'Shell', share: 0.01 },
    ],
    contributions: { total: days.reduce((s, d) => s + d.count, 0), days },
  };
}

const login = process.env.GH_LOGIN || 'nguyendinhchi064';
let data;
if (process.env.SAMPLE === '1') {
  data = sampleProfile(login);
} else {
  if (!process.env.GH_TOKEN) throw new Error('GH_TOKEN is not set. Add the GH_STATS_TOKEN repository secret.');
  data = await fetchProfile(login, process.env.GH_TOKEN);
}

const profile = { ...data, name: CONFIG.name, headline: CONFIG.headline };
const opts = { missionName: CONFIG.missionName, signoff: CONFIG.signoff };

await mkdir(OUT, { recursive: true });
for (const theme of ['dark', 'light']) {
  await writeFile(`${OUT}/singularity-hero-${theme}.svg`, boostHeroSubtitle(heroSvg(profile, theme, opts), theme));
  await writeFile(
    `${OUT}/singularity-telemetry-${theme}.svg`,
    addLanguageLegend(boostTelemetryText(telemetrySvg(profile, theme, opts)), profile.languages, theme)
  );
  await writeFile(`${OUT}/singularity-end-${theme}.svg`, transmissionEndSvg(profile, theme, opts));
}
console.log(
  `Wrote 6 SVGs for @${profile.login}: ${profile.contributions.total} contributions, ` +
    `${profile.followers} followers, ${profile.totalStars} stars, top language ${profile.languages[0]?.name || 'none'}.`
);
