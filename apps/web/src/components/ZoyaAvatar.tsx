export type ZoyaMood = 'hello' | 'thinking' | 'oops' | 'celebrating';

const INK = '#2a1a14';
const SKIN = '#c98a5e';
const HAIR = '#1b1413';

const FACES = {
  hello: (
    <>
      <path d="M41 45q4-3 8-1M63 44q4-2 8 1" />
      <circle cx="46" cy="53" r="2.6" fill={INK} stroke="none" /><circle cx="67" cy="53" r="2.6" fill={INK} stroke="none" />
      <path d="M47 65q9.500 8 19 0" />
    </>
  ),
  thinking: (
    <>
      <path d="M41 46q4-2 8 0M63 41q5-3 9 1" />
      <circle cx="48" cy="51.500" r="2.600" fill={INK} stroke="none" /><circle cx="69" cy="51.500" r="2.600" fill={INK} stroke="none" />
      <path d="M51 66q6 3 12-2" />
    </>
  ),
  oops: (
    <>
      <path d="M40 47l8-4M73 47l-8-4" />
      <circle cx="46" cy="53" r="2.600" fill={INK} stroke="none" /><circle cx="67" cy="53" r="2.600" fill={INK} stroke="none" />
      <path d="M46 67q3-4 6 0t6 0 6 0" />
    </>
  ),
  celebrating: (
    <>
      <path d="M41 42q4-4 8-1M63 41q4-3 8 1" />
      <path d="M42 54q4-6 8 0M63 54q4-6 8 0" />
      <path d="M46 62h21q-1 11-10.500 11T46 62z" fill="#fff" />
    </>
  ),
};

/** Zoya, the course's guide. Decorative: whatever she says is always written beside her. */
export default function ZoyaAvatar({ mood = 'hello', size = 56 }: { mood?: ZoyaMood; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 112 112" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
      <defs><clipPath id="zoya-clip"><circle cx="56" cy="56" r="56" /></clipPath></defs>
      <g clipPath="url(#zoya-clip)">
        <rect width="112" height="112" fill="#c9f73a" />
        {/* hair behind */}
        <path d="M56 13c-24 0-35 17-34 39 1 14-3 25-8 32 9 5 20 6 29 3h27c9 3 20 2 29-3-6-7-9-18-8-32 1-22-11-39-35-39z" fill={HAIR} />
        {/* neck and hoodie */}
        <path d="M47 74h19v16H47z" fill="#b87a50" />
        <path d="M12 116c1-19 15-27 33-29 5 7 18 7 23 0 18 2 32 10 33 29z" fill="#11140a" />
        <path d="M44 87c4 9 21 9 25 0" fill="none" stroke="#c9f73a" strokeWidth="3" strokeLinecap="round" />
        {/* face */}
        <ellipse cx="56.500" cy="54" rx="22.500" ry="26" fill={SKIN} />
        <path d="M33 47c1-14 10-22 25-22 13 0 21 8 22 21-9-1-15-6-18-11-6 6-17 11-29 12z" fill={HAIR} />
        <circle cx="33.500" cy="68" r="3" fill="#fff" /><circle cx="79.500" cy="68" r="3" fill="#fff" />
        <g fill="none" stroke={INK} strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round">
          {FACES[mood]}
          <path d="M57 55q2 4-1 5.500" strokeWidth="2" />
        </g>
        {mood === 'hello' && <path d="M92 84l4-14m-1 12l8-11m-6 14l10-7" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />}
        {mood === 'thinking' && <path d="M66 92q3-12 2-17" stroke={SKIN} strokeWidth="8" strokeLinecap="round" fill="none" />}
        {mood === 'celebrating' && <path d="M13 92l6-20M99 92l-6-20" stroke={SKIN} strokeWidth="8" strokeLinecap="round" />}
      </g>
    </svg>
  );
}
