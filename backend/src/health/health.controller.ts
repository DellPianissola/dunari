import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service';

export interface HealthStatus {
  status: 'ok';
}

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async check(): Promise<HealthStatus> {
    if (!(await this.health.healthy())) {
      throw new ServiceUnavailableException('Serviço indisponível.');
    }
    return { status: 'ok' };
  }
}
