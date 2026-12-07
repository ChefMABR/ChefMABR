// Draws the stats card from GitHub's API, so the profile doesn't rely on a busy public service.
import { writeFileSync, mkdirSync } from "node:fs";
const user = process.env.GH_USER, token = process.env.GITHUB_TOKEN;
const q = `query($u:String!){user(login:$u){name login
  contributionsCollection{totalCommitContributions totalPullRequestContributions totalPullRequestReviewContributions totalIssueContributions restrictedContributionsCount
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
  repositories(ownerAffiliations:OWNER,first:100){totalCount nodes{stargazerCount}}}}`;
const r = await fetch("https://api.github.com/graphql", { method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: q, variables: { u: user } }) });
const j = await r.json();
if (!j.data?.user) { console.error(JSON.stringify(j)); process.exit(1); }
const u = j.data.user, c = u.contributionsCollection;
const fmt = n => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
const rows = [
  ["Contributions (last year)", c.contributionCalendar.totalContributions],
  ["Commits", c.totalCommitContributions + c.restrictedContributionsCount],
  ["Pull requests", c.totalPullRequestContributions],
  ["Code reviews", c.totalPullRequestReviewContributions],
  ["Stars earned", u.repositories.nodes.reduce((s, n) => s + n.stargazerCount, 0)],
];
const esc = s => s.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const title = `${esc(u.name || u.login)}'s GitHub Stats`;
const body = rows.map(([k, v], i) => `<g transform="translate(25,${70 + i * 25})"><circle cx="5" cy="-4" r="4" fill="#bb9af7"/><text x="18" class="k">${k}</text><text x="400" class="v" text-anchor="end">${fmt(v)}</text></g>`).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="450" height="200" viewBox="0 0 450 200">
<style>.t{font:600 18px 'Segoe UI',Ubuntu,sans-serif;fill:#70a5fd}.k{font:400 14px 'Segoe UI',Ubuntu,sans-serif;fill:#38bdae}.v{font:700 14px 'Segoe UI',Ubuntu,sans-serif;fill:#bf91f3}</style>
<rect width="450" height="200" rx="6" fill="#1a1b27"/><text x="25" y="38" class="t">${title}</text>${body}</svg>`;
mkdirSync("stats-out", { recursive: true });
writeFileSync("stats-out/stats.svg", svg);
console.log("stats.svg written", rows);

// Activity graph: last 31 days of contributions.
const days = c.contributionCalendar.weeks.flatMap(w => w.contributionDays).slice(-31);
const W = 900, H = 260, L = 50, R = 20, T = 50, B = 40;
const max = Math.max(4, ...days.map(d => d.contributionCount));
const px = i => L + i * (W - L - R) / (days.length - 1);
const py = v => H - B - v * (H - T - B) / max;
const pts = days.map((d, i) => `${px(i).toFixed(1)},${py(d.contributionCount).toFixed(1)}`).join(" ");
const grid = [0, 0.5, 1].map(f => { const v = Math.round(max * f); return `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}" stroke="#2a2e45"/><text x="${L - 10}" y="${py(v) + 4}" class="a" text-anchor="end">${v}</text>`; }).join("");
const labels = days.map((d, i) => i % 5 === 0 ? `<text x="${px(i)}" y="${H - 15}" class="a" text-anchor="middle">${d.date.slice(5)}</text>` : "").join("");
const dots = days.map((d, i) => `<circle cx="${px(i).toFixed(1)}" cy="${py(d.contributionCount).toFixed(1)}" r="3" fill="#fff"/>`).join("");
const graph = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>.t{font:600 16px 'Segoe UI',Ubuntu,sans-serif;fill:#e05a6d}.a{font:400 11px 'Segoe UI',Ubuntu,sans-serif;fill:#a9b1d6}</style>
<rect width="${W}" height="${H}" rx="6" fill="#1a1b27"/><text x="${W / 2}" y="30" class="t" text-anchor="middle">${title.replace("GitHub Stats", "Contribution Graph")}</text>
${grid}<polygon points="${px(0)},${H - B} ${pts} ${px(days.length - 1)},${H - B}" fill="#e05a6d" opacity=".18"/><polyline points="${pts}" fill="none" stroke="#e05a6d" stroke-width="2"/>${dots}${labels}</svg>`;
writeFileSync("stats-out/activity.svg", graph);
console.log("activity.svg written");
