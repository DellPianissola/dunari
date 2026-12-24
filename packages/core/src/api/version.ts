import type { ApiVersion } from '@dunari/contracts/version';
import { api } from './client';

export function getApiVersion(): Promise<ApiVersion> {
  return api('/version', { auth: false });
}
