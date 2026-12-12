'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/auth/api';
import { useAuth } from '@/lib/auth/auth-context';
import {
  acceptInvitation,
  getInvitation,
  rejectInvitation,
} from '@/lib/organizations/api';
import { useOrganizations } from '@/lib/organizations/organization-context';
import type { OrganizationRole } from '@/lib/organizations/types';

type InvitationPreview = {
  organization: { id: string; name: string; slug: string };
  email: string;
  role: OrganizationRole;
  expiresAt: string;
};

export function InvitationAcceptance() {
  const router = useRouter();
  const { user, isLoading: authLoading, logout } = useAuth();
  const { reloadOrganizations, selectOrganization } = useOrganizations();
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [token, setToken] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      setToken(hash.get('token') ?? '');
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (authLoading || !token || !user) return;
    let active = true;
    getInvitation(token)
      .then((response) => {
        if (active) setInvitation(response.invitation);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : 'Unable to load this invitation.');
          setErrorCode(caught instanceof ApiError ? caught.code : '');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, token, user]);

  async function handleAccept() {
    setSubmitting(true);
    setError('');
    setErrorCode('');
    try {
      const response = await acceptInvitation(token);
      await reloadOrganizations();
      selectOrganization(response.organization.id);
      router.replace(`/organizations/${response.organization.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to accept this invitation.');
      setErrorCode(caught instanceof ApiError ? caught.code : '');
      setSubmitting(false);
    }
  }

  async function handleReject() {
    setSubmitting(true);
    setError('');
    setErrorCode('');
    try {
      await rejectInvitation(token);
      setRejected(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to reject this invitation.');
      setErrorCode(caught instanceof ApiError ? caught.code : '');
    } finally {
      setSubmitting(false);
    }
  }

  const returnPath = `/invitations/accept#token=${encodeURIComponent(token)}`;

  async function handleSwitchAccount() {
    setSwitchingAccount(true);
    try {
      await logout();
    } finally {
      router.replace(`/login?next=${encodeURIComponent(returnPath)}`);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-app px-4 py-12 text-foreground">
      <section className="w-full max-w-lg rounded-lg border border-line bg-surface p-6 sm:p-8">
        <Link href="/" className="flex items-center gap-2.5 text-[15px] font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-xs text-white">S</span>SyncFlow
        </Link>

        {!token || authLoading || (Boolean(user) && loading) ? (
          <p className="mt-8 text-secondary">Loading invitation...</p>
        ) : !user ? (
          <div className="mt-8">
            <h1 className="text-2xl font-semibold">Sign in to continue</h1>
            <p className="mt-3 text-secondary">
              Invitation acceptance is tied to the invited email address.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/login?next=${encodeURIComponent(returnPath)}`}
                className="h-9 rounded-md bg-accent px-4 py-2 text-center text-sm font-medium hover:bg-[#7680e3]"
              >
                Sign in
              </Link>
              <Link
                href={`/register?next=${encodeURIComponent(returnPath)}`}
                className="h-9 rounded-md border border-line-strong px-4 py-2 text-center text-sm font-medium hover:bg-elevated"
              >
                Create account
              </Link>
            </div>
          </div>
        ) : rejected ? (
          <div className="mt-8">
            <h1 className="text-2xl font-semibold">Invitation rejected</h1>
            <p className="mt-3 text-secondary">The invitation can no longer be used.</p>
            <Link href="/dashboard" className="mt-6 inline-flex text-sm font-medium text-accent">
              Return to dashboard
            </Link>
          </div>
        ) : error ? (
          <div className="mt-8">
            <h1 className="text-2xl font-semibold">Invitation unavailable</h1>
            <p role="alert" className="mt-3 text-red-300">{error}</p>
            {errorCode === 'INVITATION_EMAIL_MISMATCH' ? (
              <div className="mt-6 space-y-3">
                <p className="text-sm text-secondary">
                  Sign out and use the email address that received this invitation.
                </p>
                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  disabled={switchingAccount}
                  className="h-9 w-full rounded-md bg-accent px-4 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60 sm:w-auto"
                >
                  {switchingAccount ? 'Signing out...' : 'Sign in with another account'}
                </button>
              </div>
            ) : null}
            <Link href="/dashboard" className="mt-6 inline-flex text-sm font-medium text-accent">
              Return to dashboard
            </Link>
          </div>
        ) : invitation ? (
          <div className="mt-8">
            <p className="text-xs font-medium uppercase tracking-wider text-accent">
              Organization invitation
            </p>
            <h1 className="mt-3 text-2xl font-medium">Join {invitation.organization.name}</h1>
            <p className="mt-3 text-secondary">
              You were invited as{' '}
              <strong className="text-foreground">{invitation.role.toLowerCase()}</strong> using{' '}
              {invitation.email}.
            </p>
            <p className="mt-2 text-sm text-muted">
              Expires {new Date(invitation.expiresAt).toLocaleString()}
            </p>
            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleReject}
                disabled={submitting}
                className="h-9 rounded-md border border-line-strong px-4 text-sm font-medium hover:bg-elevated disabled:opacity-60"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={handleAccept}
                disabled={submitting}
                className="h-9 rounded-md bg-accent px-4 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60"
              >
                {submitting ? 'Working...' : 'Accept invitation'}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </main>
  );
}
