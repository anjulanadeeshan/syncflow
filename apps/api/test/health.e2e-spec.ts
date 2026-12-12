import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp, configureDocs } from '../src/app.setup.js';

describe('Health endpoint (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService));
    configureDocs(app, app.get(ConfigService));
    await app.init();
  });

  it('GET /api/health', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(response.body).toEqual({
      service: 'syncflow-api',
      status: 'ok',
      timestamp: expect.any(String),
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('reports liveness and database readiness separately', async () => {
    await request(app.getHttpServer()).get('/api/health/live').expect(200);
    const ready = await request(app.getHttpServer()).get('/api/health/ready').expect(200);
    expect(ready.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('serves OpenAPI docs with a relaxed policy only on the docs path', async () => {
    const spec = await request(app.getHttpServer()).get('/api/docs/openapi.json').expect(200);
    expect(spec.body.info.title).toBe('SyncFlow API');
    expect(Object.keys(spec.body.paths)).toEqual(expect.arrayContaining(['/api/auth/login', '/api/health/ready', '/api/share/{token}']));
    const page = await request(app.getHttpServer()).get('/api/docs').expect(200);
    expect(page.headers['content-security-policy']).toBeUndefined();
    const health = await request(app.getHttpServer()).get('/api/health');
    expect(health.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('allows the configured local frontend origin', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:3000')
      .expect('access-control-allow-origin', 'http://localhost:3000')
      .expect(200);
  });

  afterEach(async () => {
    await app.close();
  });
});
