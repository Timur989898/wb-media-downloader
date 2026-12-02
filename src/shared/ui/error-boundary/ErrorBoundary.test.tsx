import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/shared/lib/test';

import { ErrorBoundary } from './ErrorBoundary';

let shouldThrow = true;
function Fragile() {
  if (shouldThrow) throw new Error('render failed');
  return <p>Восстановлено</p>;
}

describe('ErrorBoundary', () => {
  it('shows the fallback instead of crashing and renders the children again on reset', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    renderWithProviders(
      <ErrorBoundary
        fallback={({ error, reset }) => (
          <button type="button" onClick={reset}>
            {(error as Error).message}: повторить
          </button>
        )}
      >
        <Fragile />
      </ErrorBoundary>,
    );

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: 'render failed: повторить' }));

    expect(screen.getByText('Восстановлено')).toBeInTheDocument();
  });
});
