import { decodeText } from '@dunari/core/lib/decodeText';

export async function readText(
  file: Pick<Blob, 'arrayBuffer'>,
): Promise<string> {
  return decodeText(new Uint8Array(await file.arrayBuffer()));
}
