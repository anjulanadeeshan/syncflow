/**
 * Demo data for local development, screenshots and the portfolio demo.
 *
 *   npm run db:seed            (from the repository root)
 *
 * Creates (or recreates) one demo account with a personal workspace, five
 * projects in different states, labels, tasks, subtasks, comments, and about
 * 30 days of backdated completions and activity so the dashboard charts look
 * real. It writes straight to the database so timestamps can be backdated.
 *
 * Safe to re-run: the previous demo account and its workspace are replaced.
 * It never touches other users. It refuses to run in production.
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import { PrismaClient } from '../generated/prisma/client.js';
import { localDateString } from '../modules/dashboard/dashboard.time.js';
import { addDays } from '../modules/learning/learning.stats.js';
import { mondayOf } from '../modules/project-work/week.js';
import { DEFAULT_WORKFLOW_COLUMNS } from '../modules/projects/project.types.js';

const DEMO_EMAIL = process.env.SEED_DEMO_EMAIL ?? 'demo@syncflow.local';
const DAY = 86_400_000;

type Kind = 'todo' | 'doing' | 'review' | 'done';
interface TaskSpec {
  title: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  kind: Kind;
  /** Days from now (negative = overdue). Omit for no due date. */
  due?: number;
  /** For done tasks: how many days ago it was completed. */
  doneDaysAgo?: number;
  labels?: string[];
  subtasks?: Array<[title: string, done: boolean]>;
  comment?: string;
  unassigned?: boolean;
}
interface ProjectSpec {
  name: string;
  key: string;
  color: string;
  status: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
  pinned?: boolean;
  description: string;
  startOffset?: number;
  targetOffset?: number;
  labels: Array<[name: string, color: string]>;
  tasks: TaskSpec[];
}

