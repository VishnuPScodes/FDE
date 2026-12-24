import type { ReactNode } from 'react';
import { phaseLevels, phasePath, weekRange } from './site';
import type { PhaseData } from './site';

/** Public, script-free pages written to HTML at build time by scripts/prerender.mjs. */
function Shell({ crumbs, children }: { crumbs: [string, string][]; children: ReactNode }) {
  return (
    <div className="g">
      <header className="g-head">
        <a href="/" className="g-logo">FDE <span>Learning Platform</span></a>
        <nav aria-label="Main navigation">
          <a href="/what-is-a-forward-deployed-engineer">The role</a>
          <a href="/roadmap">Roadmap</a>
          <a href="/sign-in" className="btn btn-primary btn-sm">Start free</a>
        </nav>
      </header>
      <main>
        <nav className="g-crumbs" aria-label="Breadcrumb">{crumbs.map(([name, href]) => <span key={href}><a href={href}>{name}</a> / </span>)}</nav>
        {children}
        <aside className="g-cta">
          <h2>Learn by doing, for free</h2>
          <p>Write real code in your browser and get instant feedback. No videos and no credit card.</p>
          <a href="/sign-in" className="btn btn-primary btn-lg">Start the first level →</a>
        </aside>
      </main>
      <footer>
        <a href="/">Home</a><a href="/what-is-a-forward-deployed-engineer">What is an FDE?</a><a href="/roadmap">Roadmap</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a>
      </footer>
    </div>
  );
}

export function WhatIsPage() {
  return (
    <Shell crumbs={[['Home', '/']]}>
      <h1>What is a Forward Deployed Engineer?</h1>
      <p className="g-lead">A Forward Deployed Engineer (FDE) is a software engineer who works directly with a customer to build, deploy and run software that solves that customer’s specific problem. They write production code, but they also sit in on customer meetings, shape the scope and stay until people are using what they built.</p>

      <h2>What does an FDE do?</h2>
      <ul>
        <li><strong>Discovery:</strong> interviews users, maps how work happens today and finds the problem worth solving.</li>
        <li><strong>Scoping:</strong> turns a vague request into a small first version with a clear measure of success.</li>
        <li><strong>Building:</strong> connects APIs, databases and messy files, and more and more often adds AI features such as search over company documents or agents.</li>
        <li><strong>Deployment:</strong> ships inside the customer’s cloud and security rules, then monitors it.</li>
        <li><strong>Adoption:</strong> demos, trains, measures results and passes lessons back to the product team.</li>
      </ul>

      <h2>FDE vs software engineer vs solutions engineer</h2>
      <div className="g-table"><table>
        <thead><tr><th></th><th>Forward Deployed Engineer</th><th>Software engineer</th><th>Solutions engineer</th></tr></thead>
        <tbody>
          <tr><th>Works for</th><td>One customer’s outcome</td><td>A product used by many</td><td>Winning and supporting a sale</td></tr>
          <tr><th>Usually involved</th><td>After the sale, through launch</td><td>Across the product’s life</td><td>Mostly before the sale</td></tr>
          <tr><th>Main output</th><td>Production systems in use</td><td>Product features</td><td>Demos and proposals</td></tr>
          <tr><th>Customer contact</th><td>Daily or weekly</td><td>Occasional</td><td>Daily</td></tr>
        </tbody>
      </table></div>
      <p>Titles vary between companies, so read the job description. “Forward deployed software engineer” usually means the same role.</p>

      <h2>What skills do you need?</h2>
      <ul>
        <li><strong>Core engineering:</strong> Python, SQL, Git, the command line and some TypeScript.</li>
        <li><strong>Integration:</strong> REST APIs, login and permissions, webhooks and cleaning messy data.</li>
        <li><strong>Cloud:</strong> Docker, CI/CD, AWS, Terraform, Kubernetes and monitoring.</li>
        <li><strong>Applied AI:</strong> LLM APIs, retrieval (RAG), evaluation, agents and cost control.</li>
        <li><strong>Customer craft:</strong> asking good questions, breaking down vague problems, writing clearly and giving demos.</li>
      </ul>
      <p>The <a href="/roadmap">24-week FDE roadmap</a> covers each of these in order.</p>

      <h2>How much do Forward Deployed Engineers earn?</h2>
      <p>In the United States, <a href="https://www.glassdoor.com/Salaries/forward-deployed-engineer-salary-SRCH_KO0,25.htm" rel="nofollow noopener">Glassdoor</a> listed an average of about $156,000 a year in December 2026, with most reported pay between about $125,000 and $198,000. Pay varies widely by country, company and seniority, so check current postings where you live.</p>

      <h2>How do you become one?</h2>
      <ol>
        <li>Get comfortable building and shipping small backend services.</li>
        <li>Practise connecting systems you do not control, including slow, old and badly documented ones.</li>
        <li>Deploy something and keep it running.</li>
        <li>Build one AI feature and measure how well it works.</li>
        <li>Solve a real problem for a real person, then write it up as a case study.</li>
        <li>Practise breaking down open-ended problems out loud, because many FDE interviews test this.</li>
      </ol>

      <h2>Common questions</h2>
      <h3>Do Forward Deployed Engineers write code?</h3>
      <p>Yes. They own production code. How much of the week goes to coding depends on the company and the stage of the project.</p>
      <h3>Can a fresh graduate become an FDE?</h3>
      <p>It is possible, but many openings ask for some experience. A deployed project with a real user is strong evidence if you do not have a job history yet.</p>
      <h3>Do FDEs travel?</h3>
      <p>Some do. It depends on the customers. Many teams work mostly remotely, with visits at key moments.</p>
    </Shell>
  );
}

