import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/shared/lib/test';

import { SearchForm } from './SearchForm';

const LINK = 'https://www.wildberries.ru/catalog/604174866/detail.aspx';

const renderForm = (defaultArticle: number | null = null) => {
  const onSubmit = vi.fn();
  renderWithProviders(<SearchForm defaultArticle={defaultArticle} onSubmit={onSubmit} />);
  return {
    onSubmit,
    input: screen.getByRole('textbox', { name: 'Артикул или ссылка на товар' }),
    submitButton: screen.getByRole('button', { name: 'Скачать фото и видео' }),
  };
};

describe('SearchForm', () => {
  it('submits an article typed by hand', async () => {
    const user = userEvent.setup();
    const { onSubmit, input } = renderForm();

    await user.type(input, '604174866{Enter}');

    expect(onSubmit).toHaveBeenCalledWith(604174866);
  });

  it('normalises a product link to the article', async () => {
    const user = userEvent.setup();
    const { onSubmit, input, submitButton } = renderForm();

    await user.type(input, 'wildberries.ru/catalog/604174866/detail.aspx');
    await user.click(submitButton);

    expect(onSubmit).toHaveBeenCalledWith(604174866);
    expect(input).toHaveValue('604174866');
  });

  it('opens a pasted link right away', async () => {
    const user = userEvent.setup();
    const { onSubmit, input } = renderForm();

    await user.click(input);
    await user.paste(LINK);

    expect(onSubmit).toHaveBeenCalledWith(604174866);
    expect(input).toHaveValue('604174866');
  });

  it("opens a product from the text WB's share button copies", async () => {
    const user = userEvent.setup();
    const { onSubmit, input } = renderForm();

    await user.click(input);
    await user.paste(
      'WrapTwo Электрическая зубная щетка\nhttps://www.wildberries.ru/catalog/1805739766/detail.aspx?size=3117146891',
    );

    expect(onSubmit).toHaveBeenCalledWith(1805739766);
    expect(input).toHaveValue('1805739766');
  });

  it('does not auto-submit a paste into the middle of existing text', async () => {
    const user = userEvent.setup();
    const { onSubmit, input } = renderForm();

    await user.type(input, '12');
    await user.paste('34');

    expect(onSubmit).not.toHaveBeenCalled();
    expect(input).toHaveValue('1234');
  });

  it('explains invalid input and clears the error on edit', async () => {
    const user = userEvent.setup();
    const { onSubmit, input, submitButton } = renderForm();

    await user.click(submitButton);
    expect(screen.getByText('Введите артикул или ссылку на товар')).toBeInTheDocument();

    await user.type(input, 'https://www.ozon.ru/product/1/{Enter}');
    expect(screen.getByText('Не похоже на артикул или ссылку на товар WB')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');

    await user.type(input, 'x');
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.queryByText('Не похоже на артикул или ссылку на товар WB'),
    ).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps space for the hint, so showing it does not move the page', async () => {
    const user = userEvent.setup();
    const { input, submitButton } = renderForm();
    const hint = screen.getByText((_, element) => element?.getAttribute('aria-live') === 'polite');
    // A no-break space keeps one line of height while there's nothing to say.
    expect(hint.textContent).toBe('\u00a0');

    await user.click(submitButton);

    expect(hint).toHaveTextContent('Введите артикул или ссылку на товар');
    expect(input).toHaveAccessibleDescription('Введите артикул или ссылку на товар');
  });

  it('shows the article that is currently open', () => {
    const { input } = renderForm(592995535);

    expect(input).toHaveValue('592995535');
  });
});
