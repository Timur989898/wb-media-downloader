import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Product } from '@/entities/product';
import {
  fragmentedMp4Sample,
  mockFetch,
  renderWithProviders,
  streamedResponse,
} from '@/shared/lib/test';

import { VideoPreview } from './VideoPreview';

const HLS = 'https://cdn.test/hls';

const product: Product = {
  source: 'demo',
  article: 900000000001,
  title: 'Кроссовки',
  brand: null,
  version: '1',
  photos: [
    {
      index: 1,
      thumbnailUrl: 'https://cdn.test/1.webp',
      originalUrls: ['https://cdn.test/big/1.webp'],
    },
  ],
  video: {
    sources: [
      { quality: '1440p', playlistUrl: `${HLS}/1440p/index.m3u8` },
      { quality: '1080p', playlistUrl: `${HLS}/1080p/index.m3u8` },
    ],
  },
};

// fMP4 segments are assembled without the remux worker, which jsdom doesn't have.
const playlist = [
  '#EXTM3U',
  '#EXT-X-MAP:URI="init.mp4"',
  '#EXTINF:11.43,',
  'a.m4s',
  '#EXT-X-ENDLIST',
].join('\n');
const { init, fragment } = fragmentedMp4Sample();

describe('VideoPreview', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:video');
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
  });
  afterEach(() => {
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
  });

  it('shows the length and quality, then plays the video on demand', async () => {
    const user = userEvent.setup();
    mockFetch((url) => {
      if (url.includes('/1440p/')) return new Response(null, { status: 404 });
      if (url.endsWith('index.m3u8')) return new Response(playlist);
      return streamedResponse([url.endsWith('init.mp4') ? init : fragment]);
    });
    const { container } = renderWithProviders(<VideoPreview product={product} />);

    const play = await screen.findByRole('button', { name: 'Смотреть видео, 0:11 · 1080p' });
    expect(container.querySelector('video')).toBeNull();

    await user.click(play);

    const video = await vi.waitFor(() => {
      const element = container.querySelector('video');
      if (!element) throw new Error('not yet');
      return element;
    });
    expect(video).toHaveAttribute('src', 'blob:video');
    expect(video).toHaveAttribute('controls');
  });

  it('says when no video quality is available', async () => {
    mockFetch(() => new Response(null, { status: 404 }));
    renderWithProviders(<VideoPreview product={product} />);

    expect(await screen.findByText('Видео недоступно')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Смотреть видео, Видео недоступно' })).toBeDisabled();
  });
});