export function RoadmapPage({ phases }: { phases: PhaseData[] }) {
  const total = phases.reduce((sum, phase) => sum + phaseLevels(phase).length, 0);
  return (
    <Shell crumbs={[['Home', '/']]}>
      <h1>Forward Deployed Engineer roadmap</h1>
      <p className="g-lead">A free {phases.flatMap((phase) => phase.weeks).length}-week path from Python basics to a deployed capstone and interview practice. It has {phases.length} phases and {total} hands-on levels. New to the role? Read <a href="/what-is-a-forward-deployed-engineer">what a Forward Deployed Engineer does</a>.</p>
      {phases.map((phase) => (
        <section key={phase.id}>
          <h2><a href={phasePath(phase.id)}>Phase {phase.id}: {phase.title}</a></h2>
          <p className="g-meta">{weekRange(phase)} · {phaseLevels(phase).length} levels</p>
          <ul>{phase.weeks.map((week) => <li key={week.week}><strong>Week {week.week}, {week.title}:</strong> {week.topics.map((topic) => topic.name).join(', ')}</li>)}</ul>
        </section>
      ))}
      <h2>How to use this roadmap</h2>
      <p>Go in order if you are starting out. If you already work as a developer, skip topics you use every day and spend the time on applied AI and customer craft. Every topic asks what you have done before and sets your starting point to match.</p>
    </Shell>
  );
}

export function PhasePage({ phase, phases }: { phase: PhaseData; phases: PhaseData[] }) {
  const next = phases.find((item) => item.id === phase.id + 1);
  const levels = phaseLevels(phase);
  const hours = Math.round(levels.reduce((sum, level) => sum + level.minutes, 0) / 60);
  return (
    <Shell crumbs={[['Home', '/'], ['Roadmap', '/roadmap']]}>
      <h1>{phase.title} for Forward Deployed Engineers</h1>
      <p className="g-lead">Phase {phase.id} of the free <a href="/roadmap">FDE roadmap</a>: {weekRange(phase).toLowerCase()}, {levels.length} hands-on levels and about {hours} hours of practice.</p>
      {phase.weeks.map((week) => (
        <section key={week.week}>
          <h2>Week {week.week}: {week.title}</h2>
          {week.topics.map((topic) => (
            <div key={topic.name}>
              <h3>{topic.name}</h3>
              <ul className="g-levels">{topic.levels.map((level) => <li key={level.title}>{level.title} <span>{level.minutes} min</span></li>)}</ul>
            </div>
          ))}
        </section>
      ))}
      {next && <p><strong>Next:</strong> <a href={phasePath(next.id)}>Phase {next.id}, {next.title}</a></p>}
    </Shell>
  );
}
