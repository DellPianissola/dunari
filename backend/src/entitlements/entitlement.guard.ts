import {
  applyDecorators,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthedRequest } from '../auth/current-user';
import { ENTITLEMENTS, type Entitlements, type Feature } from './entitlements';

export const NOT_ENTITLED = 'Sua conta não tem acesso a este recurso.';
const FEATURE = 'entitlementFeature';

@Injectable()
export class EntitlementGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const feature = this.reflector.get<Feature>(FEATURE, context.getHandler());
    const { user } = context.switchToHttp().getRequest<AuthedRequest>();
    if (!user || !(await this.entitlements.allows(user.id, feature))) {
      throw new ForbiddenException(NOT_ENTITLED);
    }
    return true;
  }
}

export const RequiresEntitlement = (feature: Feature) =>
  applyDecorators(SetMetadata(FEATURE, feature), UseGuards(EntitlementGuard));
