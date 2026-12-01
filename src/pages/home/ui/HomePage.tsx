import { Container, Stack, Text, Title } from '@mantine/core';

import classes from './HomePage.module.css';

export function HomePage() {
  return (
    <main className={classes.root}>
      <Container size="md">
        <Stack gap="xs" align="center" ta="center">
          <Title order={1} className={classes.title}>
            Фото и видео с карточки WB
          </Title>
          <Text c="dimmed" size="lg" maw={560}>
            Введите артикул или вставьте ссылку на товар — покажем все фото и видео, а нужное
            скачаете в один клик.
          </Text>
        </Stack>
      </Container>
    </main>
  );
}
