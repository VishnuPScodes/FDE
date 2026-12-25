import type { ReactNode } from 'react';

/** One line of text with `code`. Ours or not, it is rendered as text and never as HTML. */
export default function InlineCode({ text }: { text: string }): ReactNode {
  return text.split(/`([^`]+)`/).map((part, index) => index % 2 ? <code key={index}>{part}</code> : part);
}
