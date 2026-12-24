import { useState } from 'react';
import styles from './FixIt.module.css';

const ERROR = "TypeError: '>' not supported between instances of 'int' and 'str'";
const FIXES = [
  { code: '> "10,000"', output: ERROR, tip: 'Still text. Python will not compare a number with text, however you write it.' },
  { code: '== 10000', output: 'needs_review(₹12,500) → False   expected True', tip: 'No crash, but only an order of exactly ₹10,000 gets reviewed now. Bigger ones slip through.' },
  { code: '> 10000', output: 'needs_review(₹12,500) → True\nneeds_review(₹900) → False', tip: '' },
];
const ANSWER = 2;

/** A one-tap taste of a level: pick the fix, see what it does. */
export default function FixIt() {
  const [picked, setPicked] = useState<number | null>(null);
  const fix = picked === null ? null : FIXES[picked]!;
  const solved = picked === ANSWER;

  return (
    <section id="fix" className={styles.wrap} aria-labelledby="fix-title">
      <div className={styles.head}>
        <h2 id="fix-title">Your turn.<br />Fix it.</h2>
        <p>Orders above ₹10,000 need a human to review them. One line is wrong. No sign-up, just tap.</p>
      </div>
      <div className={styles.card}>
        <pre><code>{'def needs_review(order):\n    return order["amount"] '}<mark className={solved ? styles.good : ''}>{fix ? fix.code : '> "10000"'}</mark></code></pre>
        <div className={styles.options} role="group" aria-label="Choose a fix">
          {FIXES.map((item, index) => (
            <button key={item.code} type="button" aria-pressed={picked === index} disabled={solved} onClick={() => setPicked(index)}>{item.code}</button>
          ))}
        </div>
        <div className={styles.result} aria-live="polite">
          {!fix && <p className={styles.idle}>refunds.py is failing. Pick a fix to run it.</p>}
          {fix && <pre className={solved ? styles.pass : styles.fail}>{fix.output}</pre>}
          {fix && !solved && <p>{fix.tip}</p>}
          {solved && (
            <div className={styles.win}>
              <p><strong>Refunds are moving again.</strong> You read an error, found the cause and fixed it. That is how every level works.</p>
              <a href="/sign-in">Do the real thing, free</a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
