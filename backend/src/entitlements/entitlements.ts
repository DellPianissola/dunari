import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { includesGuide, planInForce } from '../subscriptions/domain/plans';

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
      select: {
        assistantAccess: true,
        subscription: { select: { plan: true, endsAt: true } },
      },
    });
    if (!user) return false;
    return (
      user.assistantAccess ||
      includesGuide(planInForce(user.subscription, new Date()))
    );
  }
}
