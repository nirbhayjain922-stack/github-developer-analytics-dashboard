import { analyzeProfile } from "../utils/analyzeProfile";

export default function ScoreComparison({ profiles, activity }) {
  if (activity.some(a => a.isLoadingEvents)) {
    return <div role="status" className="mb-6 h-52 rounded-xl bg-github-bg p-5 motion-safe:animate-pulse">Calculating public activity scores…</div>;
  }

  const now = Date.now();
  const scores = profiles.map(({ repositories, user }, index) => {
    const feed = activity[index];
    return {
      login: user.login,
      partial: user.public_repos > repositories.length,
      ...analyzeProfile(repositories, feed.isErrorEvents ? undefined : feed.events, now),
    };
  });

  return (
    <section data-pdf-score className="mb-6 rounded-xl border border-github-border bg-github-bg p-3 sm:p-5">
      <h2 className="text-lg font-semibold text-white">Intelligent Developer Score</h2>
      <p className="mt-1 text-sm text-slate-300">Measures public GitHub activity only. It cannot assess programming ability or private work.</p>
      <div className="my-4 grid grid-cols-2 gap-3">
        {scores.map(({ login, score, label, weight, partial, projects, weeks }, i) => (
          <div key={i} className="rounded-lg border border-github-border bg-github-card p-3 text-center">
            <h3 className="break-all font-semibold">@{login}</h3>
            <p className="my-2 text-3xl font-bold text-white">{score ?? "—"}<span className="text-sm font-normal text-slate-400"> / 100</span></p>
            <p className="text-sm font-semibold text-sky-300">{label}</p>
            <p className="mt-1 text-xs text-slate-300">{weight}% weight available · {projects} eligible projects{partial && " (partial sample)"}</p>
            <p className="text-xs text-slate-300">{activity[i].isErrorEvents ? "Event feed unavailable" : `${activity[i].events.length} events returned · ${weeks} weeks scored`}</p>
          </div>
        ))}
      </div>
      {scores[0].categories.map(({ name, weight, rule }, index) => (
        <div key={name} className="mb-3 text-sm">
          <p className="text-center text-slate-300" title={rule}>{name} · {weight}%</p>
          <div className="grid grid-cols-2 gap-3">
            {scores.map(({ categories }, i) => {
              const { value, evidence } = categories[index];
              return (
                <div key={i} className="text-center" title={evidence}>
                  {value === null ? "N/A" : value + "%"}
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-github-border">
                    <div className={`score-fill h-full origin-left rounded-full ${i ? "bg-github-success" : "bg-github-link"}`} style={{ width: (value ?? 0) + "%" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-sm text-slate-300">Scores with different coverage or sample sizes may not be comparable.</p>
      <details className="mt-3 text-sm leading-6 text-slate-300">
        <summary className="cursor-pointer text-github-link">How the scores are calculated</summary>
        <p>Multiply each rounded category percentage (capped at 100%) by its weight. Divide the sum by the available weight and round. Missing categories are excluded. No available weight means no score.</p>
        <p>We exclude forks and archived projects. A maximum of 100 recent events covers up to four rolling weeks. Empty feeds count as zero activity.</p>
        {scores[0].categories.map(c => <p key={c.name}><b>{c.name}</b> — {c.rule}</p>)}
      </details>
    </section>
  );
}
