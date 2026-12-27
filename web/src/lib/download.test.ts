import { afterEach, describe, expect, it, vi } from 'vitest';
import { download } from './download';

describe('download', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('hands the bytes to the browser under the given name and type', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn((_: Blob) => 'blob:modelo');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(`${this.download} ${this.getAttribute('href')}`);
    });

    download(new Uint8Array([1, 2, 3]), 'modelo.xlsx', 'text/plain');

    expect(clicked).toEqual(['modelo.xlsx blob:modelo']);
    const [blob] = createObjectURL.mock.calls[0];
    expect([blob.size, blob.type]).toEqual([3, 'text/plain']);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:modelo');
  });
});
