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

async function register(email: string, name: string) {
  const agent = request.agent(app.getHttpServer());
  const csrf = await agent.get('/api/auth/csrf').expect(200);
  const csrfToken = csrf.body.csrfToken as string;
  const response = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrfToken)
    .send({ email, name, password: 'SecurePassword123' })
    .expect(201);
  return { agent, csrfToken, user: response.body.user as { id: string } };
}

async function createProject(
  account: Account,
  slug: string,
  key: string,
  extra: Record<string, unknown> = {},
) {
  const organization = await account.agent
    .post('/api/organizations')
    .set('X-CSRF-Token', account.csrfToken)
    .send({ name: `Org ${slug}`, slug })
    .expect(201);
  const project = await account.agent
    .post(`/api/organizations/${organization.body.id}/projects`)
    .set('X-CSRF-Token', account.csrfToken)
    .send({ name: `Project ${key}`, key, ...extra })
    .expect(201);
  return {
    organizationId: organization.body.id as string,
    projectId: project.body.project.id as string,
  };
}

async function createTask(
  account: Account,
  ids: { organizationId: string; projectId: string },
  body: Record<string, unknown>,
) {
  const response = await account.agent
    .post(
      `/api/organizations/${ids.organizationId}/projects/${ids.projectId}/tasks`,
    )
    .set('X-CSRF-Token', account.csrfToken)
    .send(body)
    .expect(201);
  return response.body.task as { id: string; version: number };
}

const day = 86_400_000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * day).toISOString();

