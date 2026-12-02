import { Suspense, useEffect } from 'react';
import { Container, Stack, Text, Title } from '@mantine/core';

import { HistoryPanel } from '@/widgets/history-panel';
import { SearchForm } from '@/features/search-product';
import { parseArticle } from '@/entities/product';
import { useSearchParam } from '@/shared/lib/search-params';

import classes from './HomePage.module.css';
import { prefetchProductMediaDialog, ProductMediaDialog } from './lazy-product-media-dialog';

export function HomePage() {
  // The opened article lives in the URL (?article=…), so it survives reloads and can be shared.
  const [articleParam, setArticleParam] = useSearchParam('article');
  const article = articleParam === null ? null : parseArticle(articleParam);
  const openArticle = (nm: number) => setArticleParam(String(nm));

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
              <SearchForm key={article ?? 'none'} defaultArticle={article} onSubmit={openArticle} />
            </div>
          </Stack>

          <HistoryPanel onOpen={openArticle} />
        </Stack>
      </Container>

      {article !== null && (
        <Suspense fallback={null}>
          <ProductMediaDialog
            key={article}
            article={article}
            // Replace, not push: Back after closing returns to where the user came from.
            onClose={() => setArticleParam(null, { replace: true })}
          />
        </Suspense>
      )}
    </main>
  );
}
