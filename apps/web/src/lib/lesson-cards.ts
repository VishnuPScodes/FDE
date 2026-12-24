export interface LessonCard { title: string; markdown: string }

/** Most words of prose on one card. Code does not count, and one block is never cut in half. */
export const MAX_CARD_WORDS = 60;

const isHeading = (block: string) => /^#{1,6}\s/.test(block);
const isCode = (block: string) => block.startsWith('```') || block.split('\n').every((line) => /^( {4}|\t)/.test(line));
/** "A good postmortem has:" must stay with what it introduces. */
const leadsIn = (block: string) => isHeading(block) || block.trimEnd().endsWith(':');
const wordCount = (block: string) => isCode(block) ? 0 : block.split(/\s+/).filter(Boolean).length;

/** Blank-line separated blocks; fenced code stays whole even with blank lines or "## " inside. */
function toBlocks(markdown: string): string[] {
  const blocks: string[] = [];
  let current: string[] = [];
  let fenced = false;
  const flush = () => { if (current.length) blocks.push(current.join('\n')); current = []; };
  for (const line of markdown.split('\n')) {
    if (line.startsWith('```')) {
      if (!fenced) flush();
      current.push(line);
      if (fenced) flush();
      fenced = !fenced;
    } else if (fenced) {
      current.push(line);
    } else if (line.trim() === '') {
      flush();
    } else if (isHeading(line)) {
      flush();
      blocks.push(line);
    } else {
      current.push(line);
    }
  }
  flush();
  return blocks;
}

/** Split a lesson into short cards: one per "##" section, with long sections continued on more cards. */
export function toLessonCards(markdown: string): LessonCard[] {
  const cards: LessonCard[] = [];
  let title = '';
  let body: string[] = [];
  let words = 0;
  const flush = () => {
    if (body.length) cards.push({ title, markdown: body.join('\n\n') });
    body = [];
    words = 0;
  };
  for (const block of toBlocks(markdown.replace(/^---[\s\S]*?---\n*/, ''))) {
    const section = /^#{1,2}\s+(.+)/.exec(block);
    if (section) {
      flush();
      title = section[1]!.replace(/[`*]/g, '');
      continue;
    }
    if (words > 0 && words + wordCount(block) > MAX_CARD_WORDS && !isCode(block)) {
      // Carry a sub-heading or lead-in line over to the card with the text it belongs to.
      const carried: string[] = [];
      while (body.length > 1 && leadsIn(body[body.length - 1]!)) carried.unshift(body.pop()!);
      flush();
      body.push(...carried);
      words = carried.reduce((sum, item) => sum + wordCount(item), 0);
    }
    body.push(block);
    words += wordCount(block);
  }
  flush();
  return cards;
}
