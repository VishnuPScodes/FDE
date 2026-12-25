import type { ReactNode } from 'react';

/** Open to guests, so start links need no account. */
export const FIRST_LEVEL = '/level/p0-w01-py-001';

/** Public, script-free pages written to HTML at build time by scripts/prerender.mjs. */
export function Shell({ crumbs, wide = false, cta = true, children }: { crumbs: [string, string][]; wide?: boolean; cta?: boolean; children: ReactNode }) {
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
        <a href="/">Home</a><a href="/what-is-a-forward-deployed-engineer">What is an FDE?</a><a href="/roadmap">Roadmap</a><a href="/forward-deployed-engineer-interview-questions">Interview questions</a><a href="/forward-deployed-engineer-vs-solutions-engineer">FDE vs solutions engineer</a><a href="/forward-deployed-engineer-projects">Projects</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a>
      </footer>
    </div>
  );
}
