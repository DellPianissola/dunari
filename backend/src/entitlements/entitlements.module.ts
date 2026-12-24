import { Global, Module } from '@nestjs/common';
import { ENTITLEMENTS, FreeEntitlements } from './entitlements';

@Global()
@Module({
  providers: [{ provide: ENTITLEMENTS, useClass: FreeEntitlements }],
  exports: [ENTITLEMENTS],
})
export class EntitlementsModule {}
