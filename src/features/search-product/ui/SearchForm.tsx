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
        className={classes.field}
        size="md"
        value={value}
        onChange={(event) => {
          setValue(event.currentTarget.value);
          setError(null);
        }}
        onPaste={handlePaste}
        // The message goes into the description slot under the input, which is always rendered
        // (a no-break space when empty): showing a hint doesn't make the page below jump, and
        // Mantine links it to the input via aria-describedby.
        error={error !== null}
        description={error ?? '\u00a0'}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        classNames={{ description: classes.hint }}
        descriptionProps={{ 'aria-live': 'polite' }}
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
