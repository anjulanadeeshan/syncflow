'use client';

import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ApiError } from '@/lib/auth/api';
import { cn } from '@/lib/ui/cn';

export const fieldClass =
  'mt-1.5 w-full rounded-md border border-line-strong bg-app px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none disabled:opacity-60';

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300">
      {message}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {hint ? <span className="mt-1 block text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export function Dialog({ title, description, onClose, children }: { title: string; description?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className="my-auto w-full max-w-lg rounded-lg border border-line bg-surface p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {description ? <p className="mt-1 text-sm text-secondary">{description}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-md p-2 text-muted hover:bg-elevated hover:text-foreground">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </section>
    </div>
  );
}

export function ProgressBar({ percent, label, color = 'var(--accent)' }: { percent: number; label: string; color?: string }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span className="block h-full rounded-full transition-[width]" style={{ width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }} />
    </span>
  );
}

/** Five pips for a 1-5 level; a ring marks the target. */
export function LevelDots({ level, target }: { level: number; target?: number | null }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`Level ${level} of 5${target ? `, target ${target}` : ''}`}>
      {[1, 2, 3, 4, 5].map((pip) => (
        <span
          key={pip}
          className={cn(
            'h-2.5 w-2.5 rounded-full border',
            pip <= level ? 'border-accent bg-accent' : pip === target ? 'border-accent bg-transparent' : 'border-line-strong bg-transparent',
          )}
        />
      ))}
    </span>
  );
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatDay(value: string | null): string {
  if (!value) return '—';
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
