import type { ReactNode } from 'react';
import { MantineProvider } from '@mantine/core';

import { theme } from '@/shared/ui';

type AppProvidersProps = {
  children: ReactNode;
};

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <MantineProvider theme={theme} defaultColorScheme="auto">
      {children}
    </MantineProvider>
  );
}
