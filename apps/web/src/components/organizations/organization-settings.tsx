"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AccessDenied } from "@/components/authorization/access-denied";
import { OrganizationPermissionGate } from "@/components/authorization/permission-gate";
import { ApiError } from "@/lib/auth/api";
import {
  canAssignOrganizationRole,
  canRemoveOrganizationRole,
  hasOrganizationPermission,
  ORGANIZATION_PERMISSIONS,
} from "@/lib/authorization/permissions";
import {
  getOrganization,
  listInvitations,
  listMembers,
  removeInvitation,
  removeMember,
  updateMemberRole,
  updateOrganization,
} from "@/lib/organizations/api";
import { useOrganizations } from "@/lib/organizations/organization-context";
import type {
  OrganizationDetails,
  OrganizationInvitation,
  OrganizationMember,
  OrganizationRole,
} from "@/lib/organizations/types";

const InviteMemberModal = dynamic(() =>
  import("./invite-member-modal").then((module) => module.InviteMemberModal),
);

export function OrganizationSettings({
  organizationId,
}: {
  organizationId: string;
}) {
  const { selectOrganization, reloadOrganizations } = useOrganizations();
  const [organization, setOrganization] = useState<OrganizationDetails | null>(
    null,
  );
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [workingInvitationId, setWorkingInvitationId] = useState<string | null>(
    null,
  );
  const invitationActions = useRef(new Set<string>());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setAccessDenied(false);
    try {
      const [details, memberResponse] = await Promise.all([
        getOrganization(organizationId),
        listMembers(organizationId),
      ]);
      setOrganization(details.organization);
      setMembers(memberResponse.members);
      if (
        hasOrganizationPermission(
          details.organization.role,
          ORGANIZATION_PERMISSIONS.READ_INVITATIONS,
        )
      ) {
        const invitationResponse = await listInvitations(organizationId);
        setInvitations(invitationResponse.invitations);
      } else {
        setInvitations([]);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        setAccessDenied(true);
      } else {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Unable to load organization settings.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    selectOrganization(organizationId);
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, organizationId, selectOrganization]);

  async function handleSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    try {
      await updateOrganization(organizationId, {
        name: String(form.get("name") ?? "").trim(),
        slug: String(form.get("slug") ?? "").trim(),
      });
      await Promise.all([load(), reloadOrganizations()]);
      setNotice("Organization settings updated.");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to update settings.",
      );
    }
  }

  async function handleRoleChange(userId: string, role: OrganizationRole) {
    setError("");
    try {
      await updateMemberRole(organizationId, userId, role);
      await load();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to change this role.",
      );
    }
  }

  async function handleRemove(member: OrganizationMember) {
    if (!window.confirm(`Remove ${member.user.name} from this organization?`))
      return;
    setError("");
    try {
      await removeMember(organizationId, member.user.id);
      await Promise.all([load(), reloadOrganizations()]);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to remove this member.",
      );
    }
  }

  async function handleInvitationAction(invitation: OrganizationInvitation) {
    if (invitationActions.current.has(invitation.id)) return;

    const isPending = invitation.status === "PENDING";
    const action = isPending ? "Cancel" : "Permanently delete";
    if (!window.confirm(`${action} the invitation for ${invitation.email}?`)) {
      return;
    }
    invitationActions.current.add(invitation.id);
    setError("");
    setNotice("");
    setWorkingInvitationId(invitation.id);
    try {
      await removeInvitation(organizationId, invitation.id);
      if (isPending) {
        await load();
        setError("");
        setNotice("Invitation cancelled. It can now be deleted from the list.");
      } else {
        setInvitations((current) =>
          current.filter((item) => item.id !== invitation.id),
        );
        setError("");
        setNotice("Invitation history deleted.");
      }
    } catch (caught) {
      setNotice("");
      setError(
        caught instanceof ApiError
          ? caught.message
          : `Unable to ${isPending ? "cancel" : "delete"} this invitation.`,
      );
    } finally {
      invitationActions.current.delete(invitation.id);
      setWorkingInvitationId(null);
    }
  }

  const canInvite = hasOrganizationPermission(
    organization?.role,
    ORGANIZATION_PERMISSIONS.INVITE_MEMBERS,
  );
  const canUpdateSettings = hasOrganizationPermission(
    organization?.role,
    ORGANIZATION_PERMISSIONS.UPDATE_SETTINGS,
  );
  const canAssignRoles = hasOrganizationPermission(
    organization?.role,
    ORGANIZATION_PERMISSIONS.ASSIGN_ROLES,
  );

  if (accessDenied) {
    return (
      <DashboardShell
        title="Access denied"
        description="Organization permission required."
      >
        <AccessDenied message="Your current organization role does not allow this action." />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      title={
        organization ? `${organization.name} settings` : "Organization settings"
      }
      description="Manage workspace identity, members, roles, and invitations."
      actions={
        <OrganizationPermissionGate
          role={organization?.role}
          permission={ORGANIZATION_PERMISSIONS.INVITE_MEMBERS}
        >
          <Button
            type="button"
            onClick={() => setInviteOpen(true)}
            variant="primary"
          >
            <Plus className="h-4 w-4" />
            Invite member
          </Button>
        </OrganizationPermissionGate>
      }
    >
      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="mb-4 rounded-md border border-emerald-900/60 bg-emerald-950/30 p-3 text-sm text-emerald-300"
        >
          {notice}
        </div>
      ) : null}
      {loading ? (
        <div className="rounded-md border border-line bg-surface p-5 text-secondary">
          Loading members and invitations…
        </div>
      ) : organization ? (
        <div className="space-y-6">
          <section className="rounded-md border border-line bg-surface p-5">
            <div className="mb-4">
              <h2 className="text-base font-medium">Workspace details</h2>
              <p className="mt-1 text-xs text-secondary">
                Only owners can change these settings.
              </p>
            </div>
            <form
              key={organization.updatedAt}
              className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              onSubmit={handleSettings}
            >
              <label className="block text-xs font-medium text-secondary">
                Name
                <input
                  name="name"
                  defaultValue={organization.name}
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={!canUpdateSettings}
                  className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm text-foreground disabled:opacity-60"
                />
              </label>
              <label className="block text-xs font-medium text-secondary">
                Slug
                <input
                  name="slug"
                  defaultValue={organization.slug}
                  required
                  minLength={3}
                  maxLength={50}
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  disabled={!canUpdateSettings}
                  className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 font-mono text-sm text-foreground disabled:opacity-60"
                />
              </label>
              {canUpdateSettings ? (
                <Button type="submit" variant="primary">
                  Save
                </Button>
              ) : null}
            </form>
          </section>

          <section
            id="members"
            className="overflow-hidden rounded-md border border-line bg-surface"
          >
            <div className="border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-medium">
                <Users className="h-4 w-4 text-muted" />
                Members
              </h2>
              <p className="mt-1 text-xs text-secondary">
                {members.length} active organization members.
              </p>
            </div>
            {members.length === 0 ? (
              <p className="p-6 text-slate-400">No members found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="bg-app/60 text-[11px] uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-5 py-2.5">Member</th>
                      <th className="px-5 py-2.5">Role</th>
                      <th className="px-5 py-2.5">Joined</th>
                      <th className="px-5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {members.map((member) => {
                      const canRemove = canRemoveOrganizationRole(
                        organization.role,
                        member.role,
                      );
                      return (
                        <tr
                          key={member.user.id}
                          className="hover:bg-elevated/35"
                        >
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={member.user.name} />
                              <div>
                                <p className="font-medium text-foreground">
                                  {member.user.name}
                                </p>
                                <p className="text-xs text-muted">
                                  {member.user.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            {canAssignRoles ? (
                              <select
                                aria-label={`Role for ${member.user.name}`}
                                value={member.role}
                                onChange={(event) =>
                                  void handleRoleChange(
                                    member.user.id,
                                    event.target.value as OrganizationRole,
                                  )
                                }
                                className="h-8 rounded-md border border-line-strong bg-app px-2 text-xs"
                              >
                                <option value="OWNER">Owner</option>
                                <option value="ADMIN">Admin</option>
                                <option value="MEMBER">Member</option>
                              </select>
                            ) : (
                              member.role
                            )}
                          </td>
                          <td className="px-5 py-3 text-secondary">
                            {new Date(member.joinedAt).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {canRemove ? (
                              <button
                                type="button"
                                onClick={() => void handleRemove(member)}
                                className="text-xs text-red-400 hover:text-red-300"
                              >
                                Remove
                              </button>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {canInvite ? (
            <section className="overflow-hidden rounded-md border border-line bg-surface">
              <div className="border-b border-line px-5 py-4">
                <h2 className="text-base font-medium">Invitations</h2>
                <p className="mt-1 text-xs text-secondary">
                  Invitation links expire and can only be used once.
                </p>
              </div>
              {invitations.length === 0 ? (
                <p className="p-6 text-slate-400">
                  No invitations have been sent.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-3">Email</th>
                        <th className="px-6 py-3">Role</th>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3">Expires</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {invitations.map((invitation) => (
                        <tr key={invitation.id}>
                          <td className="px-6 py-4">
                            <p className="font-medium text-white">
                              {invitation.email}
                            </p>
                            <p className="text-slate-500">
                              by {invitation.invitedBy.name}
                            </p>
                          </td>
                          <td className="px-6 py-4">{invitation.role}</td>
                          <td className="px-6 py-4">
                            <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold">
                              {invitation.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-slate-400">
                            {new Date(
                              invitation.expiresAt,
                            ).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {canAssignOrganizationRole(
                              organization.role,
                              invitation.role,
                            ) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleInvitationAction(invitation)
                                }
                                disabled={workingInvitationId === invitation.id}
                                className="text-red-400 hover:text-red-300 disabled:cursor-wait disabled:opacity-60"
                              >
                                {workingInvitationId === invitation.id
                                  ? "Working…"
                                  : invitation.status === "PENDING"
                                    ? "Cancel"
                                    : "Delete"}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}
        </div>
      ) : null}
      {inviteOpen && organization ? (
        <InviteMemberModal
          organizationId={organizationId}
          actorRole={organization.role}
          onClose={() => setInviteOpen(false)}
          onInvited={load}
        />
      ) : null}
    </DashboardShell>
  );
}
