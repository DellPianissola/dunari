import {
  readWorkbook as read,
  UnreadableWorkbook,
  WORKBOOK_LIMITS,
  type WorkbookLimits,
} from '@dunari/core/lib/workbook';
import type { Sheet } from '@dunari/core/lib/sheetRead';

export { UnreadableWorkbook, WORKBOOK_LIMITS, type WorkbookLimits };

async function inflate(
  bytes: Uint8Array,
  maxBytes: number,
): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  void writer.write(bytes as BufferSource).catch(() => undefined);
  void writer.close().catch(() => undefined);
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new UnreadableWorkbook();
    }
    chunks.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return whole;
}

export const readWorkbook = (
  buffer: ArrayBuffer,
  limits: WorkbookLimits = WORKBOOK_LIMITS,
): Promise<Sheet[]> => read(new Uint8Array(buffer), limits, inflate);
