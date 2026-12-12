import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center rounded-md border border-dashed border-line-strong px-6 py-10 text-center">
      <Inbox className="h-5 w-5 text-muted" aria-hidden="true" />
      <h3 className="mt-3 font-medium text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-secondary">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function RouteLoading({ label }: { label: string }) {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-app px-6 text-secondary"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-sm">
        <span
          className="h-4 w-4 animate-pulse rounded-full border border-line-strong bg-elevated"
          aria-hidden="true"
        />
        {label}
      </div>
    </main>
  );
}
