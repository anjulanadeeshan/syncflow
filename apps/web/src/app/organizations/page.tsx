'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ApiError } from '@/lib/auth/api';
import { createOrganization } from '@/lib/organizations/api';
import { useOrganizations } from '@/lib/organizations/organization-context';

const SLUG_FORMAT_HELP =
  'Use 3–50 lowercase letters or numbers, with single hyphens between words. Example: chero-labs-dev.';

function getSlugValidationMessage(input: HTMLInputElement): string {
  if (input.validity.tooShort) {
    return 'The slug must contain at least 3 characters.';
  }
  if (input.validity.tooLong) {
    return 'The slug cannot contain more than 50 characters.';
  }
  if (input.validity.patternMismatch) {
    return 'Use only lowercase letters (a–z), numbers (0–9), and single hyphens between words. Do not use spaces, underscores, or consecutive hyphens.';
  }
  return '';
}

export default function OrganizationsPage() {
  const { organizations, isLoading, error: loadError, reloadOrganizations, selectOrganization } = useOrganizations();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [slugError, setSlugError] = useState('');

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const slug = String(form.get('slug') ?? '').trim();
    try {
      const organization = await createOrganization({
        name: String(form.get('name') ?? '').trim(),
        ...(slug ? { slug } : {}),
      });
      await reloadOrganizations();
      selectOrganization(organization.id);
      formElement.reset();
      setSlugError('');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create the organization.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell title="Organizations" description="Create and switch between isolated SyncFlow workspaces.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          {isLoading ? (
            <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading organizations…</div>
          ) : loadError ? (
            <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300">{loadError}</div>
          ) : organizations.length === 0 ? (
            <div className="rounded-md border border-dashed border-line-strong p-10 text-center text-secondary">No organizations yet. Create one to begin.</div>
          ) : (
            <div className="overflow-hidden rounded-md border border-line bg-surface">
              {organizations.map((organization) => (
                <Link key={organization.id} href={`/organizations/${organization.id}`} onClick={() => selectOrganization(organization.id)} className="group grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 py-3 transition-colors last:border-b-0 hover:bg-elevated/55">
                  <span className="grid h-8 w-8 place-items-center rounded-md border border-line bg-app"><Building2 className="h-4 w-4 text-muted" /></span>
                  <span className="min-w-0"><h2 className="truncate text-sm font-medium text-foreground">{organization.name}</h2><p className="mt-0.5 truncate font-mono text-[11px] text-muted">/{organization.slug}</p><p className="mt-1 text-xs text-secondary">{organization.memberCount} members · {organization.role.toLowerCase()}</p></span>
                  <ArrowRight className="h-4 w-4 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              ))}
            </div>
          )}
        </section>
        <section className="h-fit rounded-md border border-line bg-surface p-5">
          <h2 className="text-base font-medium">Create organization</h2>
          <p className="mt-1 text-xs text-secondary">You will become its first owner.</p>
          <form className="mt-5 space-y-4" onSubmit={handleCreate}>
            {error ? <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300">{error}</div> : null}
            <label className="block text-xs font-medium text-secondary">Name<input name="name" required minLength={2} maxLength={100} disabled={submitting} className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm text-foreground outline-none focus:border-accent" /></label>
            <label className="block text-sm font-medium">
              Slug <span className="font-normal text-muted">(optional)</span>
              <input
                name="slug"
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                minLength={3}
                maxLength={50}
                disabled={submitting}
                placeholder="chero-labs-dev"
                title={SLUG_FORMAT_HELP}
                aria-invalid={slugError ? true : undefined}
                aria-describedby="organization-slug-help"
                onInvalid={(event) => {
                  event.preventDefault();
                  setSlugError(getSlugValidationMessage(event.currentTarget));
                }}
                onBlur={(event) => {
                  if (event.currentTarget.value && !event.currentTarget.validity.valid) {
                    setSlugError(getSlugValidationMessage(event.currentTarget));
                  }
                }}
                onInput={(event) => {
                  if (slugError) {
                    setSlugError(getSlugValidationMessage(event.currentTarget));
                  }
                }}
                className={`mt-1.5 h-9 w-full rounded-md border bg-app px-3 font-mono text-sm text-foreground outline-none focus:border-accent ${slugError ? 'border-red-500' : 'border-line-strong'}`}
              />
              <span
                id="organization-slug-help"
                role={slugError ? 'alert' : undefined}
                className={`mt-1.5 block text-xs ${slugError ? 'text-red-300' : 'font-normal text-muted'}`}
              >
                {slugError || SLUG_FORMAT_HELP}
              </span>
            </label>
            <button type="submit" disabled={submitting} className="h-9 w-full rounded-md border border-accent bg-accent px-4 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60">{submitting ? 'Creating…' : 'Create organization'}</button>
          </form>
        </section>
      </div>
    </DashboardShell>
  );
}
