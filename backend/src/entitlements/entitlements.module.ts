import { Global, Module } from '@nestjs/common';
import { ENTITLEMENTS, AccountEntitlements } from './entitlements';

@Global()
@Module({
  providers: [{ provide: ENTITLEMENTS, useClass: AccountEntitlements }],
  exports: [ENTITLEMENTS],
})
export class EntitlementsModule {}
