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
  headline: 'Data Engineering & AI student · Backend developer',
  missionName: 'ESILV',
  signoff: 'See you on the other side',
  // Languages to leave out of "Spectral composition", e.g. ['Jupyter Notebook'].
  excludeLanguages: [],
};
// -------------------------------------------------------------------------------------------

const OUT = 'assets';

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
      { name: 'Jupyter Notebook', share: 0.8 }, { name: 'Python', share: 0.07 },
      { name: 'CSS', share: 0.06 }, { name: 'Java', share: 0.04 }, { name: 'HTML', share: 0.02 },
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
  await writeFile(`${OUT}/singularity-hero-${theme}.svg`, heroSvg(profile, theme, opts));
  await writeFile(`${OUT}/singularity-telemetry-${theme}.svg`, telemetrySvg(profile, theme, opts));
  await writeFile(`${OUT}/singularity-end-${theme}.svg`, transmissionEndSvg(profile, theme, opts));
}
console.log(
  `Wrote 6 SVGs for @${profile.login}: ${profile.contributions.total} contributions, ` +
    `${profile.followers} followers, ${profile.totalStars} stars, top language ${profile.languages[0]?.name || 'none'}.`
);
