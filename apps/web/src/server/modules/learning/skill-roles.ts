import 'server-only';
/** Built-in target roles used for the skill gap check. Plain data, no AI. */
export interface RoleRequirement {
  skill: string;
  level: number;
}
export interface TargetRole {
  slug: string;
  name: string;
  requirements: RoleRequirement[];
}

export const TARGET_ROLES: TargetRole[] = [
  {
    slug: 'junior-full-stack-developer',
    name: 'Junior Full-Stack Developer',
    requirements: [
      { skill: 'JavaScript', level: 3 },
      { skill: 'TypeScript', level: 3 },
      { skill: 'React', level: 3 },
      { skill: 'Node.js', level: 3 },
      { skill: 'SQL', level: 3 },
      { skill: 'Git', level: 3 },
      { skill: 'REST APIs', level: 3 },
      { skill: 'Testing', level: 2 },
      { skill: 'Docker', level: 2 },
      { skill: 'Communication', level: 3 },
    ],
  },
  {
    slug: 'junior-backend-developer',
    name: 'Junior Backend Developer',
    requirements: [
      { skill: 'TypeScript', level: 3 },
      { skill: 'Node.js', level: 3 },
      { skill: 'SQL', level: 4 },
      { skill: 'PostgreSQL', level: 3 },
      { skill: 'REST APIs', level: 3 },
      { skill: 'Git', level: 3 },
      { skill: 'Testing', level: 3 },
      { skill: 'Docker', level: 3 },
      { skill: 'Linux', level: 2 },
    ],
  },
  {
    slug: 'data-analyst',
    name: 'Data Analyst',
    requirements: [
      { skill: 'SQL', level: 4 },
      { skill: 'Python', level: 3 },
      { skill: 'Statistics', level: 3 },
      { skill: 'Excel', level: 3 },
      { skill: 'Data Visualization', level: 3 },
      { skill: 'Communication', level: 3 },
    ],
  },
  {
    slug: 'cloud-devops-engineer',
    name: 'Cloud / DevOps Engineer',
    requirements: [
      { skill: 'Linux', level: 3 },
      { skill: 'Docker', level: 3 },
      { skill: 'AWS', level: 3 },
      { skill: 'CI/CD', level: 3 },
      { skill: 'Git', level: 3 },
      { skill: 'Terraform', level: 2 },
      { skill: 'Networking', level: 2 },
    ],
  },
];

/** "Node.js", "nodejs" and " Node JS " all compare equal. */
export function normalizeSkillName(name: string): string {
  return name.trim().toLowerCase().replace(/[\s._-]+/g, '');
}

export type GapStatus = 'MET' | 'BELOW' | 'MISSING';
export interface GapItem {
  skill: string;
  required: number;
  current: number | null;
  status: GapStatus;
}

export function analyseGaps(
  role: TargetRole,
  owned: Array<{ name: string; level: number }>,
): { items: GapItem[]; metCount: number; total: number; percent: number } {
  const byName = new Map(owned.map((skill) => [normalizeSkillName(skill.name), skill.level]));
  const items = role.requirements.map<GapItem>((requirement) => {
    const current = byName.get(normalizeSkillName(requirement.skill)) ?? null;
    const status: GapStatus =
      current === null ? 'MISSING' : current >= requirement.level ? 'MET' : 'BELOW';
    return { skill: requirement.skill, required: requirement.level, current, status };
  });
  const metCount = items.filter((item) => item.status === 'MET').length;
  return {
    items,
    metCount,
    total: items.length,
    percent: items.length === 0 ? 0 : Math.round((metCount / items.length) * 100),
  };
}
