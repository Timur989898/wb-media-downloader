import { Container, Stack, Text, Title } from '@mantine/core';

import { HistoryPanel } from '@/widgets/history-panel';
import { useSearchParam } from '@/shared/lib/search-params';

import classes from './HomePage.module.css';

export function HomePage() {
  // The opened article lives in the URL (?article=…), so it survives reloads and can be shared.
  const [, setArticle] = useSearchParam('article');

  return (
    <main className={classes.root}>
      <Container size="md">
        <Stack gap="xl">
          <Stack gap="xs" align="center" ta="center">
            <Title order={1} className={classes.title}>
              Фото и видео с карточки WB
            </Title>
            <Text c="dimmed" size="lg" maw={560}>
              Введите артикул или вставьте ссылку на товар — покажем все фото и видео, а нужное
              скачаете в один клик.
            </Text>
          </Stack>

          <HistoryPanel onOpen={(nm) => setArticle(String(nm))} />
        </Stack>
      </Container>
    </main>
  );
}
