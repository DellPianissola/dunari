import { Module } from '@nestjs/common';
import { SpaceMemberGuard } from './space-member.guard';
import { SpacesController } from './spaces.controller';
import { SpacesService } from './spaces.service';

@Module({
  controllers: [SpacesController],
  providers: [SpacesService, SpaceMemberGuard],
  exports: [SpacesService, SpaceMemberGuard],
})
export class SpacesModule {}
