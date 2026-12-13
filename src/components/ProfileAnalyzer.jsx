import { analyzeProfile } from "../utils/analyzeProfile";

function Insights({ title, items, fallback, color }) {
  return (
    <article className="min-w-0 rounded-xl border border-github-border bg-[#0d1117] p-4">
      <h3 className="mb-2 font-semibold" style={{ color }}>{title}</h3>
      <ul className="space-y-2 break-words text-sm text-slate-300">
        {items.length ? items.map(item => <li key={item}>{item}</li>) : <li>{fallback}</li>}
      </ul>
    </article>
  );
}

export default function ProfileAnalyzer({ repositories, events, partial, cached, loading }) {
  if (loading) return (
    <section role="status" className="grid gap-6 rounded-xl border border-github-border bg-github-card p-6 motion-safe:animate-pulse sm:grid-cols-3">
      <span className="sr-only">Analyzing public activity…</span>
      <div className="mx-auto h-44 w-44 rounded-full border-[12px] border-github-border" />
      <div className="space-y-5 sm:col-span-2">
        {[1,2,3,4,5].map(i => <div key={i} className="h-4 rounded bg-github-border" />)}
      </div>
    </section>
  );

  const { categories, available, score, label, weight, projects, weeks } = analyzeProfile(repositories, events);
  const strengths = available.filter(c => c.value >= 75).reverse();
  const gaps = available.filter(c => c.value < 50);
  const summary = c => `${c.name} · ${c.evidence}`;

  return (
    <section id="score" aria-labelledby="score-heading" className="rounded-2xl border border-github-border bg-gradient-to-br from-[#142737] via-[#101822] to-[#0d1117] p-4 sm:p-6">
      <h2 id="score-heading" className="text-xl font-semibold text-white">Intelligent Developer Score</h2>
      <p className="mt-1 text-sm text-slate-300">Measures public GitHub profile activity only. It cannot assess programming ability or private work.</p>
      <div className="my-6 grid items-center gap-6 md:grid-cols-3">
        <div className="text-center">
          <div className="relative mx-auto h-48 w-48">
            <svg viewBox="0 0 120 120" className="-rotate-90" aria-hidden="true">
              <defs><linearGradient id="score-ring"><stop stopColor="#58a6ff"/><stop offset="1" stopColor="#56d364"/></linearGradient></defs>
              <g fill="none" strokeWidth="8">
                <circle cx="60" cy="60" r="52" stroke="#263544"/>
                {score > 0 && <circle key={score} className="score-ring" cx="60" cy="60" r="52" pathLength="100" stroke="url(#score-ring)" strokeDasharray="100" strokeDashoffset={100-score} strokeLinecap="round"/>}
              </g>
            </svg>
            <div className="absolute inset-0 grid place-content-center">
              <strong className="text-5xl tracking-tight text-white">{score ?? "—"}</strong>
              <span className="score-caption mt-1 text-sm text-slate-400">out of 100</span>
            </div>
          </div>
          <p className="mt-3 font-semibold text-sky-300">{label}</p>
          <p className="mt-1 text-xs text-slate-400">{weight}% of scoring weight available</p>
        </div>
        <div className="space-y-4 md:col-span-2">
          {categories.map(c => (
            <div key={c.name} className="relative text-sm">
              <div className="flex items-center justify-between gap-2">
                <button type="button" className="peer text-left font-medium text-white" aria-describedby={c.name.split(" ")[0]}>
                  {c.name} <span className="text-xs text-slate-400">{c.weight}% ⓘ</span>
                </button>
                <span className="tabular-nums">{c.value === null ? "N/A" : c.value + "%"}</span>
              </div>
              <span role="tooltip" id={c.name.split(" ")[0]} className="pointer-events-none absolute bottom-full left-0 z-10 mb-1 hidden max-w-sm rounded-lg border border-slate-600 bg-slate-950 p-3 shadow-xl peer-hover:block peer-focus:block">{c.rule}</span>
              <div className="my-1.5 h-2 overflow-hidden rounded-full bg-[#293647]">
                <div key={c.value} className="score-fill h-full origin-left rounded-full bg-gradient-to-r from-blue-500 to-teal-300" style={{ width: (c.value ?? 0) + "%" }}/>
              </div>
              <p className="text-xs text-slate-400">{c.evidence}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="mb-4 text-xs leading-5 text-slate-300">
        {repositories ? `${projects} eligible projects from ${repositories.length} retrieved repositories. ` : "Repositories unavailable. "}
        {partial && repositories && "Partial repository sample. "}
        {events ? `${events.length} recent public events returned (maximum 100). ` : "Event feed unavailable. "}
        {cached && "Using cached data. "}
        {weight < 100 && "Missing categories are excluded. Scores with different coverage may not be comparable."}
      </p>
      {weight > 0 && <div className="grid gap-3 md:grid-cols-3">
        <Insights title="Strengths" color="#7ee787" items={strengths.map(summary)} fallback="No category reached 75% yet."/>
        <Insights title="Weaknesses" color="#e3b341" items={gaps.map(summary)} fallback="All measured categories reached at least 50%."/>
        <Insights title="Next steps" color="#79c0ff" items={available.filter(c => c.value < 100).slice(0,2).map(c => c.tip)} fallback="All measured targets met. Keep your projects and descriptions current."/>
      </div>}
      <details className="mt-5 border-t border-github-border pt-4 text-sm leading-6 text-slate-300">
        <summary className="cursor-pointer font-medium text-github-link">How the score is calculated</summary>
        <p className="my-3">Each bar shows observed count ÷ target, rounded to a percentage and capped at 100%. Multiply each percentage by its weight, add the products and divide by the available weight ({weight}). Round once more for the score. With no usable categories the score is unavailable.</p>
        <ul className="space-y-1">{categories.map(c => <li key={c.name}><b>{c.name} ({c.weight}%)</b> — {c.rule}</li>)}</ul>
        <p className="mt-3">We exclude forks and archived projects. Blank descriptions count as zero. Unknown fields are skipped. An empty feed counts as zero public events. Events cover up to 28 days in rolling weeks ({weeks} counted). A full page can shorten the sample and miss earlier activity.</p>
        <p className="mt-2">Activity bands start at 0 (limited), 35 (moderate), 60 (active) and 80 (highly active). Strengths start at 75%. Weaknesses fall below 50%. Next steps target the two lowest unfinished categories.</p>
      </details>
    </section>
  );
}
