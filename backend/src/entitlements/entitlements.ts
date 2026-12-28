import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type Feature = 'ledger' | 'assistant';

export interface Entitlements {
  allows(userId: string, feature: Feature): Promise<boolean>;
}

export const ENTITLEMENTS = Symbol('Entitlements');

@Injectable()
export class AccountEntitlements implements Entitlements {
  constructor(private readonly prisma: PrismaService) {}

  async allows(userId: string, feature: Feature): Promise<boolean> {
    if (feature === 'ledger') return true;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { assistantAccess: true },
    });
    return user?.assistantAccess ?? false;
  }
}
