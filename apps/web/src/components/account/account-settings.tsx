'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { FormField } from '@/components/auth/form-fields';
import { Button } from '@/components/ui/button';
import { ApiError, changePassword } from '@/lib/auth/api';
import { useAuth } from '@/lib/auth/auth-context';

type Notice = { kind: 'success' | 'error'; text: string } | null;

function NoticeBanner({ notice }: { notice: Notice }) {
  if (!notice) return null;
  const tone =
    notice.kind === 'success'
      ? 'border-emerald-900/60 bg-emerald-950/30 text-emerald-300'
      : 'border-red-900/60 bg-red-950/40 text-red-300';
  return (
    <div role={notice.kind === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2.5 text-sm ${tone}`}>
      {notice.text}
    </div>
  );
}

function getTimeZones(current: string): string[] {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  return Array.from(new Set(['UTC', current, ...supported])).sort();
}

export function AccountSettings() {
  const { user, updateProfile } = useAuth();
  const [profileNotice, setProfileNotice] = useState<Notice>(null);
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const timeZones = useMemo(() => getTimeZones(user?.timezone ?? 'UTC'), [user?.timezone]);

  if (!user) return null;

  async function handleProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileNotice(null);
    setSavingProfile(true);
    const form = new FormData(event.currentTarget);
    try {
      await updateProfile({
        name: String(form.get('name') ?? '').trim(),
        timezone: String(form.get('timezone') ?? 'UTC'),
      });
      setProfileNotice({ kind: 'success', text: 'Profile saved.' });
    } catch (caught) {
      setProfileNotice({
        kind: 'error',
        text: caught instanceof ApiError && caught.details.length
          ? caught.details.map((detail) => detail.messages[0]).join(' ')
          : 'Unable to save your profile right now.',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordNotice(null);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const newPassword = String(form.get('newPassword') ?? '');
    if (newPassword !== String(form.get('confirmPassword') ?? '')) {
      setPasswordNotice({ kind: 'error', text: 'The new passwords do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword({
        currentPassword: String(form.get('currentPassword') ?? ''),
        newPassword,
      });
      formElement.reset();
      setPasswordNotice({ kind: 'success', text: 'Password changed. Your other devices were signed out.' });
    } catch (caught) {
      setPasswordNotice({
        kind: 'error',
        text: caught instanceof ApiError
          ? caught.details.length
            ? caught.details.map((detail) => detail.messages[0]).join(' ')
            : caught.message
          : 'Unable to change your password right now.',
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <section aria-labelledby="profile-heading" className="rounded-md border border-line bg-surface p-5">
        <h2 id="profile-heading" className="text-sm font-medium">Profile</h2>
        <p className="mt-1 text-xs text-secondary">Your time zone decides what counts as “today” for deadlines.</p>
        <form onSubmit={handleProfile} className="mt-4 space-y-4">
          <NoticeBanner notice={profileNotice} />
          <FormField label="Full name" name="name" defaultValue={user.name} minLength={2} maxLength={80} required disabled={savingProfile} />
          <FormField label="Email address" name="email" type="email" value={user.email} readOnly disabled />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-secondary">Time zone</span>
            <select name="timezone" defaultValue={user.timezone} disabled={savingProfile} className="h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/15">
              {timeZones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
            </select>
          </label>
          <Button type="submit" variant="primary" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</Button>
        </form>
      </section>

      <section aria-labelledby="workspaces-heading" className="rounded-md border border-line bg-surface p-5">
        <h2 id="workspaces-heading" className="text-sm font-medium">Workspaces</h2>
        <p className="mt-1 text-xs text-secondary">Your Personal workspace is ready to use. Create another one, or invite a supervisor or teammate, from here.</p>
        <Link href="/organizations" className="mt-4 inline-flex h-9 items-center rounded-md border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-elevated">Manage workspaces</Link>
      </section>

      <section aria-labelledby="password-heading" className="rounded-md border border-line bg-surface p-5">
        <h2 id="password-heading" className="text-sm font-medium">Change password</h2>
        <p className="mt-1 text-xs text-secondary">Changing your password signs you out everywhere else.</p>
        <form onSubmit={handlePassword} className="mt-4 space-y-4">
          <NoticeBanner notice={passwordNotice} />
          <FormField label="Current password" name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required disabled={savingPassword} />
          <FormField label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={savingPassword} />
          <p className="-mt-2 text-xs leading-5 text-muted">Use at least 12 characters with uppercase, lowercase, and a number.</p>
          <FormField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required disabled={savingPassword} />
          <Button type="submit" variant="primary" disabled={savingPassword}>{savingPassword ? 'Changing…' : 'Change password'}</Button>
        </form>
      </section>
    </div>
  );
}
