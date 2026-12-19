import { Injectable, Logger } from '@nestjs/common';
import { intEnv } from '../common/env';
import { PrismaService } from '../prisma/prisma.service';
import { failingProbes } from './probes';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly timeoutMs = intEnv('HEALTH_TIMEOUT_MS', 2000);

  constructor(private readonly prisma: PrismaService) {}

  async healthy(): Promise<boolean> {
    const failing = await failingProbes(
      { database: () => this.prisma.$queryRaw`SELECT 1` },
      this.timeoutMs,
    );
    if (failing.length > 0) {
      this.logger.warn(`Unhealthy: ${failing.join(', ')}`);
    }
    return failing.length === 0;
  }
}
