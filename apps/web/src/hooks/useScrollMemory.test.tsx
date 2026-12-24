import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useScrollMemory } from './useScrollMemory';

function Shell() {
  const panel = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  useScrollMemory(panel);
  return (
    <main ref={panel}>
      <button onClick={() => void navigate('/topic')}>topic</button>
      <button onClick={() => void navigate('?phase=3', { replace: true })}>query</button>
      <button onClick={() => void navigate(-1)}>back</button>
    </main>
  );
}

describe('useScrollMemory', () => {
  it('opens new pages at the top, restores Back, and ignores query changes', () => {
    render(<MemoryRouter initialEntries={['/learn']}><Shell /></MemoryRouter>);
    const panel = screen.getByRole('main');
    const click = (name: string) => act(() => { screen.getByText(name).click(); });

    panel.scrollTop = 700;
    fireEvent.scroll(panel);
    click('topic');
    expect(panel.scrollTop).toBe(0);
    click('back');
    expect(panel.scrollTop).toBe(700);
    click('query');
    expect(panel.scrollTop).toBe(700);
  });
});
