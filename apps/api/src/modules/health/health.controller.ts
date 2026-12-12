import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

interface HealthResponse {
  service: 'syncflow-api';
  status: 'ok';
  timestamp: string;
}

const READINESS_TIMEOUT_MS = 2_000;

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Liveness: the process is up. Never touches the database. Kept at `/health` for existing checks. */
  @Get()
  check(): HealthResponse {
    return this.ok();
  }

  @Get('live')
  live(): HealthResponse {
    return this.ok();
  }

  /** Readiness: the database answers within a short deadline. Use this for load balancers and deploy checks. */
  @Get('ready')
  async ready(): Promise<HealthResponse & { database: 'up' }> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), READINESS_TIMEOUT_MS);
        }),
      ]);
    } catch {
      throw new ServiceUnavailableException({ code: 'NOT_READY', message: 'The database is not reachable.' });
    } finally {
      clearTimeout(timer);
    }
    return { ...this.ok(), database: 'up' };
  }

  private ok(): HealthResponse {
    return { service: 'syncflow-api', status: 'ok', timestamp: new Date().toISOString() };
  }
}
