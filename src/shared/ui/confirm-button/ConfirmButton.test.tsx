import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/shared/lib/test';

import { ConfirmButton } from './ConfirmButton';

const renderButton = (onConfirm = vi.fn()) => {
  renderWithProviders(
    <ConfirmButton confirmLabel="Точно удалить?" onConfirm={onConfirm} resetAfterMs={1000}>
      Удалить
    </ConfirmButton>,
  );
  return onConfirm;
};

describe('ConfirmButton', () => {
  it('runs the action only on the second click', async () => {
    const user = userEvent.setup();
    const onConfirm = renderButton();

    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Точно удалить?' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
  });

  it('disarms after the timeout', () => {
    vi.useFakeTimers();
    const onConfirm = renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }));

    expect(onConfirm).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('disarms when focus leaves the button', async () => {
    const user = userEvent.setup();
    const onConfirm = renderButton();

    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    await user.tab();

    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
