import type { CSSProperties, ReactNode } from 'react';
import PhaseScene from './PhaseScene';
import { PHASE_INFO } from './phase-info';
import { phaseHours, phaseLevels, phasePath, weekRange } from './site';
import type { PhaseData } from './site';

/** Open to guests, so start links need no account. */
const FIRST_LEVEL = '/level/p0-w01-py-001';

/** Public, script-free pages written to HTML at build time by scripts/prerender.mjs. */
function Shell({ crumbs, wide = false, cta = true, children }: { crumbs: [string, string][]; wide?: boolean; cta?: boolean; children: ReactNode }) {
  return (
    <div className="g">
      <header className="g-head">
        <a href="/" className="g-logo">FDE<span>Learning Platform</span></a>
        <nav aria-label="Main navigation">
          <a href="/what-is-a-forward-deployed-engineer">The role</a>
          <a href="/roadmap">Roadmap</a>
          <a href="/sign-in">Sign in</a>
          <a href={FIRST_LEVEL} className="g-btn">Start free</a>
        </nav>
      </header>
      <main className={wide ? 'g-wide' : undefined}>
        <nav className="g-crumbs" aria-label="Breadcrumb">{crumbs.map(([name, href]) => <span key={href}><a href={href}>{name}</a> / </span>)}</nav>
        {children}
        {cta && (
          <aside className="g-cta">
            <h2>Learn it by doing it. Free.</h2>
            <p>Write real code in your browser and get instant feedback. No videos, no card, and no account to start.</p>
            <a href={FIRST_LEVEL} className="g-btn g-btn-dark">Start the first level</a>
          </aside>
        )}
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

/** The chosen example levels, looked up so the page can never advertise one that does not exist. */
function picksFor(phase: PhaseData) {
  const levels = phaseLevels(phase);
  return PHASE_INFO[phase.id]!.picks.map((title) => {
    const plain = title.replaceAll('’', "'");
    const level = levels.find((item) => item.title === plain);
    if (!level) throw new Error(`Roadmap example "${plain}" is not a level in phase ${phase.id}. Update phase-info.ts.`);
    return { title, minutes: level.minutes };
  });
}

/** Level names with some drama in them, for the moving strip. */
const REEL = /angry|scept|crash|leaked|outage|tampered|bad |worried|vague|goalposts|sceptical|Debug|Drill|Stop |Spot |Fix |Handle a|Win over|Beat |forgotten|legacy|refunds/;

const STARTS = [
  { id: 'new', label: 'I am new to code', skip: '', note: 'Start at the very beginning. Your first level prints your name.', start: 'never' },
  { id: 'dev', label: 'I already write code', skip: '0', note: 'Skip Foundations and start with messy real-world systems. Level 1 shows you how it all works.', start: 'real' },
  { id: 'customer', label: 'I work with customers', skip: '4', note: 'You know the people side. Spend the time on building and shipping.', start: '' },
];

export function RoadmapPage({ phases }: { phases: PhaseData[] }) {
  const total = phases.reduce((sum, phase) => sum + phaseLevels(phase).length, 0);
  const hours = phases.reduce((sum, phase) => sum + phaseHours(phase), 0);
  const weeks = phases.flatMap((phase) => phase.weeks).length;
  return (
    <Shell crumbs={[['Home', '/']]} wide cta={false}>
      <div className="r-hero">
        <div>
          <h1>The Forward Deployed Engineer roadmap. <em>From hello to handover.</em></h1>
          <p className="r-big">Week 1, you print your name. Week {weeks}, you face an angry customer after an outage, and you know what to say.</p>
          <p>{phases.length} phases, {total} hands-on levels, about {hours} hours. All free. New to the role? See <a href="/what-is-a-forward-deployed-engineer">what an FDE does</a>.</p>
        </div>
        <form className="r-plan" id="plan">
          <fieldset>
            <legend>Where are you now?</legend>
            {STARTS.map((start, index) => (
              <label key={start.id}><input type="radio" name="start" value={start.id} data-skip={start.skip} data-note={start.note} data-start={start.start} defaultChecked={index === 0} /><span>{start.label}</span></label>
            ))}
          </fieldset>
          <label className="r-pace" htmlFor="pace">Hours a week <output id="pace-out">5</output></label>
          <input id="pace" type="range" min={2} max={20} defaultValue={5} />
          <div className="r-result" aria-live="polite">
            <p>You could finish the levels by</p>
            <p className="r-date" id="finish">&nbsp;</p>
            <p id="plan-note">{STARTS[0]!.note}</p>
          </div>
          <div className="r-go">
            <a className="g-btn g-btn-dark" id="plan-start" href={FIRST_LEVEL}>Start level 1</a>
            <a id="plan-go" href={`#${phasePath(0).split('/').pop()}`}>Show my path</a>
          </div>
        </form>
      </div>

      <div className="r-reel" aria-hidden="true">
        {[0, 1].map((row) => {
          const titles = phases.flatMap((phase) => phaseLevels(phase)).map((level) => level.title).filter((title) => title.length < 48 && REEL.test(title)).filter((_, index) => index % 2 === row);
          return <div key={row}>{[...titles, ...titles].map((title, index) => <span key={index}>{title}</span>)}</div>;
        })}
      </div>

      <section className="r-mix" aria-labelledby="mix-title">
        <h2 id="mix-title">Where your {hours} hours go</h2>
        <ol>
          {phases.map((phase) => (
            <li key={phase.id} style={{ '--h': phaseHours(phase) } as CSSProperties} data-phase={phase.id}>
              <a href={`#${phasePath(phase.id).split('/').pop()}`}><b>{phaseHours(phase)}h</b><span>{phase.title}</span></a>
            </li>
          ))}
        </ol>
      </section>

      <div className="r-road" id="road">
        {phases.map((phase) => {
          const info = PHASE_INFO[phase.id]!;
          return (
            <section key={phase.id} id={phasePath(phase.id).split('/').pop()} className="r-stop" data-phase={phase.id} data-hours={phaseHours(phase)}>
              <div className="r-side">
                <p className="r-weeks">{weekRange(phase)}</p>
                <h2>{phase.title}</h2>
                <p className="r-facts">{phaseLevels(phase).length} levels, about {phaseHours(phase)} hours</p>
                <p className="r-skip">You can skip this</p>
              </div>
              <div className="r-body">
                <PhaseScene id={phase.id} />
                <p className="r-promise">{info.promise}</p>
                <p>{info.why}</p>
                <h3>Levels you will play</h3>
                <ul className="r-picks">{picksFor(phase).map((level) => <li key={level.title}>{level.title}<span>{level.minutes} min</span></li>)}</ul>
                <ul className="r-tools" aria-label="Tools and skills">{info.tools.map((tool) => <li key={tool}>{tool}</li>)}</ul>
                <p className="r-ship"><span>You finish with</span>{info.ship}</p>
                <details>
                  <summary>Week by week</summary>
                  <ul>{phase.weeks.map((week) => <li key={week.week}><strong>Week {week.week}, {week.title}:</strong> {week.topics.map((topic) => topic.name).join(', ')}</li>)}</ul>
                  <p><a href={phasePath(phase.id)}>See all {phaseLevels(phase).length} levels in {phase.title}</a></p>
                </details>
              </div>
            </section>
          );
        })}
      </div>

      <section className="r-end">
        <h2>Week 1 starts with one line of code.</h2>
        <p>The first level is called “Say my name”. It takes about 3 minutes, and you do not need an account.</p>
        <a href={FIRST_LEVEL} className="g-btn g-btn-dark">Start it now, free</a>
      </section>
    </Shell>
  );
}

export function PhasePage({ phase, phases }: { phase: PhaseData; phases: PhaseData[] }) {
  const previous = phases.find((item) => item.id === phase.id - 1);
  const next = phases.find((item) => item.id === phase.id + 1);
  const info = PHASE_INFO[phase.id]!;
  return (
    <Shell crumbs={[['Home', '/'], ['Roadmap', '/roadmap']]} wide>
      <div className="p-hero">
        <div>
        <h1>{phase.title} for Forward Deployed Engineers</h1>
        <p className="r-big">{info.promise}</p>
        <p>{info.why}</p>
        <p className="r-facts">{weekRange(phase)}, {phaseLevels(phase).length} levels, about {phaseHours(phase)} hours. Phase {phase.id} of the free <a href="/roadmap">FDE roadmap</a>.</p>
        <p className="r-ship"><span>You finish with</span>{info.ship}</p>
        </div>
        <PhaseScene id={phase.id} />
      </div>
      {phase.weeks.map((week) => (
        <section key={week.week} className="p-week">
          <h2><span>Week {week.week}</span>{week.title}</h2>
          <div>
            {week.topics.map((topic) => (
              <div key={topic.name}>
                <h3>{topic.name}</h3>
                <ol className="p-levels">{topic.levels.map((level) => <li key={level.title}><span>{level.title}</span><b>{level.minutes} min</b></li>)}</ol>
              </div>
            ))}
          </div>
        </section>
      ))}
      <nav className="p-nav" aria-label="More phases">
        {previous ? <a href={phasePath(previous.id)}><span>Before this</span>{previous.title}</a> : <a href="/roadmap"><span>See it all</span>Full roadmap</a>}
        {next ? <a href={phasePath(next.id)}><span>After this</span>{next.title}</a> : <a href="/roadmap"><span>See it all</span>Full roadmap</a>}
      </nav>
    </Shell>
  );
}
