import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';

describe('Task labels, search, filtering and sorting (e2e)', () => {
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

  async function register(email: string, name: string) {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/auth/csrf').expect(200);
    const csrfToken = csrf.body.csrfToken as string;
    const response = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({ email, name, password: 'SecurePassword123' })
      .expect(201);
    return {
      agent,
      csrfToken,
      user: response.body.user as { id: string; email: string },
    };
  }

  async function createOrganization(
    owner: Awaited<ReturnType<typeof register>>,
    name: string,
    slug: string,
  ) {
    const response = await owner.agent
      .post('/api/organizations')
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name, slug })
      .expect(201);
    return response.body as { id: string };
  }

  async function createProject(
    organizationId: string,
    creatorId: string,
    key: string,
    extraMembers: Array<{
      userId: string;
      role?: 'PROJECT_MANAGER' | 'MEMBER';
    }> = [],
  ) {
    return prisma.$transaction(async (transaction) => {
      const project = await transaction.project.create({
        data: {
          organizationId,
          name: `${key} Project`,
          key,
          createdById: creatorId,
        },
      });
      await transaction.projectMember.createMany({
        data: [
          {
            projectId: project.id,
            organizationId,
            userId: creatorId,
            role: 'PROJECT_MANAGER',
          },
          ...extraMembers.map((member) => ({
            projectId: project.id,
            organizationId,
            userId: member.userId,
            role: member.role ?? ('MEMBER' as const),
          })),
        ],
      });
      await transaction.workflowColumn.createMany({
        data: [
          {
            projectId: project.id,
            organizationId,
            name: 'To Do',
            rank: 1000,
            status: 'TODO',
          },
          {
            projectId: project.id,
            organizationId,
            name: 'In Progress',
            rank: 2000,
            status: 'IN_PROGRESS',
          },
          {
            projectId: project.id,
            organizationId,
            name: 'In Review',
            rank: 3000,
            status: 'IN_PROGRESS',
          },
          {
            projectId: project.id,
            organizationId,
            name: 'Done',
            rank: 4000,
            status: 'DONE',
          },
        ],
      });
      return project;
    });
  }

  function basePath(organizationId: string, projectId: string) {
    return `/api/organizations/${organizationId}/projects/${projectId}`;
  }

  it('supports project label CRUD and combined task filters', async () => {
    const owner = await register('filter-owner@example.com', 'Filter Owner');
    const member = await register('filter-member@example.com', 'Filter Member');
    const organization = await createOrganization(
      owner,
      'Filter Team',
      'filter-team',
    );
    await prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: member.user.id,
        role: 'MEMBER',
      },
    });
    const project = await createProject(organization.id, owner.user.id, 'FLT', [
      { userId: member.user.id },
    ]);
    const path = basePath(organization.id, project.id);

    const createdLabel = await owner.agent
      .post(`${path}/labels`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Backend', color: '#2563eb' })
      .expect(201);
    const labelId = createdLabel.body.label.id as string;
    const updatedLabel = await owner.agent
      .patch(`${path}/labels/${labelId}`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'API', color: '#7c3aed' })
      .expect(200);
    expect(updatedLabel.body.label).toMatchObject({
      name: 'API',
      color: '#7c3aed',
    });

    const target = await owner.agent
      .post(`${path}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        title: 'Release API search',
        description: 'Contains the private zebra keyword',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: '2027-01-15T09:00:00.000Z',
        assigneeIds: [member.user.id],
        labelIds: [labelId],
      })
      .expect(201);
    await owner.agent
      .post(`${path}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ title: 'Unrelated task', priority: 'LOW' })
      .expect(201);

    const filtered = await owner.agent
      .get(
        `${path}/tasks?priority=HIGH&status=IN_PROGRESS&assigneeId=${member.user.id}&labelId=${labelId}&dueFrom=2027-01-01&dueTo=2027-02-01&search=release&sortBy=dueDate&sortOrder=asc`,
      )
      .expect(200);
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.tasks[0]).toMatchObject({
      id: target.body.task.id,
      labels: [expect.objectContaining({ id: labelId, name: 'API' })],
    });

    const titleOnly = await owner.agent
      .get(`${path}/tasks?search=zebra&includeDescription=false`)
      .expect(200);
    expect(titleOnly.body.total).toBe(0);
    const withDescription = await owner.agent
      .get(`${path}/tasks?search=zebra&includeDescription=true`)
      .expect(200);
    expect(withDescription.body.total).toBe(1);

    await owner.agent
      .delete(`${path}/labels/${labelId}`)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(204);
    const taskAfterDelete = await owner.agent
      .get(`${path}/tasks/${target.body.task.id}`)
      .expect(200);
    expect(taskAfterDelete.body.task.labels).toEqual([]);
  });

  it('validates query parameters and keeps pagination deterministic', async () => {
    const owner = await register('query-owner@example.com', 'Query Owner');
    const organization = await createOrganization(
      owner,
      'Query Team',
      'query-team',
    );
    const project = await createProject(organization.id, owner.user.id, 'QRY');
    const path = basePath(organization.id, project.id);

    for (const title of [
      'First searchable',
      'Second searchable',
      'Third searchable',
    ]) {
      await owner.agent
        .post(`${path}/tasks`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ title })
        .expect(201);
    }
    const first = await owner.agent
      .get(
        `${path}/tasks?search=searchable&page=1&limit=2&sortBy=createdAt&sortOrder=asc`,
      )
      .expect(200);
    const second = await owner.agent
      .get(
        `${path}/tasks?search=searchable&page=2&limit=2&sortBy=createdAt&sortOrder=asc`,
      )
      .expect(200);
    expect(first.body).toMatchObject({ total: 3, page: 1, limit: 2 });
    expect(first.body.tasks).toHaveLength(2);
    expect(second.body.tasks).toHaveLength(1);
    expect(
      new Set(
        [...first.body.tasks, ...second.body.tasks].map(
          (task: { id: string }) => task.id,
        ),
      ).size,
    ).toBe(3);

    await owner.agent.get(`${path}/tasks?limit=101`).expect(400);
    await owner.agent.get(`${path}/tasks?sortBy=unknown`).expect(400);
    await owner.agent.get(`${path}/tasks?assigneeId=not-a-uuid`).expect(400);
    const invalidRange = await owner.agent
      .get(`${path}/tasks?dueFrom=2027-02-01&dueTo=2027-01-01`)
      .expect(400);
    expect(invalidRange.body.code).toBe('TASK_DUE_RANGE_INVALID');
  });

  it('prevents cross-project labels and hides unauthorized project data', async () => {
    const owner = await register(
      'isolation-owner@example.com',
      'Isolation Owner',
    );
    const outsider = await register(
      'isolation-outsider@example.com',
      'Outsider',
    );
    const organization = await createOrganization(
      owner,
      'Isolation Team',
      'label-isolation-team',
    );
    const firstProject = await createProject(
      organization.id,
      owner.user.id,
      'ISO1',
    );
    const secondProject = await createProject(
      organization.id,
      owner.user.id,
      'ISO2',
    );
    const firstPath = basePath(organization.id, firstProject.id);
    const secondPath = basePath(organization.id, secondProject.id);
    const label = await owner.agent
      .post(`${secondPath}/labels`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Second project only', color: '#dc2626' })
      .expect(201);

    const invalid = await owner.agent
      .post(`${firstPath}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        title: 'Cross-project label attempt',
        labelIds: [label.body.label.id],
      })
      .expect(400);
    expect(invalid.body.code).toBe('TASK_LABEL_NOT_PROJECT_LABEL');
    await outsider.agent.get(`${firstPath}/tasks`).expect(404);
    await outsider.agent.get(`${firstPath}/labels`).expect(404);
  });

  it('allows members to read labels but denies label administration', async () => {
    const owner = await register('label-manager@example.com', 'Label Manager');
    const member = await register('label-member@example.com', 'Label Member');
    const organization = await createOrganization(
      owner,
      'Label Permissions',
      'label-permissions',
    );
    await prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: member.user.id,
        role: 'MEMBER',
      },
    });
    const project = await createProject(organization.id, owner.user.id, 'LBL', [
      { userId: member.user.id },
    ]);
    const path = basePath(organization.id, project.id);
    const label = await owner.agent
      .post(`${path}/labels`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Managed', color: '#16a34a' })
      .expect(201);

    await member.agent.get(`${path}/labels`).expect(200);
    await member.agent
      .post(`${path}/labels`)
      .set('X-CSRF-Token', member.csrfToken)
      .send({ name: 'Escalation', color: '#000000' })
      .expect(403);
    await member.agent
      .patch(`${path}/labels/${label.body.label.id}`)
      .set('X-CSRF-Token', member.csrfToken)
      .send({ name: 'Escalation' })
      .expect(403);
    await member.agent
      .delete(`${path}/labels/${label.body.label.id}`)
      .set('X-CSRF-Token', member.csrfToken)
      .expect(403);
  });
});
