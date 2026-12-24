import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FixIt from './FixIt';

describe('FixIt', () => {
  it('explains wrong fixes and celebrates the right one', () => {
    render(<FixIt />);
    fireEvent.click(screen.getByRole('button', { name: '== 10000' }));
    expect(screen.getByText(/slip through/)).toBeDefined();
    expect(screen.queryByText(/moving again/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '> 10000' }));
    expect(screen.getByText(/moving again/)).toBeDefined();
  });
});
