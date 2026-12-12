import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';

type Account = Awaited<ReturnType<typeof register>>;
let app: INestApplication;
let prisma: PrismaService;

async function register(email: string) {
  const agent = request.agent(app.getHttpServer());
  const csrf = await agent.get('/api/auth/csrf').expect(200);
  const csrfToken = csrf.body.csrfToken as string;
  await agent.post('/api/auth/register').set('X-CSRF-Token', csrfToken).send({ email, name: 'Student', password: 'SecurePassword123' }).expect(201);
  return { agent, csrfToken };
}

async function createProject(account: Account, slug: string, key: string) {
  const organization = await account.agent.post('/api/organizations').set('X-CSRF-Token', account.csrfToken).send({ name: `Org ${slug}`, slug }).expect(201);
  const project = await account.agent.post(`/api/organizations/${organization.body.id}/projects`).set('X-CSRF-Token', account.csrfToken).send({ name: `Project ${key}`, key }).expect(201);
  const base = `/api/organizations/${organization.body.id}/projects/${project.body.project.id}`;
  return { base, organizationId: organization.body.id as string, projectId: project.body.project.id as string };
}

const send = (method: 'post' | 'patch' | 'put' | 'delete', a: Account, url: string, body?: object) =>
  a.agent[method](url).set('X-CSRF-Token', a.csrfToken).send(body ?? {});

