import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { toLessonCards } from '../lesson-cards';

const words = (count: number, word = 'word') => Array.from({ length: count }, () => word).join(' ');

describe('toLessonCards', () => {
  it('makes one card per section and drops frontmatter', () => {
    expect(toLessonCards('---\ntitle: x\n---\n\n## One\n\nHello\n\n## Two `x`\n\nBye')).toEqual([
      { title: 'One', markdown: 'Hello' },
      { title: 'Two x', markdown: 'Bye' },
    ]);
  });

  it('continues a long section on another card, keeping sub-headings with their text', () => {
    const cards = toLessonCards(`## Long\n\n${words(40, 'a')}\n\n### Sub\n\n${words(40, 'b')}`);
    expect(cards.map((card) => card.title)).toEqual(['Long', 'Long']);
    expect(cards[1]!.markdown.startsWith('### Sub')).toBe(true);
  });

  it('keeps code with the text before it and never splits it', () => {
    const code = '```bash\n## not a heading\n\necho hi\n```';
    expect(toLessonCards(`## A\n\n${words(59)}\n\n${code}`)).toEqual([{ title: 'A', markdown: `${words(59)}\n\n${code}` }]);
  });

  it('keeps a lead-in line with its list, and indented code with its text', () => {
    const cards = toLessonCards(`## A\n\n${words(50)}\n\nIt has:\n\n- ${words(20)}`);
    expect(cards.map((card) => card.markdown.startsWith('It has:'))).toEqual([false, true]);
    expect(toLessonCards(`## A\n\n${words(59)}\n\n    ${words(9)}`)).toHaveLength(1);
  });

  it('loses no content from any real lesson', () => {
    const root = path.resolve(process.cwd(), '../../content');
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => file.includes(`${path.sep}lessons${path.sep}`) && file.endsWith('.md'));
    expect(files.length).toBeGreaterThan(50);
    const squash = (text: string) => text.replace(/\s+/g, '');
    for (const file of files) {
      const source = readFileSync(path.join(root, file), 'utf8').replace(/^---[\s\S]*?---\n*/, '');
      const cards = toLessonCards(source);
      expect(cards.length, file).toBeGreaterThan(0);
      const rest = squash(source);
      let from = 0;
      for (const block of cards.flatMap((card) => card.markdown.split('\n\n'))) {
        const at = rest.indexOf(squash(block), from);
        expect(at, `${file}: ${block.slice(0, 40)}`).toBeGreaterThanOrEqual(from);
        from = at + squash(block).length;
      }
      const titles = squash(source).length - squash(cards.map((card) => card.markdown).join('')).length;
      expect(titles, file).toBeLessThan(squash(source).length * 0.35);
    }
  });
});
