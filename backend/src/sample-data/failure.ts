import { errorCode } from '../common/error-code';

export class SampleDataError extends Error {}

export function describeFailure(error: unknown): string {
  if (error instanceof SampleDataError) return error.message;
  const kind = error instanceof Error ? error.name : typeof error;
  return `${kind}, ${errorCode(error)}`;
}
