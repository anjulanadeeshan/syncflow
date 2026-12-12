"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  NotebookPen,
  Share2,
  Columns3,
  Filter,
  Flag,
  List,
  Plus,
  Search,
  Settings,
  Tags,
  Timer,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AccessDenied } from "@/components/authorization/access-denied";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Button, buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { ApiError } from "@/lib/auth/api";
import { useOrganizations } from "@/lib/organizations/organization-context";
import { listAssignableMembers, listLabels, listTasks } from "@/lib/tasks/api";
import type {
  AssignableProjectMember,
  Label,
  ProjectTaskContext,
  Task,
  TaskPriority,
  TaskStatus,
  TaskQuery,
} from "@/lib/tasks/types";
import { TaskListRow } from "./task-list-row";

const KanbanBoard = dynamic(() =>
  import("@/components/board/kanban-board").then(
    (module) => module.KanbanBoard,
  ),
);
const CreateTaskDialog = dynamic(() =>
  import("./create-task-dialog").then((module) => module.CreateTaskDialog),
);
const LabelManagementDialog = dynamic(() =>
  import("./label-management-dialog").then(
    (module) => module.LabelManagementDialog,
  ),
);
const TaskDetailsPanel = dynamic(() =>
  import("./task-details-panel").then((module) => module.TaskDetailsPanel),
);

