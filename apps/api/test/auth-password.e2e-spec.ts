import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { MailService } from '../src/infrastructure/mail/mail.service.js';

describe('Password reset, password change, and profile (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mail: MailService;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService));
    await app.init();
    prisma = app.get(PrismaService);
    mail = app.get(MailService);
  });

  beforeEach(async () => {
    mail.clearTestMessages();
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

  async function requestResetToken(
    agent: ReturnType<typeof request.agent>,
    csrf: string,
    email: string,
  ): Promise<string> {
    await agent
      .post('/api/auth/password/forgot')
      .set('X-CSRF-Token', csrf)
      .send({ email })
      .expect(202);
    const message = mail.getTestMessages().at(-1);
    const match = /#token=([^\s]+)/.exec(message?.text ?? '');
    if (!match) throw new Error('No reset link was sent.');
    return decodeURIComponent(match[1]);
  }

  it('resets a password with a single-use link and revokes old sessions', async () => {
    const { agent, csrf } = await registerUser('reset@example.com');
    await agent.get('/api/auth/me').expect(200);
    const token = await requestResetToken(agent, csrf, 'reset@example.com');
    expect(mail.getTestMessages().at(-1)?.to).toBe('reset@example.com');

    const stored = await prisma.passwordResetToken.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).not.toContain(token);

    await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', csrf)
      .send({ token, password: NEW_PASSWORD })
      .expect(204);

    // Sessions that existed before the reset are revoked.
    await agent.get('/api/auth/me').expect(401);

    const oldLogin = await loginAgent('reset@example.com', PASSWORD);
    expect(oldLogin.response.status).toBe(401);
    const newLogin = await loginAgent('reset@example.com', NEW_PASSWORD);
    expect(newLogin.response.status).toBe(200);

    // Cookies were cleared by the reset, so fetch a fresh CSRF token.
    const freshCsrf = (await agent.get('/api/auth/csrf').expect(200)).body
      .csrfToken as string;
    const reuse = await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', freshCsrf)
      .send({ token, password: 'AnotherPassword789' })
      .expect(400);
    expect(reuse.body.code).toBe('PASSWORD_RESET_TOKEN_INVALID');
  });

  it('does not reveal whether an email is registered', async () => {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/auth/csrf').expect(200);
    const response = await agent
      .post('/api/auth/password/forgot')
      .set('X-CSRF-Token', csrf.body.csrfToken as string)
      .send({ email: 'nobody@example.com' })
      .expect(202);
    expect(response.body).toEqual({ accepted: true });
    expect(mail.getTestMessages()).toHaveLength(0);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it('invalidates earlier reset links when a new one is requested', async () => {
    const { agent, csrf } = await registerUser('twice@example.com');
    const first = await requestResetToken(agent, csrf, 'twice@example.com');
    const second = await requestResetToken(agent, csrf, 'twice@example.com');

    await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', csrf)
      .send({ token: first, password: NEW_PASSWORD })
      .expect(400);
    await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', csrf)
      .send({ token: second, password: NEW_PASSWORD })
      .expect(204);
  });

  it('rejects expired, tampered, and weak-password reset attempts', async () => {
    const { agent, csrf } = await registerUser('bad@example.com');
    const token = await requestResetToken(agent, csrf, 'bad@example.com');

    const tampered = await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', csrf)
      .send({ token: `${token}x`, password: NEW_PASSWORD })
      .expect(400);
    expect(tampered.body.code).toBe('PASSWORD_RESET_TOKEN_INVALID');

    const weak = await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', csrf)
      .send({ token, password: 'weak' })
      .expect(400);
    expect(weak.body.code).toBe('VALIDATION_FAILED');

    await prisma.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expired = await agent
      .post('/api/auth/password/reset')
      .set('X-CSRF-Token', csrf)
      .send({ token, password: NEW_PASSWORD })
      .expect(400);
    expect(expired.body.code).toBe('PASSWORD_RESET_TOKEN_INVALID');
  });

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
