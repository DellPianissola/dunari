export type Feature = 'ledger';

export interface Entitlements {
  allows(userId: string, feature: Feature): Promise<boolean>;
}

export const ENTITLEMENTS = Symbol('Entitlements');

export class FreeEntitlements implements Entitlements {
  allows(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
