import type { ReactNode } from 'react';
import ZoyaAvatar from '../components/ZoyaAvatar';
import type { ZoyaMood } from '../components/ZoyaAvatar';

/** Cartoon cast for the public guides. All made up; each one is a job, not a person. */
export type Who = 'zoya' | 'kabir' | 'mehta' | 'sid' | 'dev';

const INK = '#2a1a14';
const NAMES: Record<Who, string> = {
  zoya: 'Zoya, FDE',
  kabir: 'Kabir, candidate',
  mehta: 'Mr. Mehta, angry CFO',
  sid: 'Sid, solutions engineer',
  dev: 'Dev, software engineer',
};

const ART: Record<Exclude<Who, 'zoya'>, ReactNode> = {
  // Hair standing on end, saucer eyes, sweat.
  kabir: (
    <>
      <rect width="112" height="112" fill="#8fd3ff" />
      <path d="M10 116c2-20 18-27 46-27s44 7 46 27z" fill="#f4f5ee" /><path d="M50 88h12l-3 26h-6z" fill="#d94f4f" />
      <path d="M48 76h17v16H48z" fill="#a8714a" />
      <path d="M30 44L22 22l14 8 2-18 12 13 8-19 7 18 13-13 1 18 14-7-9 23z" fill="#1b1413" />
      <ellipse cx="56" cy="55" rx="25" ry="28" fill="#bd8258" />
      <g fill="#fff" stroke={INK} strokeWidth="2.4"><circle cx="46" cy="52" r="10" /><circle cx="68" cy="52" r="10" /></g>
      <circle cx="47" cy="53" r="2.6" fill={INK} /><circle cx="67" cy="53" r="2.6" fill={INK} />
      <path d="M42 72q3-5 7 0t7 0 7 0 7 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M88 34q8 11 0 15-8-4 0-15zM20 58q6 9 0 12-6-3 0-12z" fill="#2f8fd8" />
    </>
  ),
  // Mostly eyebrows and moustache, with steam.
  mehta: (
    <>
      <rect width="112" height="112" fill="#ff9d73" />
      <path d="M4 116c2-24 20-30 52-30s50 6 52 30z" fill="#23283a" /><path d="M42 86l14 14 14-14 4 6-18 24-18-24z" fill="#fff" /><path d="M52 98h9l3 18H49z" fill="#8a1f2b" />
      <ellipse cx="56" cy="54" rx="32" ry="34" fill="#e0785a" />
      <path d="M24 50q-5-16 4-24-1 12 3 22zM88 50q5-16-4-24 1 12-3 22z" fill="#5b5552" />
      <path d="M48 27q8-6 17 0" fill="none" stroke="#b9543a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M30 40l21 9-2 7-21-9zM82 40l-21 9 2 7 21-9z" fill="#3b3432" />
      <circle cx="44" cy="58" r="3" fill={INK} /><circle cx="68" cy="58" r="3" fill={INK} />
      <path d="M50 58q6-5 12 0 4 9-6 9t-6-9z" fill="#c9563c" />
      <path d="M56 67c-9-4-22 0-26 9 9 4 19 3 26-3 7 6 17 7 26 3-4-9-17-13-26-9z" fill="#3b3432" />
      <path d="M48 82q8-5 16 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"><path d="M18 40q-8-4-4-11t-4-12M94 40q8-4 4-11t4-12" /></g>
    </>
  ),
  // More teeth than face.
  sid: (
    <>
      <rect width="112" height="112" fill="#ffd44d" />
      <path d="M8 116c2-22 18-29 48-29s46 7 48 29z" fill="#3c4bd8" /><path d="M44 87l12 11 12-11 3 6-15 20-15-20z" fill="#fff" />
      <path d="M48 76h17v14H48z" fill="#8f5a3a" />
      <path d="M52 28c18 0 29 12 29 30S69 88 56 88 30 76 30 58s8-30 22-30z" fill="#a66d48" />
      <path d="M28 48c-2-22 14-34 34-31 16 2 24 14 20 32-5-10-14-14-25-13-13 0-22 3-29 12z" fill="#15100f" />
      <path d="M39 30q14-9 30-3" fill="none" stroke="#5a504c" strokeWidth="3" strokeLinecap="round" />
      <path d="M37 49q7-7 14-1M62 48q7-6 14 1" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <circle cx="45" cy="54" r="2.8" fill={INK} /><path d="M64 55q5 4 10 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M34 64h45q-2 19-22 19T34 64z" fill="#fff" stroke={INK} strokeWidth="2.4" /><path d="M35 72h43M46 64v17M57 64v19M68 64v17" stroke="#cfd2c6" strokeWidth="1.6" />
      <path d="M88 62l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff" />
    </>
  ),
  // Headphones, eye bags, coffee.
  dev: (
    <>
      <rect width="112" height="112" fill="#c5b3ff" />
      <path d="M8 116c2-22 18-29 48-29s46 7 48 29z" fill="#3a3f36" /><path d="M42 88q14 12 28 0" fill="none" stroke="#5b6255" strokeWidth="5" />
      <ellipse cx="56" cy="56" rx="25" ry="29" fill="#d6a077" />
      <path d="M30 52c-3-24 10-34 27-34 18 0 29 11 25 34-3-7-6-11-9-13l-6 5-7-6-8 6-8-6c-6 3-11 7-14 14z" fill="#33231c" />
      <path d="M26 56c-3-52 63-52 60 0" fill="none" stroke="#11140a" strokeWidth="6" /><rect x="19" y="48" width="13" height="23" rx="6" fill="#c9f73a" /><rect x="80" y="48" width="13" height="23" rx="6" fill="#c9f73a" />
      <path d="M40 54h12M61 54h12" stroke={INK} strokeWidth="3" strokeLinecap="round" /><circle cx="46" cy="57" r="2.4" fill={INK} /><circle cx="67" cy="57" r="2.4" fill={INK} />
      <path d="M40 63q6 5 12 0M61 63q6 5 12 0" fill="none" stroke="#9c6a80" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M50 75h13" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M78 88h20l-3 24H81z" fill="#fff" /><path d="M98 93q9 1 6 9t-8 4" fill="none" stroke="#fff" strokeWidth="4" /><path d="M84 83q-3-4 0-8t0-7M92 83q-3-4 0-8t0-7" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
};

/** Decorative: the name and the words are always written beside the picture. */
export function Face({ who, mood = 'hello', size = 88 }: { who: Who; mood?: ZoyaMood; size?: number }) {
  if (who === 'zoya') return <ZoyaAvatar mood={mood} size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 112 112" aria-hidden="true" focusable="false" style={{ flexShrink: 0, borderRadius: '50%' }}>{ART[who]}</svg>
  );
}

export interface Line { who: Who; says: string; mood?: ZoyaMood }

/** A comic strip: who speaks, and what they say. A real list of lines, so it also works read aloud. */
export function Strip({ title, lines }: { title: string; lines: Line[] }) {
  return (
    <figure className="c-strip">
      <figcaption>{title}</figcaption>
      <ol>
        {lines.map((line, index) => (
          <li key={index} className={`c-${line.who}`}>
            <p className="c-bubble">{line.says}</p>
            <div><Face who={line.who} mood={line.mood} /><span>{NAMES[line.who]}</span></div>
          </li>
        ))}
      </ol>
    </figure>
  );
}
