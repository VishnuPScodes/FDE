import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReadStep from './ReadStep';

const markdown = '## One\n\nFirst idea\n\n## Two\n\nSecond idea';
Element.prototype.scrollTo = vi.fn() as never;

describe('ReadStep', () => {
  it('shows one card at a time and finishes after the last', () => {
    const onCard = vi.fn();
    const onDone = vi.fn();
    const props = { title: 'Level', markdown, onCard, onDone };
    const { rerender } = render(<ReadStep {...props} card={0} />);
    expect(screen.getByText('First idea')).toBeInTheDocument();
    expect(screen.queryByText('Second idea')).toBeNull();
    fireEvent.click(screen.getByText('Continue'));
    expect(onCard).toHaveBeenCalledWith(1);
    rerender(<ReadStep {...props} card={1} />);
    expect(screen.getByText('Second idea')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onCard).toHaveBeenLastCalledWith(0);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onDone).toHaveBeenCalledOnce();
  });
});
