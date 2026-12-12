import Link from 'next/link';
import { LockKeyhole } from 'lucide-react';

export function AccessDenied({
  title = 'Access denied',
  message = 'You do not have permission to view or change this resource.',
}: {
  title?: string;
  message?: string;
}) {
  return (
    <section
      role="alert"
      className="rounded-md border border-amber-900/70 bg-amber-950/20 p-6"
    >
      <LockKeyhole className="h-5 w-5 text-amber-400" aria-hidden="true" />
      <p className="mt-3 text-xs font-medium uppercase tracking-wider text-amber-400">Permission required</p>
      <h2 className="mt-2 text-xl font-medium text-foreground">{title}</h2>
      <p className="mt-2 max-w-xl text-sm text-secondary">{message}</p>
      <Link
        href="/dashboard"
        className="mt-5 inline-flex h-9 items-center rounded-md border border-line-strong px-3.5 text-sm font-medium hover:bg-elevated"
      >
        Return to dashboard
      </Link>
    </section>
  );
}
