import { type ReactNode, useEffect, useState } from 'react';
import { Button, type ButtonProps } from '@mantine/core';

type ConfirmButtonProps = Pick<ButtonProps, 'size' | 'leftSection' | 'loading' | 'disabled'> & {
  children: ReactNode;
  /** Label shown after the first click, asking to click again. */
  confirmLabel: ReactNode;
  onConfirm: () => void;
  /** The armed state resets after this delay, so a stray click later doesn't destroy data. */
  resetAfterMs?: number;
};

/**
 * A button for destructive actions that needs a second click to run. Lighter than a modal
 * dialog and doesn't pull in a popover/positioning library.
 */
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  resetAfterMs = 4000,
  ...buttonProps
}: ConfirmButtonProps) {
  const [isArmed, setIsArmed] = useState(false);

  useEffect(() => {
    if (!isArmed) return;

    const timer = window.setTimeout(() => setIsArmed(false), resetAfterMs);
    return () => window.clearTimeout(timer);
  }, [isArmed, resetAfterMs]);

  const handleClick = () => {
    if (isArmed) {
      setIsArmed(false);
      onConfirm();
    } else {
      setIsArmed(true);
    }
  };

  return (
    <Button
      {...buttonProps}
      variant={isArmed ? 'light' : 'subtle'}
      color={isArmed ? 'red' : 'gray'}
      onClick={handleClick}
      onBlur={() => setIsArmed(false)}
    >
      {isArmed ? confirmLabel : children}
    </Button>
  );
}
