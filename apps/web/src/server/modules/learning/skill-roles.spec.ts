import { describe, expect, it } from 'vitest';
import { TARGET_ROLES, analyseGaps, normalizeSkillName } from './skill-roles';

describe('skill gap analysis', () => {
  const role = TARGET_ROLES.find((entry) => entry.slug === 'data-analyst')!;

  it('matches skills regardless of punctuation and case', () => {
    expect(normalizeSkillName(' Node.js ')).toBe(normalizeSkillName('nodejs'));
    expect(normalizeSkillName('Data Visualization')).toBe('datavisualization');
  });

  it('classifies each requirement as met, below or missing', () => {
    const result = analyseGaps(role, [
      { name: 'sql', level: 4 },
      { name: 'Python', level: 2 },
    ]);
    const byName = Object.fromEntries(result.items.map((item) => [item.skill, item]));
    expect(byName.SQL).toMatchObject({ status: 'MET', current: 4 });
    expect(byName.Python).toMatchObject({ status: 'BELOW', current: 2, required: 3 });
    expect(byName.Statistics).toMatchObject({ status: 'MISSING', current: null });
    expect(result.metCount).toBe(1);
    expect(result.percent).toBe(Math.round((1 / role.requirements.length) * 100));
  });

  it('has unique slugs and sensible levels', () => {
    expect(new Set(TARGET_ROLES.map((entry) => entry.slug)).size).toBe(TARGET_ROLES.length);
    for (const entry of TARGET_ROLES)
      for (const requirement of entry.requirements) {
        expect(requirement.level).toBeGreaterThanOrEqual(1);
        expect(requirement.level).toBeLessThanOrEqual(5);
      }
  });
});
