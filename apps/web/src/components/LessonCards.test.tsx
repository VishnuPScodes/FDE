import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LessonCards from './LessonCards';

const markdown = '## One\n\nFirst idea\n\n## Two\n\nSecond idea';

describe('LessonCards', () => {
  beforeEach(() => {
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows one card at a time, then stays closed once read', () => {
    const onDone = vi.fn();
    const { unmount } = render(<LessonCards lessonId="a" markdown={markdown} onDone={onDone} />);
    expect(screen.queryByText('Second idea')).toBeNull();
    fireEvent.click(screen.getByText('Next →'));
    expect(screen.getByText('Second idea')).toBeDefined();
    expect(screen.queryByText('First idea')).toBeNull();
    fireEvent.click(screen.getByText(/Got it/));
    expect(onDone).toHaveBeenCalledOnce();
    unmount();

    render(<LessonCards lessonId="a" markdown={markdown} onDone={onDone} />);
    expect(screen.queryByText('First idea')).toBeNull();
    fireEvent.click(screen.getByText('Read again'));
    expect(screen.getByText('First idea')).toBeDefined();
  });

  it('can show the full lesson', () => {
    render(<LessonCards lessonId="b" markdown={markdown} onDone={() => undefined} />);
    fireEvent.click(screen.getByText('Show all'));
    expect(screen.getByText('First idea')).toBeDefined();
    expect(screen.getByText('Second idea')).toBeDefined();
  });
});
