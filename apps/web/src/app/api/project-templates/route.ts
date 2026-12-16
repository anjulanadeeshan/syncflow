import { route } from "@/server/route";
import { PROJECT_TEMPLATES } from "@/server/modules/project-work/project-templates";

export const GET = route({
  handler: () => ({
    templates: PROJECT_TEMPLATES.map((template) => ({
      id: template.id,
      name: template.name,
      description: template.description,
      color: template.color,
      taskCount: template.tasks.length,
      milestoneCount: template.milestones.length,
      labels: template.labels.map((label) => label.name),
    })),
  }),
});
