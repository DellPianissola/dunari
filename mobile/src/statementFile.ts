import { File } from 'expo-file-system';
import { decodeText } from '@dunari/core/lib/decodeText';
import { STATEMENT_LIMITS } from '@dunari/core/lib/limits';

export type PickedStatement = { text: string } | { tooBig: true } | null;

export async function pickStatement(): Promise<PickedStatement> {
  const picked = await File.pickFileAsync().catch(() => null);
  if (!picked) return { text: '' };
  if (picked.canceled) return null;
  const file = picked.result;
  if (file.size > STATEMENT_LIMITS.maxBytes) return { tooBig: true };
  const bytes = await file.arrayBuffer().catch(() => new ArrayBuffer(0));
  return { text: decodeText(new Uint8Array(bytes)) };
}
