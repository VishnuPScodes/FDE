import FixIt from '../components/home/FixIt';
import JobStory from '../components/home/JobStory';
import styles from './LandingPage.module.css';

const OUTCOMES = [
  { title: 'A data service, deployed', text: 'Project A. Reconcile messy customer feeds, then put the service live with a pipeline and monitoring.', when: 'Week 9' },
  { title: 'An AI system with proof', text: 'Project B. A document search or agent service, with tests that show how often it is right.', when: 'Week 15' },
  { title: 'A capstone someone uses', text: 'Pick a customer, build for them, measure it and hand it over properly.', when: 'Week 22' },
  { title: 'Answers for the interview', text: 'A case study, a bank of stories and practice for coding, problem breakdown and customer rounds.', when: 'Week 24' },
];

const SHOTS = [
  { src: '/home/lesson.jpg', alt: 'A Python level: a short lesson card on the left and a code editor on the right', title: 'Read a little. Then build.', text: 'Lessons are short cards, one idea each. The editor is right beside them.' },
  { src: '/home/passed.jpg', alt: 'The level passed screen showing XP earned, streak and daily goal', title: 'Know in seconds if it works.', text: 'Every level checks your work straight away, and offers a hint when you are stuck.' },
  { src: '/home/dashboard.jpg', alt: 'The dashboard with the next level, daily goal, rank, streak and badges', title: 'Come back tomorrow.', text: 'Your next level, streak and rank are waiting. A few minutes a day still counts.' },
];

const PHASES = [
  { title: 'Foundations', topics: 'Python, Git, shell, SQL', levels: 43, href: '/roadmap/foundations' },
  { title: 'Backend and data', topics: 'APIs, login, TypeScript, messy data', levels: 60, href: '/roadmap/backend-data-integration' },
  { title: 'Cloud', topics: 'Docker, AWS, Terraform, Kubernetes', levels: 61, href: '/roadmap/cloud-deployment' },
  { title: 'Applied AI', topics: 'LLMs, RAG, evals, agents, MCP', levels: 90, href: '/roadmap/applied-ai-engineering' },
  { title: 'Customer craft', topics: 'Discovery, scoping, writing, demos', levels: 60, href: '/roadmap/customer-craft' },
  { title: 'Capstone', topics: 'Build for a real customer', levels: 45, href: '/roadmap/capstone' },
  { title: 'Interview loop', topics: 'Drills, mocks, story bank', levels: 30, href: '/roadmap/interview-prep' },
];

const FAQ = [
  ['Is it really free?', 'Yes. Every level is free, with no card and no paid tier. The AI levels need an API key from an AI provider, and some providers offer free ones.'],
  ['I am a beginner. Can I do this?', 'Yes. It starts with printing your name in Python. Each topic asks what you have done before and starts you in the right place.'],
  ['I already write code. Will I be bored?', 'You can go straight to any topic. Tell it you have used something in real projects and it skips the lesson and gives you the task.'],
  ['How long does it take?', 'The path is planned over 24 weeks. The levels add up to about 118 hours, or roughly 5 hours a week, plus the time you put into your own projects.'],
  ['Do I need to install anything?', 'No. Python, SQL, a terminal and simulators for Docker, Kubernetes, Terraform and AWS all run in your browser. A laptop works best. Optional real-world levels use your own machine.'],
  ['Will I get a job or a certificate?', 'We do not promise a job, and there is no certificate. You finish with deployed projects and a case study you can show.'],
  ['What do you do with my data?', 'We keep your account details, sign-in device details and progress. You can export or delete them at any time. No ads and no selling data.'],
];

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a href="/" className={styles.logo}>FDE<span>Learning Platform</span></a>
        <nav aria-label="Main navigation">
          <a href="#job">The job</a>
          <a href="#build">What you build</a>
          <a href="/roadmap">Roadmap</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a href="/sign-in" className={styles.cta} id="cta-signin-header">Start free</a>
      </header>

      <main>
        <section className={styles.hero}>
          <h1>Become the <em>Forward Deployed Engineer</em> they send in.</h1>
          <div className={styles.heroFoot}>
            <p>Companies have AI demos. They need people who can make them work inside a real business. Learn that job by doing it, free, in your browser.</p>
            <div className={styles.heroActions}>
              <a href="/sign-in" className={styles.cta} id="cta-signin-hero">Start free</a>
              <a href="#job" className={styles.ghost}>Live a week in the job ↓</a>
            </div>
          </div>
        </section>

        <JobStory />
        <FixIt />

        <section className={styles.after}>
          <p>Refunds used to take <s>4 days</s>.</p>
          <p>Now they take <b>6 minutes</b>.</p>
          <p className={styles.afterNote}>Meera and her company are made up. The work is not: you practise every part of that week here. <a href="/what-is-a-forward-deployed-engineer">More about the role and what it pays</a></p>
        </section>

        <section className={styles.shots} aria-labelledby="shots-title">
          <h2 id="shots-title">No videos.<br />You do the work.</h2>
          {SHOTS.map((shot, index) => (
            <figure key={shot.src} className={styles.shot} style={{ '--i': index } as React.CSSProperties}>
              <figcaption><h3>{shot.title}</h3><p>{shot.text}</p></figcaption>
              <img src={shot.src} alt={shot.alt} width={1600} height={950} loading="lazy" />
            </figure>
          ))}
        </section>

        <section id="build" className={styles.build} aria-labelledby="build-title">
          <h2 id="build-title">Finish with proof, not a playlist.</h2>
          <div className={styles.outcomes}>
            {OUTCOMES.map((item) => <article key={item.title}><p>{item.when}</p><h3>{item.title}</h3><p>{item.text}</p></article>)}
          </div>
        </section>

        <section id="curriculum" className={styles.path} aria-labelledby="path-title">
          <h2 id="path-title">389 levels.<br />7 phases. ₹0.</h2>
          <ol>
            {PHASES.map((phase) => (
              <li key={phase.title}><a href={phase.href}><strong>{phase.title}</strong><span>{phase.topics}</span><b>{phase.levels} levels</b></a></li>
            ))}
          </ol>
        </section>

        <section id="faq" className={styles.faq} aria-labelledby="faq-title">
          <h2 id="faq-title">Fair questions</h2>
          <div>{FAQ.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
        </section>

        <section className={styles.final}>
          <h2>Someone out there is still waiting 4 days.</h2>
          <a href="/sign-in" className={styles.cta} id="cta-signin-footer">Start your first level</a>
          <p>Free account. No card. The first level takes about 3 minutes.</p>
        </section>
      </main>

      <footer className={styles.footer}>
        <p>© 2026 FDE Learning Platform. Built in India.</p>
        <nav aria-label="Footer navigation">
          <a href="/what-is-a-forward-deployed-engineer">What is an FDE?</a>
          <a href="/roadmap">Full roadmap</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="mailto:psvishnu131@gmail.com">Contact</a>
        </nav>
      </footer>

      <div className={styles.bar}><span><b>₹0</b> Full course, all practice</span><a href="/sign-in" className={styles.cta}>Start free</a></div>
    </div>
  );
}
