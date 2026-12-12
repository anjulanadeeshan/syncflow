'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { FormField, SubmitButton } from '@/components/auth/form-fields';
import { ApiError, completePasswordReset } from '@/lib/auth/api';

type FieldErrors = Partial<Record<'password' | 'confirmPassword', string>>;

export default function ResetPasswordPage() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    // The token travels in the URL fragment so it never reaches server logs.
    const value = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token');
    // Remove the token from the address bar and history entry once read.
    if (value) window.history.replaceState(null, '', window.location.pathname);
    queueMicrotask(() => setToken(value));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setError('');
    setFieldErrors({});
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (password !== String(form.get('confirmPassword') ?? '')) {
      setFieldErrors({ confirmPassword: 'Passwords do not match.' });
      return;
    }
    setSubmitting(true);
    try {
      await completePasswordReset({ token, password });
      setDone(true);
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.code === 'PASSWORD_RESET_TOKEN_INVALID') setToken(null);
        setError(caught.details.length ? 'Please correct the highlighted fields.' : caught.message);
        setFieldErrors(
          Object.fromEntries(caught.details.map((detail) => [detail.field === 'password' ? 'password' : detail.field, detail.messages[0]])) as FieldErrors,
        );
      } else {
        setError('Unable to reset your password right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      description="Pick a strong password you do not use anywhere else."
      alternateText="Back to"
      alternateHref="/login"
      alternateLabel="Sign in"
    >
      {done ? (
        <div role="status" className="space-y-4 text-sm text-secondary">
          <p className="rounded-md border border-line-strong bg-surface px-3 py-3">Your password was changed and all other devices were signed out.</p>
          <Link href="/login" className="flex h-9 w-full items-center justify-center rounded-md border border-accent bg-accent px-4 text-sm font-medium text-white hover:bg-[#7680e3]">Sign in</Link>
        </div>
      ) : token === undefined ? (
        <p role="status" className="text-sm text-secondary">Checking your link…</p>
      ) : token === null ? (
        <div role="alert" className="space-y-4 text-sm">
          <p className="rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2.5 text-red-300">{error || 'This password reset link is invalid or has expired.'}</p>
          <Link href="/forgot-password" className="text-accent hover:text-[#8b93ea]">Request a new link</Link>
        </div>
      ) : (
        <form method="post" className="space-y-4" onSubmit={handleSubmit}>
          {error ? (
            <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2.5 text-sm text-red-300">{error}</div>
          ) : null}
          <FormField label="New password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={submitting} error={fieldErrors.password} />
          <p className="-mt-2 text-xs leading-5 text-muted">Use at least 12 characters with uppercase, lowercase, and a number.</p>
          <FormField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required disabled={submitting} error={fieldErrors.confirmPassword} />
          <SubmitButton loading={submitting}>Change password</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}
