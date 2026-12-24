import {
  applyDecorators,
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import type { AuthedRequest } from '../auth/current-user';
import { isUuid } from '../common/uuid';
import { SpacesService } from './spaces.service';

export const SPACE_NOT_FOUND = 'Espaço não encontrado.';

function spaceIdOf(request: AuthedRequest): string {
  const { spaceId } = request.params;
  return typeof spaceId === 'string' ? spaceId : '';
}

@Injectable()
export class SpaceMemberGuard implements CanActivate {
  constructor(private readonly spaces: SpacesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const spaceId = spaceIdOf(request);
    const isMember =
      request.user !== undefined &&
      isUuid(spaceId) &&
      (await this.spaces.isMember(request.user.id, spaceId));
    if (!isMember) throw new NotFoundException(SPACE_NOT_FOUND);
    return true;
  }
}

export const RequiresSpaceMember = () =>
  applyDecorators(UseGuards(SpaceMemberGuard));

export const SpaceId = createParamDecorator(
  (_: unknown, context: ExecutionContext): string =>
    spaceIdOf(context.switchToHttp().getRequest<AuthedRequest>()),
);
