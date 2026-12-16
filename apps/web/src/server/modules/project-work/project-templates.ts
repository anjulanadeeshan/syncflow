import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { addDays } from '../learning/learning.stats';

type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  color: string;
  labels: ReadonlyArray<{ name: string; color: string }>;
  tasks: ReadonlyArray<{ title: string; priority: Priority; label?: string }>;
  /** `week` is counted from the start date; with a target date the weeks are scaled to fit it. */
  milestones: ReadonlyArray<{ title: string; week: number }>;
}

export const PROJECT_TEMPLATES: readonly ProjectTemplate[] = [
  {
    id: 'final-year-project',
    name: 'Final year project',
    description: 'Proposal to viva: research, build, test, write up.',
    color: '#6366f1',
    labels: [
      { name: 'Research', color: '#3b82f6' },
      { name: 'Development', color: '#22c55e' },
      { name: 'Writing', color: '#f59e0b' },
      { name: 'Supervisor', color: '#a855f7' },
    ],
    tasks: [
      { title: 'Agree the topic and scope with your supervisor', priority: 'HIGH', label: 'Supervisor' },
      { title: 'Write the project proposal', priority: 'HIGH', label: 'Writing' },
      { title: 'Collect and read 10 key papers', priority: 'MEDIUM', label: 'Research' },
      { title: 'Draft the literature review', priority: 'MEDIUM', label: 'Writing' },
      { title: 'Design the system architecture', priority: 'HIGH', label: 'Development' },
      { title: 'Build a first working prototype', priority: 'HIGH', label: 'Development' },
      { title: 'Plan testing and evaluation', priority: 'MEDIUM', label: 'Research' },
      { title: 'Prepare the interim presentation', priority: 'MEDIUM', label: 'Writing' },
    ],
    milestones: [
      { title: 'Proposal approved', week: 3 },
      { title: 'Literature review done', week: 8 },
      { title: 'Prototype working', week: 14 },
      { title: 'Interim report', week: 18 },
      { title: 'Final report submitted', week: 28 },
      { title: 'Viva / demo', week: 30 },
    ],
  },
  {
    id: 'dissertation',
    name: 'Dissertation or thesis',
    description: 'Chapter-by-chapter writing plan with supervisor reviews.',
    color: '#a855f7',
    labels: [
      { name: 'Writing', color: '#f59e0b' },
      { name: 'Research', color: '#3b82f6' },
      { name: 'Review', color: '#a855f7' },
    ],
    tasks: [
      { title: 'Define the research question', priority: 'HIGH', label: 'Research' },
      { title: 'Outline every chapter', priority: 'HIGH', label: 'Writing' },
      { title: 'Write the introduction', priority: 'MEDIUM', label: 'Writing' },
      { title: 'Write the methodology chapter', priority: 'MEDIUM', label: 'Writing' },
      { title: 'Collect data', priority: 'HIGH', label: 'Research' },
      { title: 'Send chapter 1 to your supervisor for review', priority: 'MEDIUM', label: 'Review' },
      { title: 'Proofread and format references', priority: 'LOW', label: 'Review' },
    ],
    milestones: [
      { title: 'Outline approved', week: 2 },
      { title: 'First draft complete', week: 12 },
      { title: 'Supervisor feedback incorporated', week: 16 },
      { title: 'Submission', week: 20 },
    ],
  },
  {
    id: 'coursework',
    name: 'Coursework assignment',
    description: 'A short assignment with a hard deadline.',
    color: '#22c55e',
    labels: [
      { name: 'Study', color: '#3b82f6' },
      { name: 'Deliverable', color: '#22c55e' },
    ],
    tasks: [
      { title: 'Read the brief and marking criteria', priority: 'HIGH', label: 'Study' },
      { title: 'Plan the work against the criteria', priority: 'MEDIUM', label: 'Study' },
      { title: 'Complete the main deliverable', priority: 'HIGH', label: 'Deliverable' },
      { title: 'Check against the marking criteria', priority: 'MEDIUM', label: 'Deliverable' },
      { title: 'Submit before the deadline', priority: 'URGENT', label: 'Deliverable' },
    ],
    milestones: [
      { title: 'First draft', week: 2 },
      { title: 'Submission deadline', week: 4 },
    ],
  },
  {
    id: 'personal-project',
    name: 'Personal project',
    description: 'Something to build and show off.',
    color: '#f59e0b',
    labels: [
      { name: 'Feature', color: '#22c55e' },
      { name: 'Bug', color: '#ef4444' },
      { name: 'Docs', color: '#3b82f6' },
    ],
    tasks: [
      { title: 'Write a one-paragraph goal and scope', priority: 'HIGH', label: 'Docs' },
      { title: 'Set up the repository and CI', priority: 'MEDIUM', label: 'Feature' },
      { title: 'Build the smallest useful version', priority: 'HIGH', label: 'Feature' },
      { title: 'Write the README with screenshots', priority: 'MEDIUM', label: 'Docs' },
      { title: 'Deploy a live demo', priority: 'LOW', label: 'Feature' },
    ],
    milestones: [
      { title: 'Working prototype', week: 3 },
      { title: 'Public demo', week: 8 },
    ],
  },
  {
    id: 'job-search',
    name: 'Job search',
    description: 'Applications, interviews and follow-ups in one board.',
    color: '#06b6d4',
    labels: [
      { name: 'Application', color: '#3b82f6' },
      { name: 'Interview', color: '#a855f7' },
      { name: 'Follow-up', color: '#f59e0b' },
    ],
    tasks: [
      { title: 'Update the CV and LinkedIn profile', priority: 'HIGH', label: 'Application' },
      { title: 'Write a reusable cover letter', priority: 'MEDIUM', label: 'Application' },
      { title: 'List 20 target companies', priority: 'MEDIUM', label: 'Application' },
      { title: 'Prepare answers to common interview questions', priority: 'MEDIUM', label: 'Interview' },
      { title: 'Practise a technical interview', priority: 'MEDIUM', label: 'Interview' },
    ],
    milestones: [
      { title: 'First 10 applications sent', week: 3 },
      { title: 'First interview', week: 6 },
    ],
  },
];

