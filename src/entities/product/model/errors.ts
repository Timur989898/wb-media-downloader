export class ProductNotFoundError extends Error {
  override readonly name = 'ProductNotFoundError';
  readonly article: number;

  constructor(article: number) {
    super(`Product ${article} not found`);
    this.article = article;
  }
}
