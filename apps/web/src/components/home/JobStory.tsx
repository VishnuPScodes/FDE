import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import styles from './JobStory.module.css';

interface Scene { time: string; title: string; text: string; phase: { label: string; href: string }; stage: ReactNode }

/** Reveals children one after another as the scene scrolls (see --p in the stylesheet). */
const step = (index: number, of: number): CSSProperties => ({ '--at': index / (of + 1), '--n': of + 1 }) as CSSProperties;

const CODE = [
  'orders  = read_sheet("orders.xlsx")',
  'returns = read_sheet("returns_FINAL_v3.xlsx")',
  'chats   = parse_whatsapp("export.txt")',
  '',
  'refunds = (',
  '    returns',
  '    .merge(orders, on="order_id")',
  '    .merge(chats, on="phone")',
  ')',
  'print(len(refunds), "refunds in one place")',
];
const DEPLOY = ['$ docker build -t refunds:1.0 .', '✓ image built', '$ terraform apply', '✓ 4 resources created', '$ kubectl rollout status deploy/refunds', '✓ successfully rolled out'];

const SCENES: Scene[] = [
  {
    time: 'Monday, 9:12 AM', title: 'A customer is stuck.', text: 'No ticket. No spec. Just a problem and a person who needs it gone. This is where your job starts.',
    phase: { label: 'Phase 4: Customer craft', href: '/roadmap/customer-craft' },
    stage: (
      <div className={styles.chat}>
        <p className={styles.who}>Meera, Head of Operations</p>
        <p className={styles.bubble} style={step(0, 3)}>Refunds take us 4 days. Customers are furious.</p>
        <p className={styles.bubble} style={step(1, 3)}>The data is in 2 Excel sheets and a WhatsApp group 😅</p>
        <p className={`${styles.bubble} ${styles.mine}`} style={step(2, 3)}>Can I sit with your team tomorrow?</p>
      </div>
    ),
  },
  {
    time: 'Tuesday', title: 'You find the real problem.', text: 'They asked for a dashboard. You watch them work and see that the delay is one manual check.',
    phase: { label: 'Phase 4: Customer craft', href: '/roadmap/customer-craft' },
    stage: (
      <ol className={styles.flow}>
        {[['Return requested', '5 min'], ['Someone checks 3 places by hand', '3 days'], ['Manager approves', '1 day'], ['Money sent', '10 min']].map(([name, time], index) => (
          <li key={name} style={step(index, 4)} className={index === 1 ? styles.hot : ''}><span>{name}</span><b>{time}</b></li>
        ))}
      </ol>
    ),
  },
  {
    time: 'Wednesday', title: 'You connect the mess.', text: 'Two spreadsheets, one chat export, zero documentation. Python and SQL turn it into one clean table.',
    phase: { label: 'Phases 0 and 1: Python, SQL, APIs', href: '/roadmap/backend-data-integration' },
    stage: <pre className={styles.code}>{CODE.map((line, index) => <code key={index} style={step(index, CODE.length)}>{line || ' '}</code>)}</pre>,
  },
  {
    time: 'Thursday', title: 'You add AI, then prove it.', text: 'An agent reads the returns policy and drafts each decision. You test it on 50 past cases before anyone trusts it.',
    phase: { label: 'Phase 3: Applied AI', href: '/roadmap/applied-ai-engineering' },
    stage: (
      <div className={styles.agent}>
        <p style={step(0, 4)}><span>Refund request</span>Blender arrived broken, order #1042</p>
        <p style={step(1, 4)}><span>Agent</span>Approve ₹2,499. Damaged on arrival, within 7 days.</p>
        <p style={step(2, 4)}><span>Source</span>Returns policy, section 3</p>
        <p style={step(3, 4)} className={styles.score}><span>Test cases</span>47 of 50 correct. 3 sent to a human.</p>
      </div>
    ),
  },
  {
    time: 'Friday, 5:40 PM', title: 'You ship it.', text: 'Into their cloud, behind their login, with monitoring on. Real people start using it.',
    phase: { label: 'Phase 2: Cloud and deployment', href: '/roadmap/cloud-deployment' },
    stage: <pre className={styles.code}>{DEPLOY.map((line, index) => <code key={line} className={line.startsWith('✓') ? styles.ok : ''} style={step(index, DEPLOY.length)}>{line}</code>)}</pre>,
  },
  {
    time: 'Saturday, 2:14 AM', title: 'It breaks.', text: 'Your phone buzzes. Refunds have stopped, and you own this one.',
    phase: { label: 'Phase 2: Observability', href: '/roadmap/cloud-deployment' },
    stage: (
      <div className={styles.alert}>
        <p className={styles.alertHead}>🔴 refunds: 38% of requests failing</p>
        <pre className={styles.code}><code style={step(0, 3)}>File "refunds.py", line 12, in needs_review</code><code style={step(1, 3)}>{'  return order["amount"] > "10000"'}</code><code style={step(2, 3)} className={styles.bad}>{"TypeError: '>' not supported between instances of 'int' and 'str'"}</code></pre>
      </div>
    ),
  },
];

/** A week in the job, played out scene by scene as the visitor scrolls. */
export default function JobStory() {
  const trackRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const track = trackRef.current;
      if (!track) return;
      const { top, height } = track.getBoundingClientRect();
      const progress = Math.min(0.9999, Math.max(0, -top / Math.max(1, height - window.innerHeight)));
      const position = progress * SCENES.length;
      setActive(Math.floor(position));
      // Finish each reveal a little before the scene changes.
      track.style.setProperty('--p', String(Math.min(1, (position % 1) * 1.35 + 0.12)));
      track.style.setProperty('--total', String(progress));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const start = track.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: start + ((index + 0.5) / SCENES.length) * (track.offsetHeight - window.innerHeight) });
  };

  return (
    <section id="job" ref={trackRef} className={styles.track} style={{ '--scenes': SCENES.length } as CSSProperties} aria-label="A week as a Forward Deployed Engineer">
      <div className={styles.sticky}>
        <div className={styles.inner}>
          <ol className={styles.captions}>
            {SCENES.map((scene, index) => (
              <li key={scene.title} className={index === active ? styles.on : ''}>
                <p className={styles.time}>{scene.time}</p>
                <h2>{scene.title}</h2>
                <p>{scene.text}</p>
                <a href={scene.phase.href} tabIndex={index === active ? undefined : -1}>{scene.phase.label}</a>
              </li>
            ))}
          </ol>
          <div className={styles.stage} aria-hidden="true">
            {SCENES.map((scene, index) => <div key={scene.title} className={`${styles.scene} ${index === active ? styles.on : ''} ${index < active ? styles.past : ''}`}>{scene.stage}</div>)}
          </div>
        </div>
        <div className={styles.dots}>
          {SCENES.map((scene, index) => <button key={scene.title} type="button" aria-label={`Go to: ${scene.title}`} aria-current={index === active ? 'step' : undefined} onClick={() => goTo(index)} />)}
        </div>
      </div>
    </section>
  );
}
