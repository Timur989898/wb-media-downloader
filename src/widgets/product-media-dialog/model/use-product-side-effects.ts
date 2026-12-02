import { useEffect, useRef } from 'react';
import { notifications } from '@mantine/notifications';

import { useRecordHistoryEntry } from '@/entities/history';
import type { Product } from '@/entities/product';

/** Keeps the viewing history snapshot in sync with the latest card data. */
export function useRecordViewedProduct(product: Product) {
  const { mutate: record } = useRecordHistoryEntry();

  // `product` keeps its identity while the data is unchanged (structural sharing), so a
  // background refetch without changes doesn't record again.
  useEffect(() => {
    record({
      nm: product.article,
      source: product.source,
      title: product.title,
      brand: product.brand,
      photoCount: product.photos.length,
      hasVideo: product.video !== null,
      mediaVersion: product.version,
    });
  }, [product, record]);
}

/** Tells the user when a background refresh brought a changed card. */
export function useCardUpdateNotice(product: Product) {
  const previous = useRef(product);

  useEffect(() => {
    const before = previous.current;
    previous.current = product;
    if (before.version === product.version) return;

    const diff = product.photos.length - before.photos.length;
    notifications.show({
      title: 'Карточка обновилась',
      message:
        diff === 0
          ? 'Продавец изменил карточку — превью обновлены'
          : `${diff > 0 ? 'Добавлено' : 'Удалено'} фото: ${Math.abs(diff)}`,
    });
  }, [product]);
}
