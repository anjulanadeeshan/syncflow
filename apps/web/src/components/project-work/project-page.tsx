'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Flag, KanbanSquare, NotebookPen, Settings, Share2, Timer } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { getProject } from '@/lib/projects/api';
import { cn } from '@/lib/ui/cn';

const TABS = [
  { key: 'board', label: 'Board', icon: KanbanSquare, path: '' },
  { key: 'milestones', label: 'Milestones', icon: Flag, path: '/milestones' },
  { key: 'time', label: 'Time', icon: Timer, path: '/time' },
  { key: 'logbook', label: 'Logbook', icon: BookOpen, path: '/logbook' },
  { key: 'notes', label: 'Notes & links', icon: NotebookPen, path: '/notes' },
  { key: 'share', label: 'Share', icon: Share2, path: '/share' },
  { key: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
] as const;

export type ProjectTab = (typeof TABS)[number]['key'];

/** Shared frame for the project's extra pages: title, project name and a tab row. */
export function ProjectPage({ organizationId, projectId, tab, title, description, children }: {
  organizationId: string; projectId: string; tab: ProjectTab; title: string; description: string; children: ReactNode;
}) {
  const [name, setName] = useState('');
  useEffect(() => {
    let active = true;
    getProject(organizationId, projectId).then((response) => { if (active) setName(response.project.name); }, () => undefined);
    return () => { active = false; };
  }, [organizationId, projectId]);

  const root = `/organizations/${organizationId}/projects/${projectId}`;
  return (
    <DashboardShell title={name ? `${name} · ${title}` : title} description={description}>
      <nav aria-label="Project sections" className="mb-5 flex flex-wrap gap-1 border-b border-line pb-2">
        {TABS.map(({ key, label, icon: Icon, path }) => (
          <Link key={key} href={`${root}${path}`} aria-current={tab === key ? 'page' : undefined}
            className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm', tab === key ? 'bg-elevated text-foreground' : 'text-secondary hover:bg-elevated hover:text-foreground')}>
            <Icon className="h-4 w-4" aria-hidden="true" />{label}
          </Link>
        ))}
      </nav>
      {children}
    </DashboardShell>
  );
}
