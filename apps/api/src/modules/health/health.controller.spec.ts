import { ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { HealthController } from './health.controller.js';

const prismaWith = (query: () => Promise<unknown>) => ({ $queryRaw: query }) as unknown as PrismaService;

describe('HealthController', () => {
  it('reports that the API process is healthy without touching the database', () => {
    const query = vi.fn();
    const response = new HealthController(prismaWith(query)).check();

    expect(response).toEqual({ service: 'syncflow-api', status: 'ok', timestamp: expect.any(String) });
    expect(Number.isNaN(Date.parse(response.timestamp))).toBe(false);
    expect(new HealthController(prismaWith(query)).live().status).toBe('ok');
    expect(query).not.toHaveBeenCalled();
  });

  it('is ready when the database answers', async () => {
    const response = await new HealthController(prismaWith(() => Promise.resolve([{ '?column?': 1 }]))).ready();
    expect(response).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('is not ready when the database fails', async () => {
    const controller = new HealthController(prismaWith(() => Promise.reject(new Error('down'))));
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
