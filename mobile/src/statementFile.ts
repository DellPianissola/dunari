import { File } from 'expo-file-system';
import { type StatementFile, statementFile } from '@dunari/core/lib/statement';

export async function pickStatement(): Promise<StatementFile | null> {
  const picked = await File.pickFileAsync().catch(() => null);
  if (!picked) return new Uint8Array(0);
  return picked.canceled ? null : statementFile(picked.result);
}