const PROJECTS: ProjectSpec[] = [
  {
    name: 'Final Year Thesis',
    key: 'THS',
    color: '#8b5cf6',
    status: 'ACTIVE',
    pinned: true,
    description: 'Dissertation on scalable task scheduling, due before the viva.',
    startOffset: -75,
    targetOffset: 50,
    labels: [['Writing', '#8b5cf6'], ['Research', '#3b82f6'], ['Admin', '#64748b']],
    tasks: [
      { title: 'Choose research topic', priority: 'HIGH', kind: 'done', doneDaysAgo: 28, labels: ['Research'] },
      { title: 'Submit project proposal', priority: 'HIGH', kind: 'done', doneDaysAgo: 24, labels: ['Admin'] },
      { title: 'Ethics approval form', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 19, labels: ['Admin'] },
      { title: 'Literature review: scheduling algorithms', priority: 'HIGH', kind: 'done', doneDaysAgo: 11, labels: ['Research', 'Writing'], subtasks: [['Collect 30 papers', true], ['Summarise top 10', true], ['Write comparison table', true]] },
      { title: 'Write methodology chapter', priority: 'URGENT', kind: 'doing', due: 0, labels: ['Writing'], subtasks: [['Describe experiment setup', true], ['Justify dataset choice', false], ['Add limitations', false]], comment: 'Supervisor wants the dataset justification expanded before Friday.' },
      { title: 'Collect survey responses', priority: 'MEDIUM', kind: 'doing', due: 4, labels: ['Research'] },
      { title: 'Implement prototype scheduler', priority: 'HIGH', kind: 'review', due: -2, labels: ['Research'], comment: 'Needs a second pass on the priority-queue edge cases.' },
      { title: 'Prepare interim presentation slides', priority: 'MEDIUM', kind: 'todo', due: 9, labels: ['Admin'] },
      { title: 'Supervisor meeting prep', priority: 'LOW', kind: 'todo', due: 6, labels: ['Admin'] },
      { title: 'Results and analysis chapter', priority: 'HIGH', kind: 'todo', due: 22, labels: ['Writing'] },
      { title: 'Final report formatting and references', priority: 'MEDIUM', kind: 'todo', due: 38, labels: ['Writing'] },
      { title: 'Viva rehearsal', priority: 'LOW', kind: 'todo', due: 48, unassigned: true },
    ],
  },
  {
    name: 'Portfolio Website',
    key: 'WEB',
    color: '#22c55e',
    status: 'ACTIVE',
    description: 'Personal site with case studies, built with Next.js.',
    startOffset: -35,
    targetOffset: -3,
    labels: [['Design', '#ec4899'], ['Frontend', '#22c55e'], ['Content', '#f59e0b']],
    tasks: [
      { title: 'Design homepage layout', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 26, labels: ['Design'] },
      { title: 'Build project grid', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 21, labels: ['Frontend'] },
      { title: 'Dark mode', priority: 'LOW', kind: 'done', doneDaysAgo: 15, labels: ['Frontend'] },
      { title: 'Responsive navigation', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 9, labels: ['Frontend'] },
      { title: 'Write case study: SyncFlow', priority: 'HIGH', kind: 'doing', due: -1, labels: ['Content'], subtasks: [['Outline problem and approach', true], ['Add architecture diagram', false]] },
      { title: 'Deploy to hosting', priority: 'HIGH', kind: 'todo', due: -6, labels: ['Frontend'] },
      { title: 'Add contact form', priority: 'LOW', kind: 'todo', due: 2, labels: ['Frontend'] },
      { title: 'Lighthouse accessibility pass', priority: 'MEDIUM', kind: 'todo', due: 7, labels: ['Frontend'] },
    ],
  },
  {
    name: 'Cloud Computing Labs',
    key: 'CLD',
    color: '#f59e0b',
    status: 'ACTIVE',
    description: 'Weekly lab exercises and the capstone for the cloud certificate.',
    labels: [['Lab', '#f59e0b'], ['Quiz', '#a855f7']],
    tasks: [
      { title: 'Lab 1: virtual machines', priority: 'LOW', kind: 'done', doneDaysAgo: 20, labels: ['Lab'] },
      { title: 'Lab 2: storage and buckets', priority: 'LOW', kind: 'done', doneDaysAgo: 13, labels: ['Lab'] },
      { title: 'Module 2 quiz', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 6, labels: ['Quiz'] },
      { title: 'Lab 3: networking', priority: 'MEDIUM', kind: 'doing', due: 1, labels: ['Lab'] },
      { title: 'Lab 4: autoscaling', priority: 'MEDIUM', kind: 'todo', due: 8, labels: ['Lab'] },
      { title: 'Capstone quiz', priority: 'HIGH', kind: 'todo', due: 14, labels: ['Quiz'] },
    ],
  },
  {
    name: 'SyncFlow',
    key: 'SYN',
    color: '#3b82f6',
    status: 'ACTIVE',
    description: 'This project: a task management platform built as a portfolio piece.',
    startOffset: -90,
    targetOffset: 25,
    labels: [['Backend', '#3b82f6'], ['Frontend', '#22c55e'], ['DevOps', '#f97316']],
    tasks: [
      { title: 'Authentication and sessions', priority: 'URGENT', kind: 'done', doneDaysAgo: 29, labels: ['Backend'] },
      { title: 'Organizations and invitations', priority: 'HIGH', kind: 'done', doneDaysAgo: 25, labels: ['Backend'] },
      { title: 'Projects and tasks API', priority: 'HIGH', kind: 'done', doneDaysAgo: 20, labels: ['Backend'] },
      { title: 'Kanban board with drag and drop', priority: 'HIGH', kind: 'done', doneDaysAgo: 14, labels: ['Frontend'] },
      { title: 'Comments and activity log', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 10, labels: ['Backend'] },
      { title: 'Password reset and profile', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 4, labels: ['Backend', 'Frontend'] },
      { title: 'Cross-project dashboard', priority: 'HIGH', kind: 'done', doneDaysAgo: 1, labels: ['Frontend'] },
      { title: 'GitHub Actions pipeline', priority: 'MEDIUM', kind: 'done', doneDaysAgo: 3, labels: ['DevOps'] },
      { title: 'Skills and learning tracker', priority: 'HIGH', kind: 'doing', due: 12, labels: ['Backend', 'Frontend'] },
      { title: 'Playwright end-to-end tests', priority: 'MEDIUM', kind: 'todo', due: 18, labels: ['DevOps'] },
      { title: 'Deploy live demo', priority: 'MEDIUM', kind: 'todo', due: 24, labels: ['DevOps'] },
    ],
  },
  {
    name: 'Hackathon Prep',
    key: 'HCK',
    color: '#ec4899',
    status: 'PLANNING',
    description: 'Team signup and idea shortlist for the spring hackathon.',
    startOffset: 14,
    targetOffset: 40,
    labels: [['Idea', '#ec4899']],
    tasks: [
      { title: 'Shortlist three project ideas', priority: 'MEDIUM', kind: 'todo', due: 16, labels: ['Idea'] },
      { title: 'Recruit teammates', priority: 'LOW', kind: 'todo', due: 20 },
    ],
  },
];

