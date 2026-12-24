import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { limitJsonBody } from './common/body-limit';
import { intEnv } from './common/env';
import { closeOnSignals } from './common/graceful-shutdown';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.use(helmet());
  limitJsonBody(app);

  const trustedProxyHops = intEnv('TRUST_PROXY_HOPS', 0, 0);
  if (trustedProxyHops > 0) {
    app.set('trust proxy', trustedProxyHops);
  }

  await app.listen(intEnv('API_PORT', 3100));
  closeOnSignals(app, intEnv('SHUTDOWN_GRACE_MS', 10000));
}
void bootstrap();
