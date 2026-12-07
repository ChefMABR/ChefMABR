// Draws the stats card from GitHub's API, so the profile doesn't rely on a busy public service.
import { writeFileSync, mkdirSync } from "node:fs";
const user = process.env.GH_USER, token = process.env.GITHUB_TOKEN;
const q = `query($u:String!){user(login:$u){name login
  contributionsCollection{totalCommitContributions totalPullRequestContributions totalPullRequestReviewContributions totalIssueContributions restrictedContributionsCount
    contributionCalendar{totalContributions}}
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