/** Small deterministic generator so re-seeding produces the same hours. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

function createClient(): PrismaClient {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (process.env.DATABASE_USE_LIBPQ_SSL_COMPAT === 'true') {
    url.searchParams.set('uselibpqcompat', 'true');
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
}

/** Milestones, a fortnight of tracked time and a couple of logbook reflections. */
async function seedProjectWork(
  prisma: PrismaClient,
  organizationId: string,
  userId: string,
  projectIds: Map<string, string>,
  random: () => number,
) {
  const today = localDateString(new Date(), 'Asia/Colombo');
  const due = (offset: number) => new Date(`${addDays(today, offset)}T00:00:00.000Z`);
  const id = (key: string) => projectIds.get(key)!;

  const milestones = [
    { key: 'THS', title: 'Proposal approved', offset: -60, done: true },
    { key: 'THS', title: 'Literature review done', offset: -20, done: true },
    { key: 'THS', title: 'Interim report', offset: 9, done: false },
    { key: 'THS', title: 'Prototype demo', offset: 30, done: false },
    { key: 'THS', title: 'Final report submitted', offset: 75, done: false },
    { key: 'THS', title: 'Viva', offset: 90, done: false },
    { key: 'SYN', title: 'Public demo online', offset: 21, done: false },
    { key: 'CLD', title: 'Capstone quiz', offset: 5, done: false },
    { key: 'WEB', title: 'Portfolio launch', offset: -3, done: false },
  ];
  await prisma.milestone.createMany({
    data: milestones.map((milestone) => ({
      organizationId,
      projectId: id(milestone.key),
      title: milestone.title,
      dueDate: due(milestone.offset),
      completedAt: milestone.done ? new Date(Date.now() + (milestone.offset + 1) * DAY) : null,
    })),
  });

  let timeEntries = 0;
  for (let daysAgo = 0; daysAgo < 14; daysAgo += 1) {
    const weekday = new Date(`${addDays(today, -daysAgo)}T00:00:00Z`).getUTCDay();
    if ((weekday === 0 || weekday === 6) && random() > 0.4) continue;
    for (const key of ['THS', 'SYN']) {
      if (random() > 0.6) continue;
      await prisma.timeEntry.create({
        data: {
          organizationId,
          projectId: id(key),
          userId,
          workedOn: due(-daysAgo),
          minutes: 30 + Math.floor(random() * 8) * 15,
          note: key === 'THS' ? 'Thesis writing' : 'SyncFlow development',
        },
      });
      timeEntries += 1;
    }
  }

  const thisWeek = mondayOf(today);
  await prisma.logbookEntry.createMany({
    data: [
      { weekStart: addDays(thisWeek, -14), text: 'Agreed the methodology with my supervisor. Started reading papers on scheduling. Need to narrow the scope of the evaluation.' },
      { weekStart: addDays(thisWeek, -7), text: 'Finished the literature review draft and sent it for feedback. The prototype scheduler works for the simple case. Next week: edge cases and tests.' },
    ].map((entry) => ({
      organizationId,
      projectId: id('THS'),
      userId,
      weekStart: new Date(`${entry.weekStart}T00:00:00.000Z`),
      reflection: entry.text,
    })),
  });

  await prisma.projectNote.createMany({
    data: [
      { title: 'Supervisor meeting 2', body: '## Agenda\n- Scope of the evaluation\n- Dataset access\n\n## Actions\n- Send the revised outline by Friday\n- Book a second reader' },
      { title: 'Reading notes: scheduling papers', body: 'Three approaches compared:\n1. Greedy heuristics (fast, no guarantees)\n2. Integer programming (optimal, slow)\n3. Metaheuristics (good trade-off)\n\nUse (3) as the baseline.' },
    ].map((note) => ({ organizationId, projectId: id('THS'), authorId: userId, ...note })),
  });
  await prisma.projectLink.createMany({
    data: [
      { title: 'Survey of scheduling algorithms', url: 'https://example.com/papers/scheduling-survey', kind: 'PAPER', note: 'Core of chapter 2' },
      { title: 'Thesis prototype repository', url: 'https://example.com/git/thesis-prototype', kind: 'REPOSITORY', note: null },
      { title: 'University dissertation guidelines', url: 'https://example.com/docs/dissertation-guidelines', kind: 'DOCS', note: 'Formatting rules and deadlines' },
    ].map((link) => ({ organizationId, projectId: id('THS'), createdById: userId, ...link })),
  });

  return { milestones: milestones.length, timeEntries, reflections: 2 };
}

