import { readFileSync } from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { TOPIC_QUESTIONS } from '../topic-questions';

interface Curriculum {
  phases: { weeks: { modules: string[] }[] }[];
}

const curriculum = yaml.load(
  readFileSync(path.resolve(process.cwd(), '../../content/curriculum.yaml'), 'utf8'),
) as Curriculum;
const slugs = curriculum.phases.flatMap((p) => p.weeks.flatMap((w) => w.modules));
const entries = Object.entries(TOPIC_QUESTIONS);

describe('TOPIC_QUESTIONS', () => {
  it('has exactly one entry per curriculum module', () => {
    expect(slugs.length).toBeGreaterThan(0);
    expect(Object.keys(TOPIC_QUESTIONS).sort()).toEqual([...slugs].sort());
  });

  it('has unique questions', () => {
    expect(new Set(entries.map(([, t]) => t.question)).size).toBe(entries.length);
  });

  it.each(entries)('%s is short and well formed', (_slug, t) => {
    expect(t.question.endsWith('?')).toBe(true);
    expect(t.question.length).toBeLessThan(60);
    const answers = [t.never, t.some, t.real];
    expect(new Set(answers).size).toBe(3);
    for (const answer of answers) {
      expect(answer.trim()).not.toBe('');
      expect(answer.length).toBeLessThan(55);
    }
  });
});
