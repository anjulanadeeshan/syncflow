"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, FolderKanban, Plus, Users } from "lucide-react";
import { Button, buttonClassName } from "@/components/ui/button";
import {
  ORGANIZATION_PERMISSIONS,
  hasOrganizationPermission,
} from "@/lib/authorization/permissions";
import { ApiError } from "@/lib/auth/api";
import type { OrganizationRole } from "@/lib/organizations/types";
import { listProjects } from "@/lib/projects/api";
import type { ProjectDetails, ProjectSummary } from "@/lib/projects/types";

const CreateProjectDialog = dynamic(() =>
  import("./create-project-dialog").then(
    (module) => module.CreateProjectDialog,
  ),
);

export function ProjectList({
  organizationId,
  organizationRole,
}: {
  organizationId: string;
  organizationRole: OrganizationRole;
}) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const hasLoaded = useRef(false);
  const loadSequence = useRef(0);
  const canCreate = hasOrganizationPermission(
    organizationRole,
    ORGANIZATION_PERMISSIONS.CREATE_PROJECTS,
  );
  const limit = 12;

  const load = useCallback(async () => {
    const requestId = loadSequence.current + 1;
    loadSequence.current = requestId;
    if (hasLoaded.current) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await listProjects(organizationId, page, limit);
      if (requestId !== loadSequence.current) return;
      setProjects(response.projects);
      setTotal(response.total);
      hasLoaded.current = true;
    } catch (caught) {
      if (requestId !== loadSequence.current) return;
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to load projects.",
      );
    } finally {
      if (requestId === loadSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [organizationId, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function handleCreated(project: ProjectDetails) {
    setCreateOpen(false);
    router.push(`/organizations/${organizationId}/projects/${project.id}`);
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <section className="mt-7">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
        <div>
          <h2 className="text-base font-medium">Projects</h2>
          <p className="mt-0.5 text-xs text-muted">
            Only projects where you are an explicit member are shown.
          </p>
        </div>
        {canCreate ? (
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            variant="primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create project
          </Button>
        ) : null}
      </div>

      {error && projects.length > 0 ? (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div
          role="status"
          className="mt-4 rounded-md border border-line bg-surface p-5 text-secondary"
        >
          Loading projects…
        </div>
      ) : error && projects.length === 0 ? (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-line-strong p-10 text-center">
          <FolderKanban
            className="mx-auto h-5 w-5 text-muted"
            aria-hidden="true"
          />
          <h3 className="mt-3 font-medium">No accessible projects</h3>
          <p className="mt-1 text-sm text-secondary">
            {canCreate
              ? "Create the first project for this organization."
              : "Ask a project manager to add you to a project."}
          </p>
          {canCreate ? (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4"
              variant="primary"
            >
              Create first project
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="overflow-hidden rounded-md border border-line bg-surface">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/organizations/${organizationId}/projects/${project.id}`}
                className="group grid grid-cols-[36px_minmax(0,1fr)_20px] items-center gap-3 border-b border-line px-4 py-3 transition-colors last:border-b-0 hover:bg-elevated/60 sm:grid-cols-[36px_90px_minmax(0,1fr)_140px_90px_20px]"
              >
                <span className="grid h-8 w-8 place-items-center rounded-md border border-line bg-app text-muted">
                  <FolderKanban className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="hidden font-mono text-[11px] text-muted sm:block">
                  {project.key}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {project.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {project.description || "No description"}
                  </span>
                </span>
                <span className="hidden items-center gap-1.5 text-xs text-secondary sm:flex">
                  <Users className="h-3.5 w-3.5 text-muted" />
                  {project.memberCount} members
                </span>
                <span className="hidden text-xs text-secondary sm:block">
                  {project.taskCount} tasks
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
          {totalPages > 1 ? (
            <nav
              className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2"
              aria-label="Project pagination"
            >
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className={buttonClassName({ size: "sm" })}
              >
                Previous
              </button>
              <span className="text-xs text-secondary">
                {refreshing ? "Updating… " : ""}Page {page} of {totalPages} ·{" "}
                {total} projects
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
                className={buttonClassName({ size: "sm" })}
              >
                Next
              </button>
            </nav>
          ) : null}
        </div>
      )}

      {createOpen ? (
        <CreateProjectDialog
          organizationId={organizationId}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      ) : null}
    </section>
  );
}
