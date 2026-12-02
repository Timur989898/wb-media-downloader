import { Suspense, useEffect } from 'react';
import { Container, Stack, Text, Title } from '@mantine/core';

import { HistoryPanel } from '@/widgets/history-panel';
import { DemoModeBanner, DemoModeLink } from '@/features/demo-mode';
import { SearchForm } from '@/features/search-product';
import { WbUnavailableNotice } from '@/features/wb-availability';
import { parseArticle } from '@/entities/product';
import type { DataSource } from '@/shared/api';
import { setSearchParams, useSearchParam } from '@/shared/lib/search-params';

import classes from './HomePage.module.css';
import { prefetchProductMediaDialog, ProductMediaDialog } from './lazy-product-media-dialog';

export function HomePage() {
  // The opened article and the data source live in the URL (?article=…&source=demo), so they
  // survive reloads and links can be shared.
  const [articleParam] = useSearchParam('article');
  const [sourceParam] = useSearchParam('source');
  const article = articleParam === null ? null : parseArticle(articleParam);
  const source: DataSource = sourceParam === 'demo' ? 'demo' : 'wb';

  const openArticle = (nm: number, from: DataSource = source) => {
    setSearchParams({ article: String(nm), source: from === 'demo' ? 'demo' : null });
  };
  const setDemoMode = (enabled: boolean) => {
    setSearchParams({ source: enabled ? 'demo' : null, article: null });
  };

  useEffect(prefetchProductMediaDialog, []);

  return (
    <main className={classes.root}>
      <Container size="md">
        <Stack gap="xl">
          <Stack gap="lg" align="center" ta="center">
            <Stack gap="xs" align="center">
              <Title order={1} className={classes.title}>
                Фото и видео с карточки WB
              </Title>
              <Text c="dimmed" size="lg" maw={560}>
                Введите артикул или вставьте ссылку на товар — покажем все фото и видео, а нужное
                скачаете в один клик.
              </Text>
            </Stack>
            <div className={classes.search}>
              {/* Keyed by article: opening one from history resets the field to it. */}
              <SearchForm
                key={article ?? 'none'}
                defaultArticle={article}
                onSubmit={(nm) => openArticle(nm)}
              />
            </div>
          </Stack>

          {source === 'demo' && (
            <DemoModeBanner
              onOpen={(nm) => openArticle(nm, 'demo')}
              onExit={() => setDemoMode(false)}
            />
          )}

          <HistoryPanel onOpen={openArticle} />

          {source === 'wb' && <DemoModeLink onOpen={() => setDemoMode(true)} />}
          {/* Checks WB in the background; explains and offers the demo mode if unreachable. */}
          {source === 'wb' && <WbUnavailableNotice onOpenDemo={() => setDemoMode(true)} />}
        </Stack>
      </Container>

      {article !== null && (
        <Suspense fallback={null}>
          <ProductMediaDialog
            key={`${source}:${article}`}
            article={article}
            source={source}
            // Replace, not push: Back after closing returns to where the user came from.
            onClose={() => setSearchParams({ article: null }, { replace: true })}
            onOpenDemo={() => setDemoMode(true)}
          />
        </Suspense>
      )}
    </main>
  );
}
