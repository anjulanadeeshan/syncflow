'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ApiError } from '@/lib/auth/api';
import { createProject } from '@/lib/projects/api';
import { listTemplates } from '@/lib/project-work/api';
import type { ProjectTemplateSummary } from '@/lib/project-work/types';
import type { ProjectDetails } from '@/lib/projects/types';

export function CreateProjectDialog({
  organizationId,
  onClose,
  onCreated,
}: {
  organizationId: string;
  onClose: () => void;
  onCreated: (project: ProjectDetails) => void;
}) {
  const nameInput = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState<ProjectTemplateSummary[]>([]);
  const [templateId, setTemplateId] = useState('');
  const chosen = templates.find((template) => template.id === templateId);

  useEffect(() => {
    listTemplates().then((response) => setTemplates(response.templates), () => undefined);
  }, []);

  useEffect(() => {
    nameInput.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await createProject(organizationId, {
        name: String(form.get('name') ?? '').trim(),
        key: String(form.get('key') ?? '').trim().toUpperCase(),
        description: String(form.get('description') ?? '').trim(),
        ...(templateId ? { templateId } : {}),
      });
      onCreated(response.project);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Unable to create the project.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-project-title"
        className="w-full max-w-xl rounded-lg border border-line bg-surface p-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="create-project-title" className="text-xl font-semibold">
              Create project
            </h2>
            <p className="mt-1 text-sm text-secondary">
              You will become the project manager. A default workflow will be created automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create project dialog"
            className="rounded-md p-2 text-muted hover:bg-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          {error ? (
            <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300">
              {error}
            </div>
          ) : null}
          {templates.length ? (
            <div>
              <label className="block text-sm font-medium" htmlFor="project-template">
                Start from
              </label>
              <select
                id="project-template"
                value={templateId}
                onChange={(event) => setTemplateId(event.target.value)}
                disabled={submitting}
                className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
              >
                <option value="">Blank project</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>{template.name}</option>
                ))}
              </select>
              {chosen ? (
                <p className="mt-1.5 text-xs text-secondary">
                  {chosen.description} Adds {chosen.taskCount} starter tasks, {chosen.milestoneCount} milestones and labels ({chosen.labels.join(', ')}).
                </p>
              ) : null}
            </div>
          ) : null}
          <label className="block text-sm font-medium">
            Project name
            <input
              ref={nameInput}
              name="name"
              required
              minLength={2}
              maxLength={120}
              disabled={submitting}
              className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
            />
          </label>
          <label className="block text-sm font-medium">
            Project key
            <input
              name="key"
              required
              minLength={2}
              maxLength={10}
              pattern="[A-Za-z][A-Za-z0-9]*"
              placeholder="SYNC"
              disabled={submitting}
              onInput={(event) => {
                event.currentTarget.value = event.currentTarget.value.toUpperCase();
              }}
              className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 font-mono text-sm uppercase outline-none focus:border-accent"
            />
            <span className="mt-1.5 block text-xs font-normal text-muted">
              Use 2–10 letters or numbers, starting with a letter. Example: SYNC.
            </span>
          </label>
          <label className="block text-sm font-medium">
            Description <span className="font-normal text-muted">(optional)</span>
            <textarea
              name="description"
              rows={4}
              maxLength={10000}
              disabled={submitting}
              className="mt-1.5 w-full resize-y rounded-md border border-line-strong bg-app px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 rounded-md border border-line-strong px-3.5 text-sm font-medium hover:bg-elevated"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-md border border-accent bg-accent px-3.5 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60"
            >
              {submitting ? 'Creating…' : 'Create project'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