export function findTemplate(id: string): ProjectTemplate | undefined {
  return PROJECT_TEMPLATES.find((template) => template.id === id);
}

/** Milestone due dates (YYYY-MM-DD), scaled into the target date when one is set. */
export function milestoneDates(
  template: ProjectTemplate,
  start: string,
  target: string | null,
): string[] {
  const lastWeek = Math.max(...template.milestones.map((milestone) => milestone.week));
  const spanDays = target ? Math.round((Date.parse(target) - Date.parse(start)) / 86_400_000) : 0;
  return template.milestones.map((milestone) => {
    if (target && spanDays > 0) {
      return addDays(start, Math.max(1, Math.round((milestone.week / lastWeek) * spanDays)));
    }
    return addDays(start, milestone.week * 7);
  });
}

/**
 * Creates the template's labels, starter tasks and milestones inside the
 * project-creation transaction. `todoColumnId` is the new project's first column.
 */
export async function applyProjectTemplate(
  transaction: Prisma.TransactionClient,
  input: {
    template: ProjectTemplate;
    organizationId: string;
    projectId: string;
    actorId: string;
    todoColumnId: string;
    start: string;
    target: string | null;
  },
): Promise<void> {
  const { template, organizationId, projectId, actorId } = input;

  const labelIds = new Map<string, string>();
  for (const label of template.labels) {
    const created = await transaction.label.create({
      data: {
        organizationId,
        projectId,
        name: label.name,
        normalizedName: label.name.toLowerCase(),
        color: label.color,
      },
    });
    labelIds.set(label.name, created.id);
  }

  for (const [index, task] of template.tasks.entries()) {
    const created = await transaction.task.create({
      data: {
        organizationId,
        projectId,
        number: index + 1,
        workflowColumnId: input.todoColumnId,
        rank: (index + 1) * 1_000,
        title: task.title,
        priority: task.priority,
        status: 'TODO',
        createdById: actorId,
      },
    });
    const labelId = task.label ? labelIds.get(task.label) : undefined;
    if (labelId) {
      await transaction.taskLabel.create({
        data: { taskId: created.id, labelId, projectId, organizationId },
      });
    }
  }
  await transaction.project.update({
    where: { id: projectId },
    data: { nextTaskNumber: template.tasks.length + 1 },
  });

  const dates = milestoneDates(template, input.start, input.target);
  await transaction.milestone.createMany({
    data: template.milestones.map((milestone, index) => ({
      organizationId,
      projectId,
      title: milestone.title,
      dueDate: new Date(`${dates[index]!}T00:00:00.000Z`),
    })),
  });
}
