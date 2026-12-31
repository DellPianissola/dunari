import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isRenewing } from './domain/billing';

export const CANCEL_SUBSCRIPTION_FIRST =
  'Cancele sua assinatura antes de excluir a conta.';

@Injectable()
export class SubscriptionsClosure {
  constructor(private readonly prisma: PrismaService) {}

  async assertNothingRenews(userId: string): Promise<void> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { providerSubscriptionId: true, endsAt: true },
    });
    if (isRenewing(subscription)) {
      throw new ConflictException(CANCEL_SUBSCRIPTION_FIRST);
    }
  }
}