describe('Project notes, links and supervisor share links (e2e)', () => {
  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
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

  it('requires authentication for management routes', async () => {
    const base = '/api/organizations/00000000-0000-4000-8000-000000000000/projects/00000000-0000-4000-8000-000000000001';
    for (const path of ['notes', 'links', 'share-links']) await request(app.getHttpServer()).get(`${base}/${path}`).expect(401);
  });

  it('creates, edits and deletes notes, pinned to a task, and only the author may change them', async () => {
    const me = await register('student@example.com');
    const other = await register('other@example.com');
    const project = await createProject(me, 'notes', 'NOT');
    const task = (await send('post', me, `${project.base}/tasks`, { title: 'Read papers' }).expect(201)).body;
    const taskId = (task.task ?? task).id as string;

    const note = (await send('post', me, `${project.base}/notes`, { title: 'Meeting 1', body: '# Agenda\n- scope', taskId }).expect(201)).body;
    expect(note.mine).toBe(true);
    expect(note.task.title).toBe('Read papers');
    expect((await me.agent.get(`${project.base}/notes?taskId=${taskId}`).expect(200)).body.notes).toHaveLength(1);

    await send('patch', me, `${project.base}/notes/${note.id}`, { body: 'Updated' }).expect(200);
    await send('post', me, `${project.base}/notes`, { title: 'x', body: 'y', taskId: '00000000-0000-4000-8000-000000000009' }).expect(404);

    const invited = await prisma.user.findUniqueOrThrow({ where: { email: 'other@example.com' } });
    await prisma.organizationMember.create({ data: { organizationId: project.organizationId, userId: invited.id, role: 'MEMBER' } });
    await prisma.projectMember.create({ data: { organizationId: project.organizationId, projectId: project.projectId, userId: invited.id, role: 'MEMBER' } });
    expect((await other.agent.get(`${project.base}/notes`).expect(200)).body.notes[0].mine).toBe(false);
    await send('patch', other, `${project.base}/notes/${note.id}`, { body: 'hijack' }).expect(404);
    await send('delete', other, `${project.base}/notes/${note.id}`).expect(404);

    await send('delete', me, `${project.base}/notes/${note.id}`).expect(204);
    expect((await me.agent.get(`${project.base}/notes`).expect(200)).body.notes).toHaveLength(0);
  });

  it('stores references and rejects non-web URLs', async () => {
    const me = await register('student@example.com');
    const project = await createProject(me, 'links', 'LNK');
    await send('post', me, `${project.base}/links`, { title: 'Evil', url: 'javascript:alert(1)', kind: 'OTHER' }).expect(400);
    await send('post', me, `${project.base}/links`, { title: 'Paper', url: 'https://arxiv.org/abs/1706.03762', kind: 'BOGUS' }).expect(400);
    const link = (await send('post', me, `${project.base}/links`, { title: 'Attention paper', url: 'https://arxiv.org/abs/1706.03762', kind: 'PAPER' }).expect(201)).body;
    await send('patch', me, `${project.base}/links/${link.id}`, { note: 'Core reading' }).expect(200);
    expect((await me.agent.get(`${project.base}/links`).expect(200)).body.links[0].note).toBe('Core reading');
    await send('delete', me, `${project.base}/links/${link.id}`).expect(204);
    await send('delete', me, `${project.base}/links/${link.id}`).expect(404);
  });

  it('issues a hashed, read-only, revocable supervisor link that leaks nothing private', async () => {
    const me = await register('student@example.com');
    const project = await createProject(me, 'share', 'SHR');
    await send('post', me, `${project.base}/tasks`, { title: 'Secret task title' }).expect(201);
    await send('post', me, `${project.base}/milestones`, { title: 'Interim report', dueDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10) }).expect(201);
    const monday = new Date();
    await send('put', me, `${project.base}/logbook/week/${monday.toISOString().slice(0, 10)}`, { reflection: 'Good progress this week' }).expect(200);

    await send('post', me, `${project.base}/share-links`, { label: 'x', expiresInDays: 0 }).expect(400);
    await send('post', me, `${project.base}/share-links`, { label: 'x', expiresInDays: 365 }).expect(400);
    const created = (await send('post', me, `${project.base}/share-links`, { label: 'Dr Silva', expiresInDays: 14 }).expect(201)).body;
    expect(created.token).toHaveLength(43);

    // Only a hash is stored.
    const stored = await prisma.projectShareLink.findUniqueOrThrow({ where: { id: created.id } });
    expect(stored.tokenHash).not.toContain(created.token);
    expect(stored.tokenHash).toHaveLength(64);
    expect(JSON.stringify((await me.agent.get(`${project.base}/share-links`).expect(200)).body)).not.toContain(created.token);

    // No session needed, and the response is not cacheable or indexable.
    const view = await request(app.getHttpServer()).get(`/api/share/${created.token}`).expect(200);
    expect(view.headers['cache-control']).toBe('no-store');
    expect(view.headers['x-robots-tag']).toContain('noindex');
    expect(view.body.project.name).toBe('Project SHR');
    expect(view.body.progress.total).toBe(1);
    expect(view.body.milestones[0].title).toBe('Interim report');
    expect(view.body.logbook[0].reflection).toBe('Good progress this week');
    const text = JSON.stringify(view.body);
    for (const secret of ['student@example.com', 'Secret task title', project.organizationId, project.projectId]) expect(text).not.toContain(secret);
    expect((await me.agent.get(`${project.base}/share-links`).expect(200)).body.links[0].viewCount).toBe(1);

    // Read-only: the token cannot write, and bad tokens look like missing ones.
    await request(app.getHttpServer()).post(`/api/share/${created.token}`).expect(404);
    await request(app.getHttpServer()).get('/api/share/not-a-real-token').expect(404);
    await request(app.getHttpServer()).get(`/api/share/${'A'.repeat(43)}`).expect(404);

    // Logbook can be left out.
    const slim = (await send('post', me, `${project.base}/share-links`, { label: 'Progress only', expiresInDays: 7, includeLogbook: false }).expect(201)).body;
    expect((await request(app.getHttpServer()).get(`/api/share/${slim.token}`).expect(200)).body.logbook).toBeNull();

    // Expiry and revocation both end access.
    await prisma.projectShareLink.update({ where: { id: slim.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await request(app.getHttpServer()).get(`/api/share/${slim.token}`).expect(404);
    await send('delete', me, `${project.base}/share-links/${created.id}`).expect(204);
    await request(app.getHttpServer()).get(`/api/share/${created.token}`).expect(404);
    await send('delete', me, `${project.base}/share-links/${created.id}`).expect(404);
    const statuses = (await me.agent.get(`${project.base}/share-links`).expect(200)).body.links.map((l: { status: string }) => l.status).sort();
    expect(statuses).toEqual(['EXPIRED', 'REVOKED']);
  });

  it('keeps share-link management to project managers', async () => {
    const me = await register('student@example.com');
    const other = await register('other@example.com');
    const project = await createProject(me, 'perm', 'PRM');
    await send('post', other, `${project.base}/share-links`, { label: 'x', expiresInDays: 7 }).expect(404);
    const invited = await prisma.user.findUniqueOrThrow({ where: { email: 'other@example.com' } });
    await prisma.organizationMember.create({ data: { organizationId: project.organizationId, userId: invited.id, role: 'MEMBER' } });
    await prisma.projectMember.create({ data: { organizationId: project.organizationId, projectId: project.projectId, userId: invited.id, role: 'MEMBER' } });
    await send('post', other, `${project.base}/share-links`, { label: 'x', expiresInDays: 7 }).expect(403);
    await other.agent.get(`${project.base}/share-links`).expect(403);
  });
});
