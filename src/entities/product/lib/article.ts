// WB storefronts (wildberries.ru, .by, .kz, …, global.wildberries.ru) and the wb.ru short domain.
const WB_HOST = /(^|\.)(wildberries\.[a-z]{2,3}|wb\.ru)$/i;
const CATALOG_PATH = /^\/catalog\/(\d+)(\/|$)/;
const MAX_ARTICLE_DIGITS = 12;

/**
 * Extracts a WB article (`nm`) from user input: a bare number (spaces allowed, as copied
 * from some UIs) or a product link, with or without the protocol. Returns `null` otherwise.
 */
export function parseArticle(input: string): number | null {
  const value = input.trim();
  if (value === '') return null;

  const digits = value.replace(/\s+/g, '');
  if (/^\d+$/.test(digits)) return toArticle(digits);

  const url = parseUrl(value);
  if (!url || !WB_HOST.test(url.hostname)) return null;

  const id = CATALOG_PATH.exec(url.pathname)?.[1];
  return id ? toArticle(id) : null;
}

function parseUrl(value: string) {
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
}

function toArticle(digits: string) {
  if (digits.length > MAX_ARTICLE_DIGITS) return null;

  const article = Number(digits);
  return article > 0 ? article : null;
}
