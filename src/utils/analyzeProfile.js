const day = 86400000;
const communityTypes = new Set([
  "IssuesEvent", "IssueCommentEvent", "PullRequestEvent",
  "PullRequestReviewEvent", "PullRequestReviewCommentEvent",
]);

export function analyzeProfile(repositories, events, now = Date.now()) {
  const projects = repositories?.filter(r => !r.private && !r.fork && !r.archived) ?? [];
  const dated = projects.filter(r => Date.parse(r.pushed_at) <= now);
  const stale = dated.filter(r => now - Date.parse(r.pushed_at) > 90 * day);
  const described = projects.filter(r => r.description === null || typeof r.description === "string");
  const blank = described.filter(r => !r.description?.trim());
  const languages = new Set(projects.map(r => r.language?.trim()).filter(Boolean));

  const visible = events?.filter(e => e.public !== false && e.type && Date.parse(e.created_at) <= now);
  const recent = visible?.filter(e => now - Date.parse(e.created_at) < 28 * day) ?? [];
  // A full page may cut off older activity. Count only observable weeks.
  const weeks = visible?.length === 100 && recent.length === 100
    ? Math.floor(Math.max(...recent.map(e => now - Date.parse(e.created_at))) / (7 * day)) + 1
    : 4;
  const pushWeeks = new Set(recent.filter(e => e.type === "PushEvent")
    .map(e => Math.floor((now - Date.parse(e.created_at)) / (7 * day))));
  const interactions = recent.filter(e => communityTypes.has(e.type)).length;
  const hasFeed = visible?.length > 0 || events?.length === 0;

  const categories = [];
  function add(name, weight, count, target, unit, rule, tip) {
    categories.push({
      name, weight, rule, tip,
      value: target ? Math.min(100, Math.round(100 * count / target)) : null,
      evidence: target ? `${count}/${target} ${unit}` : "No usable data",
    });
  }

  add("Coding consistency", 30, pushWeeks.size, hasFeed && weeks, "weeks with pushes",
    "Share of observed seven-day periods with at least one public push.",
    "Plan a small, useful change to push in your next quiet week.");
  add("Repository maintenance", 25, dated.length - stale.length, dated.length, "recently pushed",
    "Share of dated projects pushed to within 90 days by any contributor.",
    stale.length ? `Review open issues and dependencies in ${stale[0].name}.` : "Keep checking dependencies on active projects.");
  add("Community engagement", 20, interactions, hasFeed && 8, "events toward goal",
    "Eight issue, issue comment, pull request or PR review/comment events earn full credit.",
    "Review a pull request or help reproduce an open issue.");
  add("Documentation", 15, described.length - blank.length, described.length, "descriptions",
    "Share with a nonblank repository description. This proxy cannot assess README quality.",
    blank.length ? `Add a one-line description of what ${blank[0].name} does and who it helps.` : "Keep descriptions current as project goals change.");
  add("Language diversity", 10, languages.size, languages.size && 4, "languages toward goal",
    "Four distinct primary languages earn full credit. Unclassified projects are skipped.",
    `Try a small companion tool in a language beyond ${[...languages].slice(0, 3).join(", ")} if useful.`);

  const available = categories.filter(c => c.value !== null).sort((a,b) => a.value - b.value);
  const weight = available.reduce((sum,c) => sum + c.weight, 0);
  const score = weight ? Math.round(available.reduce((sum,c) => sum + c.value * c.weight, 0) / weight) : null;
  const label = score === null ? "Insufficient data" : score >= 80 ? "Highly active"
    : score >= 60 ? "Active" : score >= 35 ? "Moderate activity" : "Limited activity";
  return { categories, available, weight, score, label, weeks, projects: projects.length };
}

