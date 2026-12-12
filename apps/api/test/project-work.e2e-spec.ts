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

async function createProject(account: Account, slug: string, key: string, extra: Record<string, unknown> = {}) {
  const organization = await account.agent.post('/api/organizations').set('X-CSRF-Token', account.csrfToken).send({ name: `Org ${slug}`, slug }).expect(201);
  const project = await account.agent.post(`/api/organizations/${organization.body.id}/projects`).set('X-CSRF-Token', account.csrfToken).send({ name: `Project ${key}`, key, ...extra }).expect(201);
  const base = `/api/organizations/${organization.body.id}/projects/${project.body.project.id}`;
  return { base, organizationId: organization.body.id as string, projectId: project.body.project.id as string };
}

const send = (method: 'post' | 'patch' | 'put' | 'delete', a: Account, url: string, body?: object) =>
  a.agent[method](url).set('X-CSRF-Token', a.csrfToken).send(body ?? {});

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

describe('Project work: templates, milestones, time and logbook (e2e)', () => {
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

  it('requires authentication', async () => {
    const server = request(app.getHttpServer());
    await server.get('/api/project-templates').expect(401);
    await server.get('/api/me/timer').expect(401);
    await server.get('/api/organizations/00000000-0000-4000-8000-000000000000/projects/00000000-0000-4000-8000-000000000001/milestones').expect(401);
  });

  it('creates a project from a template with labels, starter tasks and milestones', async () => {
    const me = await register('student@example.com');
    const templates = await me.agent.get('/api/project-templates').expect(200);
    expect(templates.body.templates.map((template: { id: string }) => template.id)).toContain('final-year-project');

    const project = await createProject(me, 'fyp', 'FYP', { templateId: 'final-year-project', startDate: `${day(0)}T00:00:00.000Z` });
    const tasks = await me.agent.get(`${project.base}/tasks`).expect(200);
    expect(tasks.body.tasks.length).toBeGreaterThanOrEqual(8);
    const labels = await me.agent.get(`${project.base}/labels`).expect(200);
    expect(labels.body.labels.map((label: { name: string }) => label.name)).toEqual(expect.arrayContaining(['Research', 'Supervisor']));

    const milestones = await me.agent.get(`${project.base}/milestones`).expect(200);
    expect(milestones.body.milestones.map((m: { title: string }) => m.title)).toContain('Viva / demo');

    // The next task created by hand continues the numbering instead of colliding.
    const created = await send('post', me, `${project.base}/tasks`, { title: 'My own task' }).expect(201);
    expect(created.body.task.number).toBe(9);

    await send('post', me, `/api/organizations/${project.organizationId}/projects`, { name: 'Bad', key: 'BAD', templateId: 'nope' }).expect(400);
  });

  it('tracks milestones with countdowns and completes them', async () => {
    const me = await register('student@example.com');
    const project = await createProject(me, 'thesis', 'THS');
    const soon = (await send('post', me, `${project.base}/milestones`, { title: 'Interim report', dueDate: day(3) }).expect(201)).body.milestone;
    await send('post', me, `${project.base}/milestones`, { title: 'Late thing', dueDate: day(-2) }).expect(201);
    await send('post', me, `${project.base}/milestones`, { title: 'Viva', dueDate: day(90) }).expect(201);

    expect(soon).toMatchObject({ state: 'DUE_SOON', daysLeft: 3 });
    const list = (await me.agent.get(`${project.base}/milestones`).expect(200)).body.milestones;
    expect(list.map((m: { title: string }) => m.title)).toEqual(['Late thing', 'Interim report', 'Viva']);
    expect(list[0].state).toBe('OVERDUE');

    const done = await send('patch', me, `${project.base}/milestones/${list[0].id}`, { completed: true }).expect(200);
    expect(done.body.milestone.state).toBe('COMPLETED');

    const dashboard = await me.agent.get('/api/me/dashboard').expect(200);
    const titles = dashboard.body.milestones.map((m: { title: string }) => m.title);
    expect(titles).toEqual(['Interim report']); // completed and far-future ones are left out
    expect(dashboard.body.milestones[0].daysLeft).toBe(3);

    await send('delete', me, `${project.base}/milestones/${soon.id}`).expect(204);
    await send('post', me, `${project.base}/milestones`, { title: 'x', dueDate: day(1) }).expect(400);
    await send('post', me, `${project.base}/milestones`, { title: 'Bad date', dueDate: '2026-13-45' }).expect(400);
  });

  it('runs a timer, logs time by hand and reports the week', async () => {
    const me = await register('student@example.com');
    const project = await createProject(me, 'build', 'BLD');
    const task = (await send('post', me, `${project.base}/tasks`, { title: 'Write parser' }).expect(201)).body.task;

    const started = await send('post', me, `${project.base}/time/timer`, { taskId: task.id, note: 'Parser' }).expect(201);
    expect(started.body.timer).toMatchObject({ running: true });
    expect((await me.agent.get('/api/me/timer').expect(200)).body.timer.id).toBe(started.body.timer.id);

    // Starting another timer stops the first one; only one is ever running.
    const second = await send('post', me, `${project.base}/time/timer`, {}).expect(201);
    expect(await prisma.timeEntry.count({ where: { timerStartedAt: { not: null } } })).toBe(1);
    const stopped = await send('post', me, `${project.base}/time/${second.body.timer.id}/stop`).expect(200);
    expect(stopped.body.entry).toMatchObject({ running: false });
    expect(stopped.body.entry.minutes).toBeGreaterThanOrEqual(1);
    await send('post', me, `${project.base}/time/${second.body.timer.id}/stop`).expect(400);
    expect((await me.agent.get('/api/me/timer').expect(200)).body.timer).toBeNull();

    await send('post', me, `${project.base}/time`, { taskId: task.id, minutes: 90, workedOn: day(0), note: 'Pairing' }).expect(201);
    const week = (await me.agent.get(`${project.base}/time`).expect(200)).body;
    expect(week.totalMinutes).toBeGreaterThanOrEqual(91);
    expect(week.byDay).toHaveLength(7);
    expect(week.byTask[0]).toMatchObject({ taskId: task.id });

    await send('post', me, `${project.base}/time`, { minutes: 30, workedOn: day(2) }).expect(400); // future
    await send('post', me, `${project.base}/time`, { minutes: 0 }).expect(400);
    await send('post', me, `${project.base}/time`, { minutes: 30, taskId: '00000000-0000-4000-8000-000000000000' }).expect(404);
  });

  it('keeps time entries private to their owner', async () => {
    const me = await register('student@example.com');
    const other = await register('other@example.com');
    const project = await createProject(me, 'mine', 'MIN');
    const entry = (await send('post', me, `${project.base}/time`, { minutes: 45 }).expect(201)).body.entry;

    // A non-member cannot even reach the project.
    await other.agent.get(`${project.base}/time`).expect(404);
    await send('delete', other, `${project.base}/time/${entry.id}`).expect(404);

    // A member of the project still cannot touch someone else's entry.
    const invitedUser = await prisma.user.findUniqueOrThrow({ where: { email: 'other@example.com' } });
    await prisma.organizationMember.create({ data: { organizationId: project.organizationId, userId: invitedUser.id, role: 'MEMBER' } });
    await prisma.projectMember.create({ data: { organizationId: project.organizationId, projectId: project.projectId, userId: invitedUser.id, role: 'MEMBER' } });
    await send('delete', other, `${project.base}/time/${entry.id}`).expect(404);
    await send('patch', other, `${project.base}/time/${entry.id}`, { minutes: 5 }).expect(404);
    expect((await other.agent.get(`${project.base}/time`).expect(200)).body.totalMinutes).toBe(0);
    expect((await me.agent.get(`${project.base}/time`).expect(200)).body.totalMinutes).toBe(45);

    // Members read milestones but cannot change them (project managers only).
    await other.agent.get(`${project.base}/milestones`).expect(200);
    await send('post', other, `${project.base}/milestones`, { title: 'Nope', dueDate: day(5) }).expect(403);
  });

  it('builds a weekly logbook from tasks, time and milestones plus a reflection', async () => {
    const me = await register('student@example.com');
    const project = await createProject(me, 'log', 'LOG');
    const task = (await send('post', me, `${project.base}/tasks`, { title: 'Finish chapter' }).expect(201)).body.task;
    await send('patch', me, `${project.base}/tasks/${task.id}`, { status: 'DONE', version: task.version }).expect(200);
    await send('post', me, `${project.base}/time`, { minutes: 120, workedOn: day(0) }).expect(201);
    await send('post', me, `${project.base}/milestones`, { title: 'Draft done', dueDate: day(0) }).expect(201);

    const week = (await me.agent.get(`${project.base}/logbook/week`).expect(200)).body;
    expect(week.tasksCompleted.map((t: { title: string }) => t.title)).toEqual(['Finish chapter']);
    expect(week.timeMinutes).toBe(120);
    expect(week.milestones.map((m: { title: string }) => m.title)).toEqual(['Draft done']);
    expect(week.reflection).toBe('');

    const saved = await send('put', me, `${project.base}/logbook/week/${week.weekStart}`, { reflection: 'Good week. Chapter 2 done.' }).expect(200);
    expect(saved.body.reflection).toContain('Good week');
    expect((await me.agent.get(`${project.base}/logbook/week?week=${week.weekStart}`).expect(200)).body.reflection).toContain('Chapter 2');

    const weeks = (await me.agent.get(`${project.base}/logbook?weeks=4`).expect(200)).body.weeks;
    expect(weeks).toHaveLength(4);
    expect(weeks[0]).toMatchObject({ weekStart: week.weekStart, timeMinutes: 120, tasksCompleted: 1, hasReflection: true });

    await send('put', me, `${project.base}/logbook/week/${week.weekStart}`, { reflection: '' }).expect(200);
    expect((await me.agent.get(`${project.base}/logbook/week`).expect(200)).body.reflection).toBe('');
    await send('put', me, `${project.base}/logbook/week/not-a-date`, { reflection: 'x' }).expect(400);
  });
});
