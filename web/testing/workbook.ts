import { DEFLATED, zip as pack } from '@dunari/core/lib/zip';

export { workbookFiles } from '../../packages/core/testing/workbook';

const encoder = new TextEncoder();

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  void writer.write(bytes as BufferSource);
  void writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

export async function zip(
  files: Record<string, string>,
  compress = true,
): Promise<ArrayBuffer> {
  const packed = await Promise.all(
    Object.entries(files).map(async ([path, text]) => {
      const raw = encoder.encode(text);
      return compress
        ? { path, raw, data: await deflate(raw), method: DEFLATED }
        : { path, data: raw };
    }),
  );
  return pack(packed).buffer as ArrayBuffer;
}
