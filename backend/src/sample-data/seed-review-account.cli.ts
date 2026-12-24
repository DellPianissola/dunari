import { NestFactory } from '@nestjs/core';
import { describeFailure } from './failure';
import { ReviewAccountService } from './review-account.service';
import { reviewSetup } from './review-config';
import { SampleDataModule } from './sample-data.module';

const TAG = '[review-account]';

async function main(): Promise<void> {
  const setup = reviewSetup(process.env);
  if (setup.kind === 'invalid') {
    console.error(`${TAG} ${setup.reason}`);
    process.exitCode = 1;
    return;
  }
  const context = await NestFactory.createApplicationContext(SampleDataModule, {
    logger: ['error'],
    abortOnError: false,
  });
  try {
    const outcome = await context
      .get(ReviewAccountService)
      .sync(setup.kind === 'on' ? setup.credentials : null);
    console.log(`${TAG} ${outcome}`);
    if (outcome === 'email-taken') process.exitCode = 1;
  } finally {
    await context.close();
  }
}

main().catch((error) => {
  console.error(`${TAG} falhou (${describeFailure(error)}).`);
  process.exit(1);
});
