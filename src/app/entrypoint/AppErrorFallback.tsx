import { Button, Center, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

/** Last resort when the page itself fails to render. */
export function AppErrorFallback() {
  return (
    <Center mih="100dvh" p="md">
      <Stack align="center" ta="center" gap="sm" maw={420}>
        <ThemeIcon size={56} radius="xl" variant="light" color="red">
          <IconAlertTriangle size={28} />
        </ThemeIcon>
        <Title order={1} size="h3">
          Что-то пошло не так
        </Title>
        <Text c="dimmed">Обновите страницу: история и скачанные файлы сохранятся.</Text>
        <Button mt="xs" onClick={() => window.location.reload()}>
          Обновить страницу
        </Button>
      </Stack>
    </Center>
  );
}
