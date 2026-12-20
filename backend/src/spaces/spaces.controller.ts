import { Controller, Get } from '@nestjs/common';
import { type AuthUser, CurrentUser } from '../auth/current-user';
import { SpacesService, type SpaceView } from './spaces.service';

@Controller('spaces')
export class SpacesController {
  constructor(private readonly spaces: SpacesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<SpaceView[]> {
    return this.spaces.list(user.id);
  }
}