/** Personal skills and learning data: courses, a month of study, certificates, skills. */
async function seedLearning(prisma: PrismaClient, userId: string, random: () => number) {
  const today = localDateString(new Date(), 'Asia/Colombo');
  const dateOnly = (daysAgo: number) => new Date(`${addDays(today, -daysAgo)}T00:00:00.000Z`);
  const ahead = (days: number) => new Date(`${addDays(today, days)}T00:00:00.000Z`);
  const instant = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY);

  const skillSpecs: Array<{
    name: string; category: 'LANGUAGE' | 'FRAMEWORK' | 'DATABASE' | 'CLOUD' | 'TOOLING' | 'SOFT_SKILL' | 'DOMAIN';
    level: number; target?: number; history: Array<[level: number, daysAgo: number, reason: string]>;
  }> = [
    { name: 'TypeScript', category: 'LANGUAGE', level: 4, target: 5, history: [[2, 150, 'Initial level'], [3, 90, 'Built the SyncFlow API'], [4, 20, 'Strict typing across the monorepo']] },
    { name: 'JavaScript', category: 'LANGUAGE', level: 4, history: [[3, 200, 'Initial level'], [4, 100, 'Final year web modules']] },
    { name: 'Python', category: 'LANGUAGE', level: 3, target: 4, history: [[1, 160, 'Initial level'], [2, 80, 'University coursework'], [3, 38, 'Completed Python for Everybody']] },
    { name: 'React', category: 'FRAMEWORK', level: 3, target: 4, history: [[2, 120, 'Initial level'], [3, 45, 'Kanban board and dashboard UI']] },
    { name: 'Node.js', category: 'FRAMEWORK', level: 3, history: [[2, 130, 'Initial level'], [3, 60, 'NestJS backend']] },
    { name: 'SQL', category: 'DATABASE', level: 3, target: 4, history: [[1, 140, 'Initial level'], [2, 70, 'Database module'], [3, 12, 'Query tuning for the dashboard']] },
    { name: 'PostgreSQL', category: 'DATABASE', level: 3, history: [[2, 100, 'Initial level'], [3, 30, 'Migrations, indexes and EXPLAIN']] },
    { name: 'Statistics', category: 'DOMAIN', level: 2, target: 3, history: [[1, 90, 'Initial level'], [2, 14, 'Started the data analytics course']] },
    { name: 'Docker', category: 'TOOLING', level: 2, target: 3, history: [[1, 80, 'Initial level'], [2, 25, 'Local Postgres and Mailpit']] },
    { name: 'Git', category: 'TOOLING', level: 4, history: [[3, 220, 'Initial level'], [4, 110, 'Branching and code review habits']] },
    { name: 'AWS', category: 'CLOUD', level: 2, target: 3, history: [[1, 50, 'Initial level'], [2, 9, 'Cloud lab: virtual machines']] },
    { name: 'Communication', category: 'SOFT_SKILL', level: 3, history: [[3, 120, 'Initial level']] },
  ];
  const skills = new Map<string, string>();
  for (const spec of skillSpecs) {
    const skill = await prisma.skill.create({
      data: {
        userId,
        name: spec.name,
        normalizedName: spec.name.toLowerCase().replace(/[\s._-]+/g, ''),
        category: spec.category,
        level: spec.level,
        targetLevel: spec.target ?? null,
        history: {
          create: spec.history.map(([level, daysAgo, reason]) => ({ level, reason, recordedAt: instant(daysAgo) })),
        },
      },
    });
    skills.set(spec.name, skill.id);
  }
  const link = (...names: string[]) => names.map((name) => ({ id: skills.get(name)! }));

  const courseSpecs = [
    { title: 'Google Data Analytics Professional Certificate', provider: 'COURSERA' as const, status: 'IN_PROGRESS' as const, url: 'https://www.coursera.org/professional-certificates/google-data-analytics', hours: 120, target: 45, done: 3, modules: ['Foundations: data, data, everywhere', 'Ask questions to make data-driven decisions', 'Prepare data for exploration', 'Process data from dirty to clean', 'Analyze data to answer questions', 'Share data through the art of visualization', 'Data analysis with R programming', 'Capstone project'], skills: ['SQL', 'Statistics', 'Python'], notes: 'Aim for one module a week alongside the thesis.' },
    { title: 'Cloud Computing Fundamentals', provider: 'COURSERA' as const, status: 'IN_PROGRESS' as const, url: 'https://www.coursera.org/', hours: 40, target: 20, done: 2, modules: ['Cloud concepts', 'Virtual machines', 'Storage and buckets', 'Networking', 'Autoscaling', 'Capstone quiz'], skills: ['AWS', 'Docker'], notes: '' },
    { title: 'Python for Everybody', provider: 'COURSERA' as const, status: 'COMPLETED' as const, url: 'https://www.coursera.org/specializations/python', hours: 60, target: null, done: 5, modules: ['Getting started', 'Data structures', 'Using web services', 'Databases with Python', 'Capstone'], skills: ['Python', 'SQL'], notes: 'Good intro to scraping and SQLite.' },
    { title: 'Designing Data-Intensive Applications', provider: 'BOOK' as const, status: 'PLANNED' as const, url: null, hours: 30, target: 90, done: 0, modules: [], skills: ['PostgreSQL'], notes: 'Read after the thesis is submitted.' },
  ];
  const courseIds: string[] = [];
  for (const spec of courseSpecs) {
    const total = spec.modules.length;
    const course = await prisma.course.create({
      data: {
        userId,
        title: spec.title,
        provider: spec.provider,
        url: spec.url,
        status: spec.status,
        estimatedHours: spec.hours,
        startDate: spec.status === 'PLANNED' ? null : dateOnly(spec.status === 'COMPLETED' ? 75 : 40),
        targetDate: spec.target === null ? null : ahead(spec.target),
        completedAt: spec.status === 'COMPLETED' ? instant(38) : null,
        progressPercent: spec.status === 'COMPLETED' ? 100 : total ? Math.round((spec.done / total) * 100) : 0,
        notes: spec.notes || null,
        modules: {
          create: spec.modules.map((title, index) => ({
            title,
            rank: (index + 1) * 1_000,
            completedAt: index < spec.done ? instant(40 - index * 5) : null,
          })),
        },
        skills: { connect: link(...spec.skills) },
      },
    });
    courseIds.push(course.id);
  }

  // A month of study: a live streak over the last five days, then a patchy history.
  let sessions = 0;
  for (let daysAgo = 0; daysAgo < 30; daysAgo += 1) {
    if (daysAgo >= 5 && random() > 0.55) continue;
    const courseId = courseIds[Math.floor(random() * 2)]!;
    await prisma.studySession.create({
      data: {
        userId,
        courseId,
        minutes: 25 + Math.floor(random() * 6) * 15,
        studiedOn: dateOnly(daysAgo),
        note: daysAgo === 0 ? 'Module 4 notes and quiz' : null,
      },
    });
    sessions += 1;
  }

  const certificateSpecs = [
    { title: 'Python for Everybody Specialization', issuer: 'Coursera', kind: 'CERTIFICATE' as const, issuedDaysAgo: 38, expiryAhead: null, credentialId: 'DEMO-PY4E-0001', verifyUrl: 'https://example.com/verify/demo-py4e', course: 2, skills: ['Python', 'SQL'] },
    { title: 'Cloud Practitioner (practice exam)', issuer: 'Demo Academy', kind: 'EXAM' as const, issuedDaysAgo: 320, expiryAhead: 45, credentialId: 'DEMO-CLP-0002', verifyUrl: 'https://example.com/verify/demo-cloud', course: null, skills: ['AWS'] },
    { title: 'Databases: Relational Design and SQL', issuer: 'University of Demo', kind: 'DEGREE_MODULE' as const, issuedDaysAgo: 90, expiryAhead: null, credentialId: null, verifyUrl: null, course: null, skills: ['SQL', 'PostgreSQL'] },
  ];
  for (const spec of certificateSpecs) {
    await prisma.certificate.create({
      data: {
        userId,
        title: spec.title,
        issuer: spec.issuer,
        kind: spec.kind,
        issueDate: dateOnly(spec.issuedDaysAgo),
        expiryDate: spec.expiryAhead === null ? null : ahead(spec.expiryAhead),
        credentialId: spec.credentialId,
        verifyUrl: spec.verifyUrl,
        courseId: spec.course === null ? null : courseIds[spec.course]!,
        skills: { connect: link(...spec.skills) },
      },
    });
  }

  await prisma.learningGoal.createMany({
    data: [
      { userId, type: 'WEEKLY_STUDY_HOURS', target: 5 },
      { userId, type: 'COURSES_COMPLETED', target: 2, dueDate: ahead(60) },
    ],
  });

  return { courses: courseSpecs.length, sessions, certificates: certificateSpecs.length, skills: skillSpecs.length };
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.SEED_ALLOW_PRODUCTION !== 'true'
  ) {
    throw new Error('Refusing to seed demo data in production.');
  }

  const prisma = createClient();
  const random = createRandom(42);
  const now = Date.now();
  const at = (daysAgo: number) =>
    new Date(now - daysAgo * DAY + Math.floor(random() * 8 + 9) * 3_600_000 - DAY);

  // Never print a fixed password: use the one supplied, or generate one.
  const suppliedPassword = process.env.SEED_DEMO_PASSWORD;
  const password = suppliedPassword ?? `Demo-${randomBytes(9).toString('base64url')}`;
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65_536,
    timeCost: 3,
    parallelism: 1,
  });

  try {
    // Replace a previous demo account (and the workspaces only it belonged to).
    const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
    if (existing) {
      const owned = await prisma.organizationMember.findMany({
        where: { userId: existing.id },
        select: { organizationId: true, organization: { select: { _count: { select: { memberships: true } } } } },
      });
      const soleOrganizations = owned
        .filter((entry) => entry.organization._count.memberships === 1)
        .map((entry) => entry.organizationId);
      await prisma.organization.deleteMany({ where: { id: { in: soleOrganizations } } });
      await prisma.user.delete({ where: { id: existing.id } });
    }

    const user = await prisma.user.create({
      data: { email: DEMO_EMAIL, name: 'Demo Student', passwordHash, timezone: 'Asia/Colombo' },
    });
    const organization = await prisma.organization.create({
      data: {
        name: 'Personal',
        slug: `personal-${user.id.replaceAll('-', '').slice(0, 12)}`,
        memberships: { create: { userId: user.id, role: 'OWNER' } },
      },
    });

    let taskCount = 0;
    const projectIds = new Map<string, string>();
    for (const spec of PROJECTS) {
      const project = await prisma.project.create({
        data: {
          organizationId: organization.id,
          name: spec.name,
          key: spec.key,
          description: spec.description,
          color: spec.color,
          status: spec.status,
          pinned: spec.pinned ?? false,
          startDate: spec.startOffset === undefined ? null : new Date(now + spec.startOffset * DAY),
          targetDate: spec.targetOffset === undefined ? null : new Date(now + spec.targetOffset * DAY),
          createdById: user.id,
          createdAt: new Date(now - 90 * DAY),
          memberships: {
            create: { userId: user.id, role: 'PROJECT_MANAGER' },
          },
        },
      });

      projectIds.set(spec.key, project.id);
      const columns = new Map<Kind, { id: string; status: 'TODO' | 'IN_PROGRESS' | 'DONE' }>();
      const kinds: Kind[] = ['todo', 'doing', 'review', 'done'];
      for (const [index, definition] of DEFAULT_WORKFLOW_COLUMNS.entries()) {
        const column = await prisma.workflowColumn.create({
          data: {
            organizationId: organization.id,
            projectId: project.id,
            name: definition.name,
            rank: definition.rank,
            color: definition.color,
            status: definition.status,
          },
        });
        columns.set(kinds[index]!, { id: column.id, status: definition.status });
      }

      const labelIds = new Map<string, string>();
      for (const [name, color] of spec.labels) {
        const label = await prisma.label.create({
          data: {
            organizationId: organization.id,
            projectId: project.id,
            name,
            normalizedName: name.toLowerCase(),
            color,
          },
        });
        labelIds.set(name, label.id);
      }

      const rankByColumn = new Map<string, number>();
      let number = 0;
      for (const task of spec.tasks) {
        number += 1;
        const column = columns.get(task.kind)!;
        const rank = (rankByColumn.get(column.id) ?? 0) + 1_000;
        rankByColumn.set(column.id, rank);

        const completedAt = task.kind === 'done' ? at(task.doneDaysAgo ?? 7) : null;
        const createdAt = completedAt
          ? new Date(completedAt.getTime() - (2 + Math.floor(random() * 6)) * DAY)
          : at(3 + Math.floor(random() * 25));
        const created = await prisma.task.create({
          data: {
            organizationId: organization.id,
            projectId: project.id,
            number,
            workflowColumnId: column.id,
            rank,
            title: task.title,
            priority: task.priority,
            status: column.status,
            createdById: user.id,
            dueDate:
              task.due === undefined
                ? completedAt
                  ? new Date(completedAt.getTime() + DAY)
                  : null
                : new Date(now + task.due * DAY),
            completedAt,
            createdAt,
            updatedAt: completedAt ?? createdAt,
          },
        });
        taskCount += 1;

        if (!task.unassigned) {
          await prisma.taskAssignee.create({
            data: { taskId: created.id, projectId: project.id, organizationId: organization.id, userId: user.id },
          });
        }
        for (const name of task.labels ?? []) {
          await prisma.taskLabel.create({
            data: { taskId: created.id, labelId: labelIds.get(name)!, projectId: project.id, organizationId: organization.id },
          });
        }
        for (const [position, [title, isCompleted]] of (task.subtasks ?? []).entries()) {
          await prisma.subtask.create({
            data: { taskId: created.id, projectId: project.id, organizationId: organization.id, title, isCompleted, position: position + 1 },
          });
        }
        if (task.comment) {
          const comment = await prisma.comment.create({
            data: { taskId: created.id, projectId: project.id, organizationId: organization.id, authorId: user.id, body: task.comment, createdAt: at(1) },
          });
          await prisma.activityLog.create({
            data: { organizationId: organization.id, projectId: project.id, taskId: created.id, actorId: user.id, entityType: 'COMMENT', entityId: comment.id, action: 'COMMENT_CREATED', metadata: {}, createdAt: comment.createdAt },
          });
        }
        await prisma.activityLog.create({
          data: { organizationId: organization.id, projectId: project.id, taskId: created.id, actorId: user.id, entityType: 'TASK', entityId: created.id, action: 'TASK_CREATED', metadata: { priority: task.priority, status: column.status }, createdAt },
        });
        if (completedAt) {
          await prisma.activityLog.create({
            data: { organizationId: organization.id, projectId: project.id, taskId: created.id, actorId: user.id, entityType: 'TASK', entityId: created.id, action: 'TASK_COMPLETED', metadata: { fromStatus: 'IN_PROGRESS' }, createdAt: completedAt },
          });
        }
      }
      await prisma.project.update({
        where: { id: project.id },
        data: { nextTaskNumber: number + 1 },
      });
    }

    const work = await seedProjectWork(prisma, organization.id, user.id, projectIds, random);
    const learning = await seedLearning(prisma, user.id, random);

    console.log(`Seeded ${PROJECTS.length} projects and ${taskCount} tasks.`);
    console.log(`Seeded ${work.milestones} milestones, ${work.timeEntries} time entries and ${work.reflections} logbook reflections.`);
    console.log(`Seeded ${learning.courses} courses, ${learning.sessions} study sessions, ${learning.certificates} certificates and ${learning.skills} skills.`);
    console.log(`Sign in at http://localhost:3000/login as ${DEMO_EMAIL}`);
    console.log(
      suppliedPassword
        ? 'Password: the value of SEED_DEMO_PASSWORD.'
        : `Password (generated for this run, not stored anywhere else): ${password}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
