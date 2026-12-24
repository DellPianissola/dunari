import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ChangesController } from '../ledger/changes.controller';
import { EntitlementGuard } from './entitlement.guard';
import { FreeEntitlements } from './entitlements';

const context = {
  getHandler: () => Reflect.get(ChangesController.prototype, 'push') as object,
  switchToHttp: () => ({ getRequest: () => ({ user: { id: 'paul' } }) }),
} as unknown as ExecutionContext;

describe('EntitlementGuard', () => {
  it('lets every account write while the product is free', async () => {
    const guard = new EntitlementGuard(new Reflector(), new FreeEntitlements());
    expect(await guard.canActivate(context)).toBe(true);
  });

  it('refuses what the account is not entitled to', async () => {
    const allows = jest.fn().mockResolvedValue(false);
    const guard = new EntitlementGuard(new Reflector(), { allows });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(allows).toHaveBeenCalledWith('paul', 'ledger');
  });
});
