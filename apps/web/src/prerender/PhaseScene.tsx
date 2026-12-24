import type { CSSProperties, ReactNode } from 'react';

const at = (index: number) => ({ '--i': index }) as CSSProperties;
const Lines = ({ lines }: { lines: [string, string?][] }) => (
  <pre>{lines.map(([text, tone], index) => <code key={index} className={tone} style={at(index)}>{text}</code>)}</pre>
);
const Chat = ({ who, says }: { who: string; says: [string, boolean?][] }) => (
  <div className="s-chat"><p className="s-who">{who}</p>{says.map(([text, mine], index) => <p key={text} className={mine ? 's-me' : 's-them'} style={at(index)}>{text}</p>)}</div>
);

/** One small animated picture per phase. Decorative: the text beside it says the same thing. */
const SCENES: ReactNode[] = [
  <Lines key="0" lines={[['>>> name = "Asha"'], ['>>> print(f"Hello, {name}")'], ['Hello, Asha', 's-ok'], ['>>> # two weeks later', 's-dim'], ['SELECT state, SUM(amount)'], ['FROM orders GROUP BY state;'], ['28 rows. The boss is impressed.', 's-ok']]} />,
  <div key="1" className="s-merge">
    {['orders.xlsx', 'returns_FINAL_v3.xlsx', 'old SOAP API', 'statement.pdf'].map((name, index) => <p key={name} style={at(index)}>{name}</p>)}
    <p className="s-result" style={at(5)}>customers.csv<span>one clean feed, 0 duplicates</span></p>
  </div>,
  <Lines key="2" lines={[['$ docker build -t etl:1.0 .'], ['image built', 's-ok'], ['$ kubectl rollout status deploy/etl'], ['CrashLoopBackOff', 's-bad'], ['$ kubectl logs deploy/etl'], ['KeyError: DATABASE_URL', 's-bad'], ['$ kubectl apply -f configmap.yaml'], ['successfully rolled out', 's-ok']]} />,
  <div key="3" className="s-evals">
    <div>{Array.from({ length: 50 }, (_, index) => <i key={index} className={[11, 28, 42].includes(index) ? 's-miss' : ''} style={at(index / 7)} />)}</div>
    <p style={at(8)}><b>47 of 50</b> answers correct. Now you can say it works.</p>
  </div>,
  <Chat key="4" who="CFO, arms folded" says={[['Why should I pay for this?'], ['What does a missed appointment cost you today?', true], ['About ₹800. We lose 40 a week.'], ['Then let’s start there.', true]]} />,
  <div key="5" className="s-list">
    {['Deployed to a live URL', 'Used by real people', 'Impact measured', 'Handed over to the team'].map((name, index) => <p key={name} style={at(index * 1.5)}><b>✓</b>{name}</p>)}
  </div>,
  <Chat key="6" who="Mock round 4: lab owner, after an outage" says={[['We lost a whole morning of reports!'], ['You did, and that is on us. Here is what happened.', true], ['And next time?'], ['There’s an alert now. Let me show you.', true]]} />,
];

export default function PhaseScene({ id }: { id: number }) {
  return <div className="s-scene" aria-hidden="true">{SCENES[id]}</div>;
}
