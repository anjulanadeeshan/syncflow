import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';

describe('Kanban board (e2e)', () => {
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

  afterAll(async () => app.close());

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
    owner: Awaited<ReturnType<typeof register>>,
    organizationId: string,
    key: string,
  ) {
    const response = await owner.agent
      .post(`/api/organizations/${organizationId}/projects`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: `${key} Project`, key })
      .expect(201);
    return response.body.project as {
      id: string;
      boardVersion: number;
      workflowColumns: Array<{
        id: string;
        name: string;
        version: number;
      }>;
    };
  }

  function path(organizationId: string, projectId: string) {
    return `/api/organizations/${organizationId}/projects/${projectId}`;
  }

  it('persists task ordering within and between columns after reload', async () => {
    const owner = await register('board-owner@example.com', 'Board Owner');
    const organization = await createOrganization(
      owner,
      'Board Team',
      'board-team',
    );
    const project = await createProject(owner, organization.id, 'BRD');
    const projectPath = path(organization.id, project.id);
    const board = await owner.agent.get(`${projectPath}/board`).expect(200);
    expect(
      board.body.columns.map((column: { name: string }) => column.name),
    ).toEqual(['To Do', 'In Progress', 'In Review', 'Done']);
    const todo = board.body.columns[0] as { id: string };
    const inProgress = board.body.columns[1] as { id: string };

    const first = await owner.agent
      .post(`${projectPath}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ title: 'First board task', workflowColumnId: todo.id })
      .expect(201);
    const second = await owner.agent
      .post(`${projectPath}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ title: 'Second board task', workflowColumnId: todo.id })
      .expect(201);

    await owner.agent
      .patch(`${projectPath}/board/tasks/${first.body.task.id}/move`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ targetColumnId: todo.id, targetIndex: 99, taskVersion: 1 })
      .expect(400);

    const reordered = await owner.agent
      .patch(`${projectPath}/board/tasks/${first.body.task.id}/move`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ targetColumnId: todo.id, targetIndex: 1, taskVersion: 1 })
      .expect(200);
    expect(reordered.body.task.version).toBe(2);

    const moved = await owner.agent
      .patch(`${projectPath}/board/tasks/${first.body.task.id}/move`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ targetColumnId: inProgress.id, targetIndex: 0, taskVersion: 2 })
      .expect(200);
    expect(moved.body.task).toMatchObject({
      workflowColumnId: inProgress.id,
      status: 'IN_PROGRESS',
      version: 3,
    });

    const reloaded = await owner.agent.get(`${projectPath}/board`).expect(200);
    const todoReloaded = reloaded.body.columns.find(
      (column: { id: string }) => column.id === todo.id,
    );
    const progressReloaded = reloaded.body.columns.find(
      (column: { id: string }) => column.id === inProgress.id,
    );
    expect(todoReloaded.tasks.map((task: { id: string }) => task.id)).toEqual([
      second.body.task.id,
    ]);
    expect(
      progressReloaded.tasks.map((task: { id: string }) => task.id),
    ).toEqual([first.body.task.id]);
  });

  it('manages, reorders and archives empty workflow columns with version checks', async () => {
    const owner = await register(
      'workflow-owner@example.com',
      'Workflow Owner',
    );
    const organization = await createOrganization(
      owner,
      'Workflow Team',
      'workflow-team',
    );
    const project = await createProject(owner, organization.id, 'FLOW');
    const boardPath = `${path(organization.id, project.id)}/board`;

    const created = await owner.agent
      .post(`${boardPath}/columns`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'QA Ready', color: '#f97316', status: 'IN_PROGRESS' })
      .expect(201);
    const renamed = await owner.agent
      .patch(`${boardPath}/columns/${created.body.column.id}`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ version: 1, name: 'Ready for QA' })
      .expect(200);
    expect(renamed.body.column).toMatchObject({
      name: 'Ready for QA',
      version: 2,
    });

    const current = await owner.agent.get(boardPath).expect(200);
    const reversedIds = current.body.columns
      .map((column: { id: string }) => column.id)
      .reverse();
    const reordered = await owner.agent
      .put(`${boardPath}/columns/reorder`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        boardVersion: current.body.project.boardVersion,
        columnIds: reversedIds,
      })
      .expect(200);
    expect(
      reordered.body.columns.map((column: { id: string }) => column.id),
    ).toEqual(reversedIds);
    await owner.agent
      .put(`${boardPath}/columns/reorder`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        boardVersion: current.body.project.boardVersion,
        columnIds: reversedIds,
      })
      .expect(409);

    const refreshed = await owner.agent.get(boardPath).expect(200);
    const emptyColumn = refreshed.body.columns.find(
      (column: { id: string }) => column.id === created.body.column.id,
    );
    await owner.agent
      .delete(
        `${boardPath}/columns/${emptyColumn.id}?version=${emptyColumn.version}`,
      )
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(204);
    const afterArchive = await owner.agent.get(boardPath).expect(200);
    expect(
      afterArchive.body.columns.some(
        (column: { id: string }) => column.id === emptyColumn.id,
      ),
    ).toBe(false);

    const task = await owner.agent
      .post(`${path(organization.id, project.id)}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ title: 'Cannot enter archived column' })
      .expect(201);
    await owner.agent
      .patch(`${boardPath}/tasks/${task.body.task.id}/move`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ targetColumnId: emptyColumn.id, targetIndex: 0, taskVersion: 1 })
      .expect(404);
  });

  it('returns one success and one conflict for concurrent stale task moves', async () => {
    const owner = await register(
      'concurrent-board@example.com',
      'Concurrent Board',
    );
    const organization = await createOrganization(
      owner,
      'Concurrent Team',
      'concurrent-board-team',
    );
    const project = await createProject(owner, organization.id, 'CON');
    const projectPath = path(organization.id, project.id);
    const board = await owner.agent.get(`${projectPath}/board`).expect(200);
    const task = await owner.agent
      .post(`${projectPath}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        title: 'Concurrent task',
        workflowColumnId: board.body.columns[0].id,
      })
      .expect(201);

    const responses = await Promise.all([
      owner.agent
        .patch(`${projectPath}/board/tasks/${task.body.task.id}/move`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({
          targetColumnId: board.body.columns[1].id,
          targetIndex: 0,
          taskVersion: 1,
        }),
      owner.agent
        .patch(`${projectPath}/board/tasks/${task.body.task.id}/move`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({
          targetColumnId: board.body.columns[2].id,
          targetIndex: 0,
          taskVersion: 1,
        }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    const persisted = await owner.agent.get(`${projectPath}/board`).expect(200);
    const occurrences = persisted.body.columns.flatMap(
      (column: { tasks: Array<{ id: string }> }) =>
        column.tasks.filter((item) => item.id === task.body.task.id),
    );
    expect(occurrences).toHaveLength(1);
  });

  it('enforces workflow permissions and rejects unrelated-project columns', async () => {
    const owner = await register(
      'secure-board-owner@example.com',
      'Secure Owner',
    );
    const member = await register(
      'secure-board-member@example.com',
      'Secure Member',
    );
    const outsider = await register(
      'secure-board-outsider@example.com',
      'Secure Outsider',
    );
    const organization = await createOrganization(
      owner,
      'Secure Board',
      'secure-board',
    );
    await prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: member.user.id,
        role: 'MEMBER',
      },
    });
    const project = await createProject(owner, organization.id, 'SEC');
    const otherProject = await createProject(owner, organization.id, 'OTH');
    await prisma.projectMember.create({
      data: {
        organizationId: organization.id,
        projectId: project.id,
        userId: member.user.id,
        role: 'MEMBER',
      },
    });
    const projectPath = path(organization.id, project.id);
    const board = await owner.agent.get(`${projectPath}/board`).expect(200);
    const otherBoard = await owner.agent
      .get(`${path(organization.id, otherProject.id)}/board`)
      .expect(200);
    const task = await owner.agent
      .post(`${projectPath}/tasks`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        title: 'Tenant-scoped task',
        workflowColumnId: board.body.columns[0].id,
      })
      .expect(201);

    await member.agent.get(`${projectPath}/board`).expect(200);
    await member.agent
      .post(`${projectPath}/board/columns`)
      .set('X-CSRF-Token', member.csrfToken)
      .send({ name: 'Escalated', color: '#000000', status: 'TODO' })
      .expect(403);
    await outsider.agent.get(`${projectPath}/board`).expect(404);
    await outsider.agent
      .patch(`${projectPath}/board/tasks/${task.body.task.id}/move`)
      .set('X-CSRF-Token', outsider.csrfToken)
      .send({
        targetColumnId: board.body.columns[1].id,
        targetIndex: 0,
        taskVersion: 1,
      })
      .expect(404);
    await owner.agent
      .patch(`${projectPath}/board/tasks/${task.body.task.id}/move`)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({
        targetColumnId: otherBoard.body.columns[0].id,
        targetIndex: 0,
        taskVersion: 1,
      })
      .expect(404);
  });
});
