import { Module } from '@nestjs/common';
import { assistantModelFromEnv } from './anthropic-assistant-model';
import { ASSISTANT_MODEL } from './assistant-model';
import { AssistantController } from './assistant.controller';
import { SpacesModule } from '../spaces/spaces.module';
import { AssistantService } from './assistant.service';

@Module({
  imports: [SpacesModule],
  controllers: [AssistantController],
  providers: [
    AssistantService,
    { provide: ASSISTANT_MODEL, useFactory: () => assistantModelFromEnv() },
  ],
})
export class AssistantModule {}
