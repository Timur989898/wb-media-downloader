import { describe, expect, it } from 'vitest';

import { parseArticle } from './article';

describe('parseArticle', () => {
  it.each([
    ['604174866', 604174866],
    ['  604174866 ', 604174866],
    ['604 174 866', 604174866],
    ['https://www.wildberries.ru/catalog/604174866/detail.aspx', 604174866],
    ['https://www.wildberries.ru/catalog/604174866/detail.aspx?size=1&targetUrl=GP', 604174866],
    ['www.wildberries.ru/catalog/604174866/detail.aspx', 604174866],
    ['http://wildberries.kz/catalog/592995535/detail.aspx', 592995535],
    ['https://global.wildberries.ru/catalog/592995535/detail', 592995535],
    ['https://wb.ru/catalog/604174866/detail.aspx', 604174866],
    // What WB's "share" button copies: the title, a line break, the link.
    [
      'WrapTwo Электрическая зубная щетка\nhttps://www.wildberries.ru/catalog/1805739766/detail.aspx?size=3117146891',
      1805739766,
    ],
    ['Смотри, что нашёл: https://www.wildberries.ru/catalog/604174866/detail.aspx', 604174866],
    ['https://example.com/x https://wb.ru/catalog/604174866/detail.aspx', 604174866],
  ])('reads %j as %d', (input, expected) => {
    expect(parseArticle(input)).toBe(expected);
  });

  it.each([
    [''],
    ['   '],
    ['0'],
    ['1234567890123'],
    ['арт. 604174866'],
    ['604174866abc'],
    ['https://www.ozon.ru/product/604174866/'],
    ['https://wildberries.ru.evil.com/catalog/604174866/detail.aspx'],
    ['https://www.wildberries.ru/brands/604174866'],
    ['https://www.wildberries.ru/catalog/0/detail.aspx'],
    ['Хорошая щётка, арт. 1805739766'],
    ['WrapTwo Электрическая зубная щетка\nhttps://www.ozon.ru/product/1805739766/'],
  ])('rejects %j', (input) => {
    expect(parseArticle(input)).toBeNull();
  });
});