export function ProjectTasks({
  organizationId,
  projectId,
}: {
  organizationId: string;
  projectId: string;
}) {
  const { selectOrganization } = useOrganizations();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQueryKey = searchParams.toString();
  const taskQueryKey = useMemo(() => {
    const params = new URLSearchParams(urlQueryKey);
    params.delete("view");
    return params.toString();
  }, [urlQueryKey]);
  const metadataLoaded = useRef(false);
  const hasLoaded = useRef(false);
  const loadSequence = useRef(0);
  const [project, setProject] = useState<ProjectTaskContext | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<AssignableProjectMember[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createColumnId, setCreateColumnId] = useState<string>();
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const limit = 12;
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const view = searchParams.get("view") === "board" ? "board" : "list";

  const query = useMemo<TaskQuery>(() => {
    const params = new URLSearchParams(taskQueryKey);
    return {
      page,
      limit,
      search: params.get("search") || undefined,
      includeDescription: true,
      priority: (params.get("priority") || undefined) as
        TaskPriority | undefined,
      status: (params.get("status") || undefined) as TaskStatus | undefined,
      assigneeId: params.get("assigneeId") || undefined,
      labelId: params.get("labelId") || undefined,
      dueFrom: params.get("dueFrom") || undefined,
      dueTo: params.get("dueTo") || undefined,
      sortBy: (params.get("sortBy") || "updatedAt") as TaskQuery["sortBy"],
      sortOrder: (params.get("sortOrder") || "desc") as TaskQuery["sortOrder"],
    };
  }, [limit, page, taskQueryKey]);

  const hasFilters = Boolean(
    query.search ||
    query.priority ||
    query.status ||
    query.assigneeId ||
    query.labelId ||
    query.dueFrom ||
    query.dueTo,
  );

  function updateQuery(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(urlQueryKey);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    if (!("page" in updates)) params.delete("page");
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }

  const load = useCallback(async () => {
    const requestId = loadSequence.current + 1;
    loadSequence.current = requestId;
    const initialLoad = !hasLoaded.current;
    if (initialLoad) setLoading(true);
    else setRefreshing(true);
    setError("");
    setAccessDenied(false);
    try {
      const metadataRequest = metadataLoaded.current
        ? Promise.resolve(null)
        : Promise.all([
            listAssignableMembers(organizationId, projectId),
            listLabels(organizationId, projectId),
          ]);
      const [taskResponse, metadataResponse] = await Promise.all([
        listTasks(organizationId, projectId, query),
        metadataRequest,
      ]);
      if (requestId !== loadSequence.current) return;
      setProject(taskResponse.project);
      setTasks(taskResponse.tasks);
      setTotal(taskResponse.total);
      if (metadataResponse) {
        const [memberResponse, labelResponse] = metadataResponse;
        setMembers(memberResponse.members);
        setLabels(labelResponse.labels);
        metadataLoaded.current = true;
      }
      setSelectedTask((current) =>
        current
          ? (taskResponse.tasks.find((task) => task.id === current.id) ?? null)
          : null,
      );
      hasLoaded.current = true;
    } catch (caught) {
      if (requestId !== loadSequence.current) return;
      if (caught instanceof ApiError && caught.status === 403) {
        setAccessDenied(true);
      } else {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Unable to load project tasks.",
        );
      }
    } finally {
      if (requestId === loadSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [organizationId, projectId, query]);

  useEffect(() => {
    selectOrganization(organizationId);
  }, [organizationId, selectOrganization]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const search = String(data.get("search") ?? "").trim();
    updateQuery({ search: search || undefined });
  }

  function handleTaskChanged(task: Task) {
    setSelectedTask(task);
    setTasks((current) =>
      current.map((item) => (item.id === task.id ? task : item)),
    );
    setBoardRefreshKey((current) => current + 1);
  }

  function handleTaskCreated(task: Task) {
    setCreateOpen(false);
    setSelectedTask(task);
    setCreateColumnId(undefined);
    setBoardRefreshKey((current) => current + 1);
    if (page === 1) void load();
    else updateQuery({ page: "1" });
  }

  function handleTaskArchived(taskId: string) {
    setSelectedTask(null);
    setTasks((current) => current.filter((task) => task.id !== taskId));
    setTotal((current) => Math.max(0, current - 1));
    setBoardRefreshKey((current) => current + 1);
    void load();
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <DashboardShell
      title={project?.name ?? "Project tasks"}
      description={
        project
          ? `${project.key} · ${project.description ?? "Plan and track project work."}`
          : "Loading project details…"
      }
      actions={
        project ? (
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: "Milestones", path: "milestones", icon: Flag },
              { label: "Time", path: "time", icon: Timer },
              { label: "Logbook", path: "logbook", icon: BookOpen },
              { label: "Notes", path: "notes", icon: NotebookPen },
              { label: "Share", path: "share", icon: Share2 },
            ].map(({ label, path, icon: Icon }) => (
              <Link
                key={path}
                href={`/organizations/${organizationId}/projects/${projectId}/${path}`}
                className={buttonClassName({ variant: "secondary" })}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="hidden lg:inline">{label}</span>
                <span className="sr-only lg:hidden">{label}</span>
              </Link>
            ))}
            <Link
              href={`/organizations/${organizationId}/projects/${projectId}/settings`}
              className={buttonClassName({ variant: "secondary" })}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </Link>
            {project.role === "PROJECT_MANAGER" && !project.archivedAt ? (
              <Button
                type="button"
                onClick={() => setLabelsOpen(true)}
                variant="secondary"
              >
                <Tags className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Labels</span>
              </Button>
            ) : null}
            {!project.archivedAt ? (
              <Button
                type="button"
                onClick={() => {
                  setCreateColumnId(undefined);
                  setCreateOpen(true);
                }}
                variant="primary"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create task
              </Button>
            ) : null}
          </div>
        ) : null
      }
    >
      {accessDenied ? (
        <AccessDenied message="You are not authorized to work with tasks in this project." />
      ) : error && !project ? (
        <div
          role="alert"
          className="rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      ) : loading ? (
        <div
          role="status"
          className="rounded-md border border-line bg-surface p-5 text-secondary"
        >
          Loading project tasks…
        </div>
      ) : project ? (
        <div className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300"
            >
              {error}
            </div>
          ) : null}
          {project.archivedAt ? (
            <div className="rounded-md border border-amber-900/60 bg-amber-950/25 px-4 py-3 text-sm text-amber-300">
              This project is archived and its tasks are read-only.
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3">
            <div
              className="inline-flex rounded-md border border-line bg-surface p-0.5"
              aria-label="Project view"
            >
              <button
                type="button"
                onClick={() => updateQuery({ view: "board" })}
                className={`inline-flex h-8 items-center gap-2 rounded px-3 text-xs font-medium ${view === "board" ? "bg-elevated text-foreground" : "text-secondary hover:text-foreground"}`}
                aria-pressed={view === "board"}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" /> Board
              </button>
              <button
                type="button"
                onClick={() => updateQuery({ view: "list" })}
                className={`inline-flex h-8 items-center gap-2 rounded px-3 text-xs font-medium ${view === "list" ? "bg-elevated text-foreground" : "text-secondary hover:text-foreground"}`}
                aria-pressed={view === "list"}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" /> List
              </button>
            </div>
            <span className="text-xs text-muted">
              {refreshing ? "Updating\u2026 " : ""}
              {total} {total === 1 ? "task" : "tasks"}
            </span>
          </div>
          {view === "board" ? (
            <KanbanBoard
              organizationId={organizationId}
              projectId={projectId}
              refreshKey={boardRefreshKey}
              onAddTask={(columnId) => {
                setCreateColumnId(columnId);
                setCreateOpen(true);
              }}
              onOpenTask={setSelectedTask}
            />
          ) : (
            <>
              <div className="border-t border-line pt-4">
                <h2 className="text-base font-medium">Task list</h2>
                <p className="mt-1 text-sm text-secondary">
                  Search, filter, sort, and open tasks outside the board.
                </p>
              </div>
              <section className="border-y border-line bg-surface/40 py-2">
                <form
                  className="flex flex-col gap-2 px-2 sm:flex-row"
                  onSubmit={handleSearch}
                >
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">Search tasks</span>
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted"
                      aria-hidden="true"
                    />
                    <input
                      key={query.search ?? ""}
                      name="search"
                      type="search"
                      defaultValue={query.search ?? ""}
                      maxLength={200}
                      placeholder="Search task titles and descriptions"
                      className="h-9 w-full rounded-md border border-line-strong bg-app pl-8 pr-3 text-sm outline-none focus:border-accent"
                    />
                  </label>
                  <Button type="submit" variant="secondary">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Search
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setFiltersOpen((current) => !current)}
                    variant={hasFilters ? "primary" : "secondary"}
                    aria-expanded={filtersOpen}
                  >
                    <Filter className="h-4 w-4" aria-hidden="true" />
                    Filters
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      router.replace(`${pathname}?view=list`, {
                        scroll: false,
                      });
                    }}
                    disabled={!hasFilters}
                    variant="ghost"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear
                  </Button>
                </form>
                {filtersOpen || hasFilters ? (
                  <>
                    <div className="mt-2 grid gap-2 border-t border-line px-2 pt-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                      <select
                        aria-label="Filter by priority"
                        value={query.priority ?? ""}
                        onChange={(event) =>
                          updateQuery({
                            priority: event.target.value || undefined,
                          })
                        }
                        className="h-9 rounded-md border border-line-strong bg-app px-2.5 text-xs text-secondary"
                      >
                        <option value="">All priorities</option>
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                      <select
                        aria-label="Filter by status"
                        value={query.status ?? ""}
                        onChange={(event) =>
                          updateQuery({
                            status: event.target.value || undefined,
                          })
                        }
                        className="h-9 rounded-md border border-line-strong bg-app px-2.5 text-xs text-secondary"
                      >
                        <option value="">All statuses</option>
                        <option value="TODO">To do</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="DONE">Done</option>
                      </select>
                      <select
                        aria-label="Filter by assignee"
                        value={query.assigneeId ?? ""}
                        onChange={(event) =>
                          updateQuery({
                            assigneeId: event.target.value || undefined,
                          })
                        }
                        className="h-9 rounded-md border border-line-strong bg-app px-2.5 text-xs text-secondary"
                      >
                        <option value="">All assignees</option>
                        {members.map((member) => (
                          <option key={member.user.id} value={member.user.id}>
                            {member.user.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter by label"
                        value={query.labelId ?? ""}
                        onChange={(event) =>
                          updateQuery({
                            labelId: event.target.value || undefined,
                          })
                        }
                        className="h-9 rounded-md border border-line-strong bg-app px-2.5 text-xs text-secondary"
                      >
                        <option value="">All labels</option>
                        {labels.map((label) => (
                          <option key={label.id} value={label.id}>
                            {label.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Sort tasks by"
                        value={query.sortBy ?? "updatedAt"}
                        onChange={(event) =>
                          updateQuery({ sortBy: event.target.value })
                        }
                        className="h-9 rounded-md border border-line-strong bg-app px-2.5 text-xs text-secondary"
                      >
                        <option value="updatedAt">Recently updated</option>
                        <option value="createdAt">Created date</option>
                        <option value="dueDate">Due date</option>
                        <option value="priority">Priority</option>
                      </select>
                      <select
                        aria-label="Sort direction"
                        value={query.sortOrder ?? "desc"}
                        onChange={(event) =>
                          updateQuery({ sortOrder: event.target.value })
                        }
                        className="h-9 rounded-md border border-line-strong bg-app px-2.5 text-xs text-secondary"
                      >
                        <option value="desc">Descending</option>
                        <option value="asc">Ascending</option>
                      </select>
                    </div>
                    <div className="mt-2 grid gap-2 px-2 sm:grid-cols-2">
                      <label className="text-xs font-medium text-secondary">
                        Due from
                        <input
                          type="date"
                          value={query.dueFrom?.slice(0, 10) ?? ""}
                          onChange={(event) =>
                            updateQuery({
                              dueFrom: event.target.value || undefined,
                            })
                          }
                          className="mt-1 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-xs text-foreground"
                        />
                      </label>
                      <label className="text-xs font-medium text-secondary">
                        Due to
                        <input
                          type="date"
                          value={query.dueTo?.slice(0, 10) ?? ""}
                          onChange={(event) =>
                            updateQuery({
                              dueTo: event.target.value || undefined,
                            })
                          }
                          className="mt-1 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-xs text-foreground"
                        />
                      </label>
                    </div>
                  </>
                ) : null}
              </section>
              {tasks.length === 0 ? (
                <EmptyState
                  title={
                    hasFilters ? "No tasks match these filters" : "No tasks yet"
                  }
                  description={
                    hasFilters
                      ? "Try changing or clearing one or more filters."
                      : "Create the first task to start tracking project work."
                  }
                  action={
                    !project.archivedAt && !hasFilters ? (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => setCreateOpen(true)}
                      >
                        <Plus className="h-4 w-4" />
                        Create first task
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="overflow-hidden rounded-md border border-line bg-surface">
                  {tasks.map((task) => (
                    <TaskListRow
                      key={task.id}
                      task={task}
                      projectKey={project.key}
                      onOpen={() => setSelectedTask(task)}
                    />
                  ))}
                </div>
              )}

              {totalPages > 1 ? (
                <nav
                  className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2"
                  aria-label="Task pagination"
                >
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() =>
                      updateQuery({ page: String(Math.max(1, page - 1)) })
                    }
                    className={buttonClassName({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    Previous
                  </button>
                  <span className="text-xs text-secondary">
                    Page {page} of {totalPages} · {total} tasks
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => updateQuery({ page: String(page + 1) })}
                    className={buttonClassName({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    Next
                  </button>
                </nav>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {createOpen && project ? (
        <CreateTaskDialog
          organizationId={organizationId}
          projectId={projectId}
          members={members}
          labels={labels}
          workflowColumnId={createColumnId}
          onClose={() => setCreateOpen(false)}
          onCreated={handleTaskCreated}
        />
      ) : null}
      {selectedTask && project ? (
        <TaskDetailsPanel
          task={selectedTask}
          projectKey={project.key}
          members={members}
          labels={labels}
          onClose={() => setSelectedTask(null)}
          onChanged={handleTaskChanged}
          onArchived={handleTaskArchived}
        />
      ) : null}
      {labelsOpen && project ? (
        <LabelManagementDialog
          organizationId={organizationId}
          projectId={projectId}
          labels={labels}
          onClose={() => setLabelsOpen(false)}
          onChanged={(nextLabels) => {
            setLabels(nextLabels);
            void load();
          }}
        />
      ) : null}
    </DashboardShell>
  );
}
