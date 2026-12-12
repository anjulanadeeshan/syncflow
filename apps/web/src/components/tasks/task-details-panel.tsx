"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { ApiError } from "@/lib/auth/api";
import { TaskCollaboration } from "./task-collaboration";
import {
  archiveTask,
  createSubtask,
  deleteSubtask,
  updateSubtask,
  updateTask,
} from "@/lib/tasks/api";
import type {
  AssignableProjectMember,
  Label,
  Subtask,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/lib/tasks/types";

function toLocalDateTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function haveSameIds(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const rightIds = new Set(right);
  return left.every((id) => rightIds.has(id));
}

export function TaskDetailsPanel({
  task,
  projectKey,
  members,
  labels,
  onClose,
  onChanged,
  onArchived,
}: {
  task: Task;
  projectKey: string;
  members: AssignableProjectMember[];
  labels: Label[];
  onClose: () => void;
  onChanged: (task: Task) => void;
  onArchived: (taskId: string) => void;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function showError(caught: unknown, fallback: string) {
    setError(caught instanceof ApiError ? caught.message : fallback);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const description = String(form.get("description") ?? "").trim() || null;
    const priority = String(form.get("priority")) as TaskPriority;
    const status = String(form.get("status")) as TaskStatus;
    const dueDateInput = String(form.get("dueDate") ?? "");
    const assigneeIds = form.getAll("assigneeIds").map(String);
    const labelIds = form.getAll("labelIds").map(String);
    const changes: Parameters<typeof updateTask>[3] = { version: task.version };

    if (title !== task.title) changes.title = title;
    if (description !== task.description) changes.description = description;
    if (priority !== task.priority) changes.priority = priority;
    if (status !== task.status) changes.status = status;
    if (dueDateInput !== toLocalDateTime(task.dueDate)) {
      changes.dueDate = dueDateInput
        ? new Date(dueDateInput).toISOString()
        : null;
    }
    if (!haveSameIds(assigneeIds, task.assignees.map(({ id }) => id))) {
      changes.assigneeIds = assigneeIds;
    }
    if (!haveSameIds(labelIds, task.labels.map(({ id }) => id))) {
      changes.labelIds = labelIds;
    }

    if (Object.keys(changes).length === 1) return;

    setWorking(true);
    try {
      const response = await updateTask(
        task.organizationId,
        task.projectId,
        task.id,
        changes,
      );
      onChanged(response.task);
    } catch (caught) {
      showError(caught, "Unable to update this task.");
    } finally {
      setWorking(false);
    }
  }

  async function handleArchive() {
    if (!window.confirm(`Archive ${projectKey}-${task.number}?`)) return;
    setWorking(true);
    setError("");
    try {
      await archiveTask(
        task.organizationId,
        task.projectId,
        task.id,
        task.version,
      );
      onArchived(task.id);
    } catch (caught) {
      showError(caught, "Unable to archive this task.");
    } finally {
      setWorking(false);
    }
  }

  async function handleAddSubtask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setWorking(true);
    setError("");
    try {
      const response = await createSubtask(
        task.organizationId,
        task.projectId,
        task.id,
        {
          title: String(form.get("title") ?? "").trim(),
          taskVersion: task.version,
        },
      );
      formElement.reset();
      onChanged(response.task);
    } catch (caught) {
      showError(caught, "Unable to add this subtask.");
    } finally {
      setWorking(false);
    }
  }

  async function handleToggle(subtask: Subtask, isCompleted: boolean) {
    setWorking(true);
    setError("");
    try {
      const response = await updateSubtask(
        task.organizationId,
        task.projectId,
        task.id,
        subtask.id,
        { taskVersion: task.version, isCompleted },
      );
      onChanged(response.task);
    } catch (caught) {
      showError(caught, "Unable to update this subtask.");
    } finally {
      setWorking(false);
    }
  }

  async function handleRename(subtask: Subtask) {
    const title = window.prompt("Edit subtask title", subtask.title)?.trim();
    if (!title || title === subtask.title) return;
    setWorking(true);
    setError("");
    try {
      const response = await updateSubtask(
        task.organizationId,
        task.projectId,
        task.id,
        subtask.id,
        { taskVersion: task.version, title },
      );
      onChanged(response.task);
    } catch (caught) {
      showError(caught, "Unable to edit this subtask.");
    } finally {
      setWorking(false);
    }
  }

  async function handleDelete(subtask: Subtask) {
    if (!window.confirm(`Delete "${subtask.title}"?`)) return;
    setWorking(true);
    setError("");
    try {
      const response = await deleteSubtask(
        task.organizationId,
        task.projectId,
        task.id,
        subtask.id,
        task.version,
      );
      onChanged(response.task);
    } catch (caught) {
      showError(caught, "Unable to delete this subtask.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      role="presentation"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-panel-title"
        className="h-full w-full max-w-2xl overflow-y-auto border-l border-line bg-surface p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-accent">
              {projectKey}-{task.number}
            </p>
            <h2 id="task-panel-title" className="mt-1 text-xl font-medium tracking-tight">
              Task details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-md p-2 text-muted hover:bg-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300"
          >
            {error}
          </div>
        ) : null}

        <form
          key={task.version}
          className="mt-6 space-y-4"
          onSubmit={handleSave}
        >
          <label className="block text-sm font-medium">
            Title
            <input
              name="title"
              defaultValue={task.title}
              required
              maxLength={200}
              disabled={working}
              className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
            />
          </label>
          <label className="block text-sm font-medium">
            Description
            <textarea
              name="description"
              defaultValue={task.description ?? ""}
              rows={5}
              maxLength={20000}
              disabled={working}
              className="mt-1.5 w-full resize-y rounded-md border border-line-strong bg-app px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-medium">
              Priority
              <select
                name="priority"
                defaultValue={task.priority}
                disabled={working}
                className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Status
              <select
                name="status"
                defaultValue={task.status}
                disabled={working}
                className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
              >
                <option value="TODO">To do</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="DONE">Done</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Due date
              <input
                name="dueDate"
                type="datetime-local"
                defaultValue={toLocalDateTime(task.dueDate)}
                disabled={working}
                className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
              />
            </label>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Assignees</legend>
            <div className="mt-1.5 grid gap-2 rounded-md border border-line bg-app p-3 sm:grid-cols-2">
              {members.map((member) => (
                <label
                  key={member.user.id}
                  className="flex items-center gap-3 text-sm"
                >
                  <input
                    type="checkbox"
                    name="assigneeIds"
                    value={member.user.id}
                    defaultChecked={task.assignees.some(
                      (assignee) => assignee.id === member.user.id,
                    )}
                    disabled={working}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                  />
                  {member.user.name}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-medium">Labels</legend>
            <div className="mt-1.5 grid gap-2 rounded-md border border-line bg-app p-3 sm:grid-cols-2">
              {labels.length === 0 ? (
                <p className="text-sm text-muted">No project labels yet.</p>
              ) : (
                labels.map((label) => (
                  <label
                    key={label.id}
                    className="flex items-center gap-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      name="labelIds"
                      value={label.id}
                      defaultChecked={task.labels.some(
                        (taskLabel) => taskLabel.id === label.id,
                      )}
                      disabled={working}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                    />
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </label>
                ))
              )}
            </div>
          </fieldset>
          <div className="flex flex-wrap justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleArchive()}
              disabled={working}
              className="h-9 rounded-md border border-red-900 px-3.5 text-sm font-medium text-red-300 hover:bg-red-950/40 disabled:opacity-60"
            >
              Archive task
            </button>
            <button
              type="submit"
              disabled={working}
              className="h-9 rounded-md border border-accent bg-accent px-3.5 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60"
            >
              {working ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>

        <section className="mt-8 border-t border-line pt-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold">Subtasks</h3>
              <p className="mt-1 text-sm text-secondary">
                {task.subtasks.filter((item) => item.isCompleted).length} of{" "}
                {task.subtasks.length} completed
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {task.subtasks.length === 0 ? (
              <p className="rounded-md border border-dashed border-line-strong p-4 text-sm text-muted">
                No subtasks yet.
              </p>
            ) : (
              task.subtasks.map((subtask) => (
                <div
                  key={subtask.id}
                  className="flex items-center gap-3 border-b border-line px-1 py-3 last:border-b-0"
                >
                  <input
                    type="checkbox"
                    checked={subtask.isCompleted}
                    disabled={working}
                    onChange={(event) =>
                      void handleToggle(subtask, event.target.checked)
                    }
                    aria-label={`Complete ${subtask.title}`}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                  />
                  <span
                    className={`min-w-0 flex-1 text-sm ${subtask.isCompleted ? "text-muted line-through" : "text-foreground"}`}
                  >
                    {subtask.title}
                  </span>
                  <button
                    type="button"
                    disabled={working}
                    onClick={() => void handleRename(subtask)}
                    className="text-xs font-medium text-accent hover:text-[#8b93ea]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={working}
                    onClick={() => void handleDelete(subtask)}
                    className="text-xs font-semibold text-red-400 hover:text-red-300"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
          <form className="mt-4 flex gap-3" onSubmit={handleAddSubtask}>
            <input
              name="title"
              required
              maxLength={200}
              disabled={working}
              placeholder="Add a subtask"
              className="h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-app px-3 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={working}
              className="h-9 rounded-md border border-line-strong px-3.5 text-sm font-medium hover:bg-elevated disabled:opacity-60"
            >
              Add
            </button>
          </form>
        </section>
        <TaskCollaboration
          organizationId={task.organizationId}
          projectId={task.projectId}
          taskId={task.id}
        />
      </aside>
    </div>
  );
}
