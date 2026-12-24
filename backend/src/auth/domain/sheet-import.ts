import { normalizeEmail } from './email';

export function canImportSheets(
  email: string,
  allowed = process.env.SHEET_IMPORT_EMAILS ?? '',
): boolean {
  return allowed.split(',').map(normalizeEmail).includes(email);
}
