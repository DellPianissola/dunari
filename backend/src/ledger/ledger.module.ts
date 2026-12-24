import { Module } from '@nestjs/common';
import { SpacesModule } from '../spaces/spaces.module';
import { ChangesController } from './changes.controller';
import { ChangesService } from './changes.service';

@Module({
  imports: [SpacesModule],
  controllers: [ChangesController],
  providers: [ChangesService],
})
export class LedgerModule {}
