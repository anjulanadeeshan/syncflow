import Link from 'next/link';
import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';

export function AuthShell({
  title,
  description,
  alternateText,
  alternateHref,
  alternateLabel,
  children,
}: {
  title: string;
  description: string;
  alternateText: string;
  alternateHref: string;
  alternateLabel: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-app text-foreground lg:grid-cols-[minmax(0,1fr)_520px]">
      <section className="hidden border-r border-line bg-sidebar p-10 lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="flex items-center gap-2.5 text-[15px] font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-xs text-white">S</span>
          SyncFlow
        </Link>
        <div className="max-w-md">
          <p className="text-3xl font-medium leading-tight tracking-[-0.03em]">A focused workspace for shipping work that matters.</p>
          <ul className="mt-8 space-y-3 text-sm text-secondary">
            {['Isolated organization workspaces', 'Project-scoped roles and permissions', 'Flexible task lists and Kanban workflows'].map((item) => (
              <li key={item} className="flex items-center gap-3"><CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />{item}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted">Plan clearly. Move together.</p>
      </section>
      <div className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 flex items-center gap-2.5 text-[15px] font-semibold lg:hidden">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-xs text-white">S</span>
            SyncFlow
          </Link>
          <section>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-secondary">{description}</p>
            <div className="mt-7">{children}</div>
          </section>
          <p className="mt-6 text-sm text-secondary">
          {alternateText}{' '}
          <Link href={alternateHref} className="font-medium text-accent hover:text-[#8b93ea]">
            {alternateLabel}
          </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
