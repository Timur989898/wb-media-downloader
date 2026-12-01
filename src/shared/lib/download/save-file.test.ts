import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveFile } from './save-file';

describe('saveFile', () => {
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:mock');
  const revokeObjectURL = vi.fn<(url: string) => void>();

  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom implements neither.
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
  });

  it('downloads the blob under the given name and frees the URL later', () => {
    const clicked: { href: string; download: string; attached: boolean }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, download: this.download, attached: this.isConnected });
    });
    const blob = new Blob(['zip']);

    saveFile(blob, '604174866.zip');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toEqual([{ href: 'blob:mock', download: '604174866.zip', attached: true }]);
    expect(document.querySelector('a')).toBeNull();

    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });
});
