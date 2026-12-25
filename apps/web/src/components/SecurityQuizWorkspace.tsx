import { plainString } from '../lib/plain-string';
import { useState } from 'react';
import type { Check } from '@fde/content-schema';
import { useAuth } from '../contexts/AuthContext';
import { useLevelSubmission } from '../hooks/useLevelSubmission';
import type { LevelMeta } from '../lib/content-loader';
import InlineCode from './level/InlineCode';
import { useWorkspaceStage } from './level/stage';
import styles from './SecurityQuizWorkspace.module.css';
import ResettableWorkspace from './ResettableWorkspace';

interface SecurityQuizWorkspaceProps { level: LevelMeta; hintsUsed: number; onPassed: () => void }

const answersKey = (userId: string | undefined, levelId: string) => `fde-quiz:${userId ?? 'guest'}:${levelId}`;

function readAnswers(key: string): Record<number, string> {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<number, string>; } catch { return {}; }
}

function SecurityQuizWorkspaceInner({ level, hintsUsed, onPassed }: SecurityQuizWorkspaceProps) {
  const { user } = useAuth();
  const key = answersKey(user?.id, level.id);
  const [answers, setAnswers] = useState(() => readAnswers(key));
  /** Whether each submitted answer was right; gone once that answer changes. */
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const { submit, status, results, passStats } = useLevelSubmission({ levelId: level.id, hintsUsed, onPassed });
  const many = level.checks.length > 1;

  const choose = (index: number, option: string) => {
    const next = { ...answers, [index]: option };
    setAnswers(next);
    setMarks(({ [index]: _, ...rest }) => rest);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage blocked */ }
  };

  const grade = () => {
    const graded = level.checks.map((check: Check, index) => {
      const passed = answers[index] === plainString(check.expected ?? '');
      // The right answer stays out of the results, or the details would give it away.
      return { kind: 'multiple_choice', label: plainString(check.label ?? check.question ?? 'Question'), passed, expected: '', actual: '', feedback: passed ? undefined : many ? `Have another look at question ${index + 1}. What could go wrong with that choice?` : 'What could go wrong with that choice? Have another look.' };
    });
    setMarks(Object.fromEntries(graded.map((result, index) => [index, result.passed])));
    return submit(graded);
  };

  const answered = level.checks.every((_, index) => answers[index] !== undefined);
  useWorkspaceStage({ label: 'Check', run: grade, disabled: !answered, results, stats: passStats, status });

  return (
    <section className={styles.workspace} aria-label="Questions">
      {level.checks.map((check: Check, index) => {
        const mark = marks[index];
        return (
          <fieldset className={styles.question} key={`${check.label}-${index}`}>
            <legend>{many && `${index + 1}. `}<InlineCode text={plainString(check.question ?? check.label ?? `Question ${index + 1}`)} /></legend>
            {(Array.isArray(check.options) ? check.options.map(String) : []).map((option) => {
              const chosen = answers[index] === option;
              return (
                <label key={option} className={chosen && mark !== undefined ? (mark ? styles.right : styles.wrong) : undefined}>
                  <input type="radio" name={`question-${index}`} value={option} checked={chosen} onChange={() => choose(index, option)} />
                  <span><InlineCode text={option} /></span>
                  {chosen && mark !== undefined && <strong>{mark ? 'Right' : 'Not this one'}</strong>}
                </label>
              );
            })}
          </fieldset>
        );
      })}
    </section>
  );
}

export default function SecurityQuizWorkspace(props: SecurityQuizWorkspaceProps) {
  const { user } = useAuth();
  return (
    <ResettableWorkspace clear={() => { try { localStorage.removeItem(answersKey(user?.id, props.level.id)); } catch { /* storage blocked */ } return Promise.resolve(); }}>
      <SecurityQuizWorkspaceInner {...props} />
    </ResettableWorkspace>
  );
}
