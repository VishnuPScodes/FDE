import { useParams, Link } from 'react-router-dom';
import LevelPlayer from '../components/level/LevelPlayer';
import PlayerFrame from '../components/level/PlayerFrame';
import { StageProvider } from '../components/level/stage';
import { useAuth } from '../contexts/AuthContext';
import { useCourse } from '../hooks/useCourse';
import { useLevelContent } from '../hooks/useLevelContent';
import styles from './LevelPage.module.css';

/** Loads a level, then hands it to the player. */
export default function LevelPage() {
  const { levelId } = useParams<{ levelId: string }>();
  const { user } = useAuth();
  const { content, error: levelError } = useLevelContent(levelId);
  const { curriculum, levels, error: courseError } = useCourse();
  const error = levelError || courseError;

  if (error) {
    return (
      <PlayerFrame closeTo="/learn" closeLabel="Back to the course">
        <div className={styles.message}>
          <h1>This level did not load</h1>
          <p>{error}</p>
          <Link className="btn btn-primary" to="/learn">Back to the course</Link>
        </div>
      </PlayerFrame>
    );
  }
  // The course says what comes next and what is locked, so wait for it: opening in one step and jumping to another is worse.
  if (!content || !curriculum || !levels.length) {
    return <PlayerFrame closeTo="/learn" closeLabel="Back to the course"><div className={styles.message} role="status" aria-label="Loading level"><i className={styles.spinner} /></div></PlayerFrame>;
  }
  // A new account in this tab starts afresh too, or the last person's files would be saved over theirs.
  return <StageProvider key={`${user?.id ?? 'guest'}:${content.level.id}`}><LevelPlayer content={content} curriculum={curriculum} levels={levels} /></StageProvider>;
}
