import { classifyNetworkError } from '@/shared/lib/download';
import { UnsupportedPlaylistError } from '@/shared/lib/hls';

import { VideoUnavailableError } from '../model/video';

/** Why loading the product video failed, in words for the user. */
export function describeVideoError(error: unknown) {
  if (error instanceof VideoUnavailableError) return 'Видео нет ни в одном из качеств';
  if (error instanceof UnsupportedPlaylistError) return 'Этот формат видео не поддерживается';
  switch (classifyNetworkError(error)) {
    case 'not-found':
      return 'Части видео нет на сервере';
    case 'unreachable':
      return 'Нет связи с сервером: проверьте подключение или VPN';
    case 'other':
      return 'Попробуйте ещё раз';
  }
}
