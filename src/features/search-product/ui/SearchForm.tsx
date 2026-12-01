import { type ClipboardEvent, type SubmitEvent, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import { IconDownload, IconSearch } from '@tabler/icons-react';

import { parseArticle } from '@/entities/product';

import classes from './SearchForm.module.css';

type SearchFormProps = {
  /** Article that is currently open, shown in the field. Remount via `key` to reset the field. */
  defaultArticle: number | null;
  onSubmit: (article: number) => void;
};

export function SearchForm({ defaultArticle, onSubmit }: SearchFormProps) {
  const [value, setValue] = useState(defaultArticle === null ? '' : String(defaultArticle));
  const [error, setError] = useState<string | null>(null);

  const submit = (input: string) => {
    const article = parseArticle(input);
    if (article === null) {
      setError(
        input.trim() === ''
          ? 'Введите артикул или ссылку на товар'
          : 'Не похоже на артикул или ссылку на товар WB',
      );
      return;
    }

    setError(null);
    setValue(String(article)); // a pasted link is normalised to the article
    onSubmit(article);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(value);
  };

  // Pasting a link or an article over the whole field opens it right away: no extra click.
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const { selectionStart, selectionEnd } = event.currentTarget;
    const replacesWholeValue = selectionStart === 0 && selectionEnd === value.length;
    const pasted = event.clipboardData.getData('text/plain');

    if (replacesWholeValue && parseArticle(pasted) !== null) {
      event.preventDefault();
      submit(pasted);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={classes.row}>
      <TextInput
        className={classes.input}
        size="md"
        value={value}
        onChange={(event) => {
          setValue(event.currentTarget.value);
          setError(null);
        }}
        onPaste={handlePaste}
        error={error}
        aria-label="Артикул или ссылка на товар"
        placeholder="Артикул или ссылка на товар"
        leftSection={<IconSearch size={18} stroke={1.75} />}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
      />
      <Button type="submit" size="md" leftSection={<IconDownload size={18} stroke={1.75} />}>
        Скачать фото и видео
      </Button>
    </form>
  );
}
