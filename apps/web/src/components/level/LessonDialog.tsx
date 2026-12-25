import { useEffect, useRef } from 'react';
import LessonRenderer from '../LessonRenderer';
import styles from './LessonDialog.module.css';

/** The whole lesson, over the task. The workspace stays as it is underneath. */
export default function LessonDialog({ title, markdown, onClose }: { title: string; markdown: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal(); }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-label={`Lesson: ${title}`} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={styles.head}><strong>Lesson</strong><button type="button" className="btn btn-primary btn-sm" onClick={() => dialog.current?.close()}>Back to the task</button></div>
      <div className={styles.body} tabIndex={0} role="region" aria-label="Lesson text"><LessonRenderer markdown={markdown} /></div>
    </dialog>
  );
}
