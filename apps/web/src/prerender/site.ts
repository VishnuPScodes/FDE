export const PHASE_SLUGS = ['foundations', 'backend-data-integration', 'cloud-deployment', 'applied-ai-engineering', 'customer-craft', 'capstone', 'interview-prep'];

export interface PhaseData {
  id: number;
  title: string;
  weeks: { week: number; title: string; topics: { name: string; levels: { title: string; minutes: number }[] }[] }[];
}

export const phasePath = (id: number) => `/roadmap/${PHASE_SLUGS[id] ?? `phase-${id}`}`;
export const phaseLevels = (phase: PhaseData) => phase.weeks.flatMap((week) => week.topics.flatMap((topic) => topic.levels));
export const weekRange = (phase: PhaseData) => `Weeks ${phase.weeks[0]!.week}–${phase.weeks[phase.weeks.length - 1]!.week}`;
export const phaseHours = (phase: PhaseData) => Math.round(phaseLevels(phase).reduce((sum, level) => sum + level.minutes, 0) / 60);
