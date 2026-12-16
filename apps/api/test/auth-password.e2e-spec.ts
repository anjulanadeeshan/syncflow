import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';

describe('Password change and profile (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.invitation.deleteMany();
    await prisma.organizationMember.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const PASSWORD = 'SecurePassword123';
  const NEW_PASSWORD = 'BrandNewPassword456';

  async function registerUser(email: string) {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/auth/csrf').expect(200);
    const token = csrf.body.csrfToken as string;
    await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', token)
      .send({ email, name: 'Test Person', password: PASSWORD })
      .expect(201);
    return { agent, csrf: token };
  }

  async function loginAgent(email: string, password: string) {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/auth/csrf').expect(200);
    const token = csrf.body.csrfToken as string;
    const response = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email, password });
    return { agent, csrf: token, response };
  }

  it('changes the password and signs out other devices only', async () => {
    const first = await registerUser('change@example.com');
    const second = await loginAgent('change@example.com', PASSWORD);
    expect(second.response.status).toBe(200);

    // Prime the session cache for the other device so the revocation below
    // has to beat a cached copy, not just a fresh database lookup.
    await second.agent.get('/api/auth/me').expect(200);

    const wrong = await first.agent
      .post('/api/auth/password/change')
      .set('X-CSRF-Token', first.csrf)
      .send({ currentPassword: 'WrongPassword123', newPassword: NEW_PASSWORD })
      .expect(400);
    expect(wrong.body.code).toBe('CURRENT_PASSWORD_INCORRECT');

    await first.agent
      .post('/api/auth/password/change')
      .set('X-CSRF-Token', first.csrf)
      .send({ currentPassword: PASSWORD, newPassword: PASSWORD })
      .expect(400);

    await first.agent
      .post('/api/auth/password/change')
      .set('X-CSRF-Token', first.csrf)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(204);

    await first.agent.get('/api/auth/me').expect(200);
    await second.agent.get('/api/auth/me').expect(401);
    const login = await loginAgent('change@example.com', NEW_PASSWORD);
    expect(login.response.status).toBe(200);
  });

  it('rejects a logged-out session immediately even though it was just cached', async () => {
    const user = await registerUser('logout-cache@example.com');
    await user.agent.get('/api/auth/me').expect(200);
    await user.agent.get('/api/auth/me').expect(200);

    await user.agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', user.csrf)
      .expect(204);

    await user.agent.get('/api/auth/me').expect(401);
  });

  it('requires authentication to change a password', async () => {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/auth/csrf').expect(200);
    await agent
      .post('/api/auth/password/change')
      .set('X-CSRF-Token', csrf.body.csrfToken as string)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(401);
  });

  it('updates only the caller profile and validates the time zone', async () => {
    const mine = await registerUser('profile@example.com');
    const other = await registerUser('other@example.com');

    const updated = await mine.agent
      .patch('/api/auth/me')
      .set('X-CSRF-Token', mine.csrf)
      .send({ name: '  New Name  ', timezone: 'Asia/Colombo' })
      .expect(200);
    expect(updated.body.user).toMatchObject({
      name: 'New Name',
      timezone: 'Asia/Colombo',
      email: 'profile@example.com',
    });
    expect(updated.body.user).not.toHaveProperty('passwordHash');
    // A cached session must not keep serving the old profile.
    const refreshed = await mine.agent.get('/api/auth/me').expect(200);
    expect(refreshed.body.user).toMatchObject({
      name: 'New Name',
      timezone: 'Asia/Colombo',
    });

    const otherMe = await other.agent.get('/api/auth/me').expect(200);
    expect(otherMe.body.user).toMatchObject({
      name: 'Test Person',
      timezone: 'UTC',
    });

    const invalidZone = await mine.agent
      .patch('/api/auth/me')
      .set('X-CSRF-Token', mine.csrf)
      .send({ timezone: 'Mars/Olympus' })
      .expect(400);
    expect(invalidZone.body.code).toBe('VALIDATION_FAILED');

    await mine.agent
      .patch('/api/auth/me')
      .set('X-CSRF-Token', mine.csrf)
      .send({ email: 'hijack@example.com' })
      .expect(400);
  });

  it('requires authentication to update a profile', async () => {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/auth/csrf').expect(200);
    await agent
      .patch('/api/auth/me')
      .set('X-CSRF-Token', csrf.body.csrfToken as string)
      .send({ name: 'Nobody' })
      .expect(401);
  });
});
