'use client';

import { useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { FormField, SubmitButton } from '@/components/auth/form-fields';
import { ApiError, requestPasswordReset } from '@/lib/auth/api';

export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await requestPasswordReset(String(form.get('email') ?? '').trim());
      setSent(true);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 429
          ? 'Too many requests. Please wait a minute and try again.'
          : 'Unable to send the reset email right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email and we will send you a link to choose a new password."
      alternateText="Remembered it?"
      alternateHref="/login"
      alternateLabel="Back to sign in"
    >
      {sent ? (
        <div role="status" className="rounded-md border border-line-strong bg-surface px-3 py-3 text-sm text-secondary">
          If an account exists for that email, a reset link is on its way. The link works once and expires in 60 minutes.
        </div>
      ) : (
        <form method="post" className="space-y-4" onSubmit={handleSubmit}>
          {error ? (
            <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2.5 text-sm text-red-300">{error}</div>
          ) : null}
          <FormField label="Email address" name="email" type="email" autoComplete="email" maxLength={254} required disabled={submitting} />
          <SubmitButton loading={submitting}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}
