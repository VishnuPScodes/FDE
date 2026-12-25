import type { ReactNode } from 'react';
import styles from './JobStory.module.css';

interface Moment { time: string; title: string; text: string; phase: { label: string; href: string }; stage: ReactNode }

const DEPLOY = ['$ docker build -t refunds:1.0 .', '✓ image built', '$ terraform apply', '✓ 4 resources created', '$ kubectl rollout status deploy/refunds', '✓ successfully rolled out'];

const MOMENTS: Moment[] = [
  {
    time: 'Monday', title: 'A customer is stuck.', text: 'No ticket. No spec. Just a problem and a person who needs it gone. This is where your job starts.',
    phase: { label: 'Customer craft', href: '/roadmap/customer-craft' },
    stage: (
      <>
        <p className={styles.who}>Meera, Head of Operations</p>
        <p className={styles.bubble}>Refunds take us 4 days. Customers are furious.</p>
        <p className={styles.bubble}>The data is in 2 Excel sheets and a WhatsApp group.</p>
        <p className={`${styles.bubble} ${styles.mine}`}>Can I sit with your team tomorrow?</p>
      </>
    ),
  },
  {
    time: 'Wednesday', title: 'You build it, then prove it.', text: 'You join up the messy data. An AI agent drafts each decision, and you test it before anyone trusts it.',
    phase: { label: 'Applied AI', href: '/roadmap/applied-ai-engineering' },
    stage: (
      <div className={styles.agent}>
        <p><span>Refund request</span>Blender arrived broken, order #1042</p>
        <p><span>Agent</span>Approve ₹2,499. Returns policy, section 3.</p>
        <p className={styles.score}><span>Test cases</span>47 of 50 correct. 3 sent to a human.</p>
      </div>
    ),
  },
  {
    time: 'Friday', title: 'You ship it.', text: 'Into their cloud, behind their login, with monitoring on. Real people start using it.',
    phase: { label: 'Cloud and deployment', href: '/roadmap/cloud-deployment' },
    stage: <pre className={styles.code}>{DEPLOY.map((line) => <code key={line} className={line.startsWith('✓') ? styles.ok : ''}>{line}</code>)}</pre>,
  },
];

/** A week in the job, in three moments. */
export default function JobStory() {
  return (
    <section id="job" className={styles.job} aria-labelledby="job-title">
      <h2 id="job-title">A week in the job</h2>
      <ol className={styles.moments}>
        {MOMENTS.map((moment) => (
          <li key={moment.title}>
            <div className={styles.stage} aria-hidden="true">{moment.stage}</div>
            <p className={styles.time}>{moment.time}</p>
            <h3>{moment.title}</h3>
            <p>{moment.text}</p>
            <a href={moment.phase.href}>{moment.phase.label}</a>
          </li>
        ))}
      </ol>
      <p className={styles.after}>Refunds used to take <s>4 days</s>. Now they take <b>6 minutes</b>.</p>
      <p className={styles.note}>Meera and her company are made up. The work is not: you practise every part of that week here. <a href="/what-is-a-forward-deployed-engineer">More about the role and what it pays</a></p>
    </section>
  );
}