describe('Dashboard and My Tasks (e2e)', () => {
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

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/api/me/dashboard').expect(401);
    await request(app.getHttpServer()).get('/api/me/tasks').expect(401);
  });

  it('returns an empty dashboard for a user without projects', async () => {
    const me = await register('empty-dash@example.com', 'Empty');
    const response = await me.agent.get('/api/me/dashboard').expect(200);
    expect(response.body.projects).toEqual([]);
    expect(response.body.summary).toMatchObject({
      totalProjects: 0,
      openTasks: 0,
    });
  });

  it('summarises several projects and never includes projects the user is not a member of', async () => {
    const me = await register('dash-me@example.com', 'Dash Me');
    const stranger = await register('dash-other@example.com', 'Stranger');

    const alpha = await createProject(me, 'dash-alpha', 'ALPHA', {
      startDate: daysFromNow(-10),
      targetDate: daysFromNow(10),
      color: '#ef4444',
      pinned: true,
    });
    const beta = await createProject(me, 'dash-beta', 'BETA');
    const secret = await createProject(stranger, 'dash-secret', 'SECRET');

    // Alpha: 1 overdue (mine), 1 due soon (mine), 1 done, 1 unassigned open.
    await createTask(me, alpha, {
      title: 'Overdue thing',
      priority: 'URGENT',
      dueDate: daysFromNow(-3),
      assigneeIds: [me.user.id],
    });
    await createTask(me, alpha, {
      title: 'Due soon',
      dueDate: daysFromNow(3),
      assigneeIds: [me.user.id],
    });
    const finished = await createTask(me, alpha, { title: 'Finished' });
    await createTask(me, alpha, { title: 'Unassigned' });
    await me.agent
      .patch(
        `/api/organizations/${alpha.organizationId}/projects/${alpha.projectId}/tasks/${finished.id}`,
      )
      .set('X-CSRF-Token', me.csrfToken)
      .send({ status: 'DONE', version: finished.version })
      .expect(200);
    await createTask(me, beta, { title: 'Beta task', priority: 'LOW' });
    await createTask(stranger, secret, {
      title: 'Hidden task',
      priority: 'URGENT',
      dueDate: daysFromNow(-5),
      assigneeIds: [stranger.user.id],
    });

    const response = await me.agent.get('/api/me/dashboard').expect(200);
    const { body } = response;

    expect(body.projects.map((p: { key: string }) => p.key)).toEqual([
      'ALPHA', // pinned first
      'BETA',
    ]);
    expect(body.projects[0]).toMatchObject({
      key: 'ALPHA',
      color: '#ef4444',
      pinned: true,
      totalTasks: 4,
      doneTasks: 1,
      progressPercent: 25,
      overdueTasks: 1,
      health: 'AT_RISK',
    });
    expect(body.projects[1]).toMatchObject({
      key: 'BETA',
      totalTasks: 1,
      health: 'NOT_APPLICABLE',
    });
    expect(body.summary).toMatchObject({
      totalProjects: 2,
      openTasks: 4, // 3 in alpha + 1 in beta
      overdueTasks: 1,
      assignedToMe: 2,
      completedThisWeek: 1,
    });
    expect(body.workloadByPriority).toMatchObject({ URGENT: 1, LOW: 1 });
    expect(body.attention.map((t: { title: string }) => t.title)).toEqual([
      'Overdue thing',
    ]);
    expect(body.upcoming.map((t: { title: string }) => t.title)).toEqual([
      'Due soon',
    ]);
    expect(body.completionTrend).toHaveLength(30);
    expect(
      body.completionTrend.reduce(
        (sum: number, entry: { count: number }) => sum + entry.count,
        0,
      ),
    ).toBe(1);

    // Nothing from the stranger's project may appear anywhere in the payload.
    const serialised = JSON.stringify(body);
    expect(serialised).not.toContain('Hidden task');
    expect(serialised).not.toContain('SECRET');
    expect(serialised).not.toContain(secret.projectId);
  });

  it('sets and clears completedAt as tasks move in and out of Done', async () => {
    const me = await register('completed-at@example.com', 'Completed');
    const project = await createProject(me, 'completed-at', 'CMP');
    const task = await createTask(me, project, { title: 'Move me' });
    const url = `/api/organizations/${project.organizationId}/projects/${project.projectId}/tasks/${task.id}`;

    const done = await me.agent
      .patch(url)
      .set('X-CSRF-Token', me.csrfToken)
      .send({ status: 'DONE', version: task.version })
      .expect(200);
    const afterDone = await prisma.task.findUniqueOrThrow({
      where: { id: task.id },
    });
    expect(afterDone.completedAt).not.toBeNull();

    await me.agent
      .patch(url)
      .set('X-CSRF-Token', me.csrfToken)
      .send({ status: 'TODO', version: done.body.task.version })
      .expect(200);
    const reopened = await prisma.task.findUniqueOrThrow({
      where: { id: task.id },
    });
    expect(reopened.completedAt).toBeNull();
  });

  it('lists only my assigned tasks across projects with filters', async () => {
    const me = await register('mytasks-me@example.com', 'Me');
    const other = await register('mytasks-other@example.com', 'Other');
    const alpha = await createProject(me, 'mt-alpha', 'MTA');
    const beta = await createProject(me, 'mt-beta', 'MTB');
    const foreign = await createProject(other, 'mt-foreign', 'MTF');

    await createTask(me, alpha, {
      title: 'Late high',
      priority: 'HIGH',
      dueDate: daysFromNow(-2),
      assigneeIds: [me.user.id],
    });
    await createTask(me, beta, {
      title: 'Later low',
      priority: 'LOW',
      dueDate: daysFromNow(5),
      assigneeIds: [me.user.id],
    });
    await createTask(me, beta, { title: 'Not mine' });
    await createTask(other, foreign, {
      title: 'Foreign',
      assigneeIds: [other.user.id],
    });

    const all = await me.agent.get('/api/me/tasks').expect(200);
    expect(all.body.total).toBe(2);
    expect(all.body.tasks.map((t: { title: string }) => t.title)).toEqual([
      'Late high',
      'Later low',
    ]);
    expect(all.body.tasks[0].project).toMatchObject({ key: 'MTA' });

    const overdue = await me.agent.get('/api/me/tasks?due=overdue').expect(200);
    expect(overdue.body.tasks.map((t: { title: string }) => t.title)).toEqual([
      'Late high',
    ]);

    const byProject = await me.agent
      .get(`/api/me/tasks?projectId=${beta.projectId}`)
      .expect(200);
    expect(byProject.body.total).toBe(1);

    // A project the user is not in yields nothing rather than leaking data.
    const foreignFilter = await me.agent
      .get(`/api/me/tasks?projectId=${foreign.projectId}`)
      .expect(200);
    expect(foreignFilter.body.total).toBe(0);

    await me.agent.get('/api/me/tasks?priority=NOPE').expect(400);
    await me.agent.get('/api/me/tasks?projectId=not-a-uuid').expect(400);
  });

  it('validates the new project fields', async () => {
    const me = await register('proj-fields@example.com', 'Fields');
    const project = await createProject(me, 'proj-fields', 'PFD');
    const url = `/api/organizations/${project.organizationId}/projects/${project.projectId}`;

    const updated = await me.agent
      .patch(url)
      .set('X-CSRF-Token', me.csrfToken)
      .send({
        status: 'ON_HOLD',
        color: '#22c55e',
        pinned: true,
        startDate: daysFromNow(-1),
        targetDate: daysFromNow(30),
      })
      .expect(200);
    expect(updated.body.project).toMatchObject({
      status: 'ON_HOLD',
      color: '#22c55e',
      pinned: true,
    });

    await me.agent
      .patch(url)
      .set('X-CSRF-Token', me.csrfToken)
      .send({ color: 'red' })
      .expect(400);
    await me.agent
      .patch(url)
      .set('X-CSRF-Token', me.csrfToken)
      .send({ status: 'DONE' })
      .expect(400);
  });
});
