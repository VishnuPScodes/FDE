export const PHASE_STYLE: Record<number, { icon: string; color: string }> = {
  0: { icon: '⚡', color: '#93b81c' },
  1: { icon: '🔌', color: '#a855f7' },
  2: { icon: '☁️', color: '#06b6d4' },
  3: { icon: '🤖', color: '#22c55e' },
  4: { icon: '🤝', color: '#f59e0b' },
  5: { icon: '🚀', color: '#ef4444' },
  6: { icon: '🎯', color: '#ec4899' },
};

export function phaseStyle(id: number): { icon: string; color: string } {
  return PHASE_STYLE[id] ?? { icon: '📘', color: '#93b81c' };
}
