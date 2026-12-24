import type { NestExpressApplication } from '@nestjs/platform-express';

export const JSON_BODY_LIMIT_BYTES = 256 * 1024;

export function limitJsonBody(
  app: Pick<NestExpressApplication, 'useBodyParser'>,
): void {
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT_BYTES });
}
