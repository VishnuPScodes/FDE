import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SavePrompt from './SavePrompt';

const auth = { isGuest: true };
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

const show = (passedCount: number) => render(<MemoryRouter initialEntries={['/level/p0-w01-py-002']}><SavePrompt passedCount={passedCount} /></MemoryRouter>);

describe('SavePrompt', () => {
  beforeEach(() => { localStorage.clear(); auth.isGuest = true; });

  it('waits for two levels and never shows to signed-in users', () => {
    expect(show(1).container).toBeEmptyDOMElement();
    auth.isGuest = false;
    expect(show(5).container).toBeEmptyDOMElement();
  });
  it('takes "Not now" for an answer until the free levels run out', () => {
    const first = show(2);
    expect(screen.getByRole('link', { name: 'Create free account' })).toHaveAttribute('href', '/sign-in?mode=signup&next=%2Flevel%2Fp0-w01-py-002');
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(first.container).toBeEmptyDOMElement();
    expect(show(4).container).toBeEmptyDOMElement();
    show(5);
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Create free account' })).toHaveAttribute('href', '/sign-in?mode=signup&next=%2Flevel%2Fp0-w01-py-006');
    expect(screen.getByRole('link', { name: 'I have an account' })).toHaveAttribute('href', '/sign-in?mode=signin&next=%2Flevel%2Fp0-w01-py-006');
  });
});
