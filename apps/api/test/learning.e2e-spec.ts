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
  await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrfToken)
    .send({ email, name: 'Learner', password: 'SecurePassword123' })
    .expect(201);
  return { agent, csrfToken };
}

const post = (a: Account, path: string, body: object = {}) =>
  a.agent.post(`/api/me/${path}`).set('X-CSRF-Token', a.csrfToken).send(body);
const patch = (a: Account, path: string, body: object) =>
  a.agent.patch(`/api/me/${path}`).set('X-CSRF-Token', a.csrfToken).send(body);
const del = (a: Account, path: string) =>
  a.agent.delete(`/api/me/${path}`).set('X-CSRF-Token', a.csrfToken);
const get = (a: Account, path: string) => a.agent.get(`/api/me/${path}`);

const today = () => new Date().toISOString().slice(0, 10);
const daysFromToday = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

describe('Skills and learning (e2e)', () => {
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

  it('requires authentication on every learning route', async () => {
    const server = request(app.getHttpServer());
    for (const path of ['courses', 'learning', 'study-sessions', 'learning-goals', 'certificates', 'skills', 'skill-roles']) {
      await server.get(`/api/me/${path}`).expect(401);
    }
  });

  it('runs a Coursera course from planned to completed with modules, study time and a certificate', async () => {
    const me = await register('learner@example.com');
    const skill = (await post(me, 'skills', { name: 'SQL', category: 'DATABASE', level: 2, targetLevel: 4 }).expect(201)).body.skill;

    const created = await post(me, 'courses', {
      title: 'Google Data Analytics',
      provider: 'COURSERA',
      url: 'https://www.coursera.org/professional-certificates/google-data-analytics',
      estimatedHours: 120,
      modules: ['Foundations', 'Ask questions', 'Prepare data'],
      skillIds: [skill.id],
    }).expect(201);
    const course = created.body.course;
    expect(course).toMatchObject({
      status: 'PLANNED',
      progressPercent: 0,
      moduleCount: 3,
      modulesDone: 0,
      nextModule: { title: 'Foundations' },
    });
    expect(course.skills).toEqual([expect.objectContaining({ name: 'SQL' })]);

    // Ticking a module recomputes progress and starts the course.
    const first = course.modules[0].id as string;
    const ticked = await patch(me, `courses/${course.id}/modules/${first}`, { completed: true }).expect(200);
    expect(ticked.body.course).toMatchObject({ status: 'IN_PROGRESS', progressPercent: 33, modulesDone: 1 });
    expect(ticked.body.course.nextModule.title).toBe('Ask questions');

    // Progress cannot be typed in when modules drive it.
    const manual = await patch(me, `courses/${course.id}`, { progressPercent: 90 }).expect(400);
    expect(manual.body.code).toBe('COURSE_PROGRESS_FROM_MODULES');

    // Study time counts towards the course, the streak and the week.
    await post(me, 'study-sessions', { courseId: course.id, minutes: 90, note: 'Module 1' }).expect(201);
    await post(me, 'study-sessions', { courseId: course.id, minutes: 30, studiedOn: daysFromToday(-1) }).expect(201);
    const future = await post(me, 'study-sessions', { minutes: 30, studiedOn: daysFromToday(2) }).expect(400);
    expect(future.body.code).toBe('STUDY_DATE_IN_FUTURE');

    const completed = await patch(me, `courses/${course.id}`, { status: 'COMPLETED' }).expect(200);
    expect(completed.body.course).toMatchObject({ status: 'COMPLETED', progressPercent: 100, loggedMinutes: 120 });
    expect(completed.body.course.completedAt).not.toBeNull();

    const reopened = await patch(me, `courses/${course.id}`, { status: 'IN_PROGRESS' }).expect(200);
    expect(reopened.body.course.completedAt).toBeNull();
    await patch(me, `courses/${course.id}`, { status: 'COMPLETED' }).expect(200);

    // Certificate with its verification link, tied to the course and skill.
    const certificate = await post(me, 'certificates', {
      title: 'Google Data Analytics Professional Certificate',
      issuer: 'Coursera',
      issueDate: today(),
      credentialId: 'ABC123XYZ',
      verifyUrl: 'https://coursera.org/verify/ABC123XYZ',
      courseId: course.id,
      skillIds: [skill.id],
    }).expect(201);
    expect(certificate.body.certificate).toMatchObject({
      course: { id: course.id },
      expiryStatus: 'NONE',
      verifyUrl: 'https://coursera.org/verify/ABC123XYZ',
    });

    // Levelling up records why; the skill now shows its evidence.
    const levelled = await post(me, `skills/${skill.id}/level`, { level: 3, reason: 'Completed Google Data Analytics' }).expect(200);
    expect(levelled.body.skill).toMatchObject({ level: 3, evidenceCount: 2 });
    expect(levelled.body.skill.history.map((entry: { level: number }) => entry.level)).toEqual([2, 3]);

    const summary = (await get(me, 'learning').expect(200)).body;
    expect(summary.streak).toEqual({ current: 2, longest: 2 });
    expect(summary.minutesLast7Days).toBe(120);
    expect(summary.courseCounts).toMatchObject({ COMPLETED: 1 });
    expect(summary.certificates.issuedThisYear).toBe(1);
    expect(summary.skills).toMatchObject({ total: 1, improvedLast90Days: 1 });
    expect(summary.studyByDay).toHaveLength(28);
  });

  it('tracks goals against real progress', async () => {
    const me = await register('goals@example.com');
    await post(me, 'study-sessions', { minutes: 150 }).expect(201);
    const created = await post(me, 'learning-goals', { type: 'WEEKLY_STUDY_HOURS', target: 5 }).expect(201);
    expect(created.body.goals[0].progress).toEqual({ current: 2.5, target: 5, percent: 50, unit: 'hours' });

    const dated = await post(me, 'learning-goals', { type: 'WEEKLY_STUDY_HOURS', target: 5, dueDate: daysFromToday(5) }).expect(400);
    expect(dated.body.code).toBe('GOAL_DUE_DATE_NOT_ALLOWED');

    const course = (await post(me, 'courses', { title: 'Finish me', status: 'IN_PROGRESS' }).expect(201)).body.course;
    await post(me, 'learning-goals', { type: 'COURSES_COMPLETED', target: 1, dueDate: daysFromToday(30) }).expect(201);
    await patch(me, `courses/${course.id}`, { status: 'COMPLETED' }).expect(200);
    const goals = (await get(me, 'learning-goals').expect(200)).body.goals;
    const coursesGoal = goals.find((goal: { type: string }) => goal.type === 'COURSES_COMPLETED');
    expect(coursesGoal.progress).toMatchObject({ current: 1, percent: 100, unit: 'courses' });

    await del(me, `learning-goals/${coursesGoal.id}`).expect(204);
    await del(me, `learning-goals/${coursesGoal.id}`).expect(404);
  });

  it('flags certificates that expire soon and validates dates and links', async () => {
    const me = await register('certs@example.com');
    const soon = await post(me, 'certificates', {
      title: 'Cloud Practitioner',
      issuer: 'AWS',
      issueDate: daysFromToday(-700),
      expiryDate: daysFromToday(20),
      kind: 'EXAM',
    }).expect(201);
    expect(soon.body.certificate.expiryStatus).toBe('EXPIRING_SOON');

    const expired = await post(me, 'certificates', {
      title: 'Old workshop', issuer: 'Uni', issueDate: daysFromToday(-900), expiryDate: daysFromToday(-5), kind: 'WORKSHOP',
    }).expect(201);
    expect(expired.body.certificate.expiryStatus).toBe('EXPIRED');

    const summary = (await get(me, 'learning').expect(200)).body;
    expect(summary.certificates.needingAttention.map((entry: { expiryStatus: string }) => entry.expiryStatus).sort())
      .toEqual(['EXPIRED', 'EXPIRING_SOON']);

    // Script-injection and bad data are rejected.
    for (const verifyUrl of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://example.com/file', 'not a url']) {
      await post(me, 'certificates', { title: 'Bad link', issuer: 'Example Uni', issueDate: today(), verifyUrl }).expect(400);
    }
    const backwards = await post(me, 'certificates', {
      title: 'Backwards', issuer: 'Example Uni', issueDate: today(), expiryDate: daysFromToday(-3),
    }).expect(400);
    expect(backwards.body.code).toBe('CERTIFICATE_DATES_INVALID');
    await post(me, 'certificates', { title: 'No date', issuer: 'Example Uni' }).expect(400);
    await post(me, 'certificates', { title: 'Impossible', issuer: 'Example Uni', issueDate: '2026-02-31' }).expect(400);
  });

  it('manages skills, level history, suggestions and the target-role gap check', async () => {
    const me = await register('skills@example.com');
    const sql = (await post(me, 'skills', { name: 'SQL', category: 'DATABASE', level: 2, targetLevel: 4 }).expect(201)).body.skill;
    await post(me, 'skills', { name: 'Python', category: 'LANGUAGE', level: 3 }).expect(201);

    const duplicate = await post(me, 'skills', { name: ' sql ', category: 'DATABASE', level: 1 }).expect(409);
    expect(duplicate.body.code).toBe('SKILL_EXISTS');
    await post(me, 'skills', { name: 'Rust', category: 'LANGUAGE', level: 6 }).expect(400);
    await post(me, 'skills', { name: 'Go', category: 'MAGIC', level: 2 }).expect(400);
    const lowTarget = await post(me, 'skills', { name: 'Go', category: 'LANGUAGE', level: 3, targetLevel: 2 }).expect(400);
    expect(lowTarget.body.code).toBe('SKILL_TARGET_BELOW_LEVEL');

    const unchanged = await post(me, `skills/${sql.id}/level`, { level: 2 }).expect(400);
    expect(unchanged.body.code).toBe('SKILL_LEVEL_UNCHANGED');

    // SQL is below its target with no course lined up, so it is suggested.
    const listed = (await get(me, 'skills').expect(200)).body;
    expect(listed.suggestions).toEqual([expect.objectContaining({ skillId: sql.id })]);

    await post(me, 'courses', { title: 'SQL for Data Science', status: 'IN_PROGRESS', skillIds: [sql.id] }).expect(201);
    expect((await get(me, 'skills').expect(200)).body.suggestions).toEqual([]);

    const gap = (await get(me, 'skills/gap-analysis?role=data-analyst').expect(200)).body;
    const byName = Object.fromEntries(gap.items.map((item: { skill: string }) => [item.skill, item]));
    expect(byName.SQL).toMatchObject({ status: 'BELOW', current: 2, required: 4, hasActiveCourse: true });
    expect(byName.Python).toMatchObject({ status: 'MET', current: 3 });
    expect(byName.Statistics).toMatchObject({ status: 'MISSING', current: null });
    expect(gap.metCount).toBe(1);

    await get(me, 'skills/gap-analysis?role=wizard').expect(404);
    const roles = (await get(me, 'skill-roles').expect(200)).body.roles;
    expect(roles.map((role: { slug: string }) => role.slug)).toContain('data-analyst');

    await patch(me, `skills/${sql.id}`, { name: 'PostgreSQL' }).expect(200);
    await del(me, `skills/${sql.id}`).expect(204);
    await get(me, `skills/${sql.id}`).expect(404);
  });

  it("never lets one user read, change, delete or link to another user's learning data", async () => {
    const alice = await register('alice-learning@example.com');
    const mallory = await register('mallory-learning@example.com');

    const skill = (await post(alice, 'skills', { name: 'Secret skill', category: 'DOMAIN', level: 3 }).expect(201)).body.skill;
    const course = (await post(alice, 'courses', { title: 'Private course', modules: ['M1'] }).expect(201)).body.course;
    const certificate = (await post(alice, 'certificates', { title: 'Private cert', issuer: 'Alice U', issueDate: today() }).expect(201)).body.certificate;
    const session = (await post(alice, 'study-sessions', { minutes: 45, courseId: course.id }).expect(201)).body.session;
    const goal = (await post(alice, 'learning-goals', { type: 'WEEKLY_STUDY_HOURS', target: 3 }).expect(201)).body.goals[0];

    // Reads: 404, never 403, so existence is not revealed.
    await get(mallory, `courses/${course.id}`).expect(404);
    await get(mallory, `certificates/${certificate.id}`).expect(404);
    await get(mallory, `skills/${skill.id}`).expect(404);

    // Writes and deletes.
    await patch(mallory, `courses/${course.id}`, { title: 'Hacked' }).expect(404);
    await patch(mallory, `courses/${course.id}/modules/${course.modules[0].id}`, { completed: true }).expect(404);
    await post(mallory, `courses/${course.id}/modules`, { title: 'Injected' }).expect(404);
    await patch(mallory, `certificates/${certificate.id}`, { title: 'Hacked' }).expect(404);
    await patch(mallory, `skills/${skill.id}`, { name: 'Hacked' }).expect(404);
    await post(mallory, `skills/${skill.id}/level`, { level: 5 }).expect(404);
    await del(mallory, `courses/${course.id}`).expect(404);
    await del(mallory, `certificates/${certificate.id}`).expect(404);
    await del(mallory, `skills/${skill.id}`).expect(404);
    await del(mallory, `study-sessions/${session.id}`).expect(404);
    await del(mallory, `learning-goals/${goal.id}`).expect(404);

    // Linking Alice's records into Mallory's own data is refused.
    await post(mallory, 'courses', { title: 'Mine', skillIds: [skill.id] }).expect(404);
    await post(mallory, 'certificates', { title: 'Mine', issuer: 'Example Uni', issueDate: today(), courseId: course.id }).expect(404);
    await post(mallory, 'certificates', { title: 'Mine', issuer: 'Example Uni', issueDate: today(), skillIds: [skill.id] }).expect(404);
    await post(mallory, 'skills', { name: 'Mine', category: 'TOOLING', level: 1, courseIds: [course.id] }).expect(404);
    await post(mallory, 'study-sessions', { minutes: 10, courseId: course.id }).expect(404);

    // Lists and summaries stay empty.
    expect((await get(mallory, 'courses').expect(200)).body.courses).toEqual([]);
    expect((await get(mallory, 'certificates').expect(200)).body.certificates).toEqual([]);
    expect((await get(mallory, 'skills').expect(200)).body.skills).toEqual([]);
    expect((await get(mallory, 'study-sessions').expect(200)).body.sessions).toEqual([]);
    const summary = (await get(mallory, 'learning').expect(200)).body;
    expect(summary).toMatchObject({ minutesLast7Days: 0, goals: [], activeCourses: [] });

    // Alice's data is untouched.
    const intact = (await get(alice, `courses/${course.id}`).expect(200)).body.course;
    expect(intact).toMatchObject({ title: 'Private course', moduleCount: 1, modulesDone: 0 });
    expect((await get(alice, `skills/${skill.id}`).expect(200)).body.skill.name).toBe('Secret skill');
  });

  it('validates course input and enforces date order', async () => {
    const me = await register('course-validation@example.com');
    await post(me, 'courses', { title: 'x' }).expect(400);
    await post(me, 'courses', { title: 'Valid title', provider: 'TIKTOK' }).expect(400);
    await post(me, 'courses', { title: 'Valid title', url: 'javascript:alert(1)' }).expect(400);
    await post(me, 'courses', { title: 'Valid title', progressPercent: 101 }).expect(400);
    await post(me, 'courses', { title: 'Valid title', modules: [''] }).expect(400);
    const order = await post(me, 'courses', { title: 'Valid title', startDate: '2026-06-10', targetDate: '2026-06-01' }).expect(400);
    expect(order.body.code).toBe('COURSE_DATES_INVALID');
    await get(me, 'courses/not-a-uuid').expect(400);
    await get(me, 'courses?status=NOPE').expect(400);

    const manual = (await post(me, 'courses', { title: 'No modules', status: 'IN_PROGRESS', progressPercent: 40 }).expect(201)).body.course;
    expect(manual.progressPercent).toBe(40);
    const adjusted = await patch(me, `courses/${manual.id}`, { progressPercent: 55 }).expect(200);
    expect(adjusted.body.course.progressPercent).toBe(55);
    await del(me, `courses/${manual.id}`).expect(204);
    await get(me, `courses/${manual.id}`).expect(404);
  });
});
