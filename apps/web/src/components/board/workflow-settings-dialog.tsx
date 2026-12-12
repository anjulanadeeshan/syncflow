"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/auth/api";
import {
  archiveWorkflowColumn,
  createWorkflowColumn,
  reorderWorkflowColumns,
  updateWorkflowColumn,
} from "@/lib/board/api";
import type { BoardResponse } from "@/lib/board/types";
import type { TaskStatus } from "@/lib/tasks/types";

export function WorkflowSettingsDialog({
  organizationId,
  projectId,
  board,
  onClose,
  onReload,
}: {
  organizationId: string;
  projectId: string;
  board: BoardResponse;
  onClose: () => void;
  onReload: () => Promise<void>;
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

  async function run(action: () => Promise<unknown>, fallback: string) {
    setWorking(true);
    setError("");
    try {
      await action();
      await onReload();
    } catch (caught) {
      showError(caught, fallback);
    } finally {
      setWorking(false);
    }
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const data = new FormData(formElement);
    void run(async () => {
      await createWorkflowColumn(organizationId, projectId, {
        name: String(data.get("name") ?? "").trim(),
        color: String(data.get("color") ?? "#64748b"),
        status: String(data.get("status") ?? "TODO") as TaskStatus,
      });
      formElement.reset();
    }, "Unable to create this workflow column.");
  }

  function handleUpdate(
    event: FormEvent<HTMLFormElement>,
    columnId: string,
    version: number,
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(
      () =>
        updateWorkflowColumn(organizationId, projectId, columnId, {
          version,
          name: String(data.get("name") ?? "").trim(),
          color: String(data.get("color") ?? "#64748b"),
          status: String(data.get("status") ?? "TODO") as TaskStatus,
        }),
      "Unable to update this workflow column.",
    );
  }

  function moveColumn(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= board.columns.length) return;
    const columnIds = board.columns.map((column) => column.id);
    [columnIds[index], columnIds[nextIndex]] = [
      columnIds[nextIndex],
      columnIds[index],
    ];
    void run(
      () =>
        reorderWorkflowColumns(organizationId, projectId, {
          boardVersion: board.project.boardVersion,
          columnIds,
        }),
      "Unable to reorder the workflow columns.",
    );
  }

  function archiveColumn(columnId: string, version: number, name: string) {
    if (!window.confirm(`Archive the empty "${name}" column?`)) return;
    void run(
      () => archiveWorkflowColumn(organizationId, projectId, columnId, version),
      "Unable to archive this workflow column.",
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="workflow-title"
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-line bg-surface p-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="workflow-title" className="text-xl font-semibold">
              Manage workflow
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Configure column names, colors, status mapping, and order.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workflow settings"
            className="rounded-md p-2 text-muted hover:bg-elevated hover:text-foreground"
          >
            ×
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
          onSubmit={handleCreate}
          className="mt-6 grid gap-3 border-b border-line pb-5 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end"
        >
          <label className="text-sm font-medium">
            New column
            <input
              name="name"
              required
              maxLength={80}
              disabled={working}
              className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Color
            <input
              name="color"
              type="color"
              defaultValue="#64748b"
              disabled={working}
              className="mt-2 block h-11 w-16 rounded-lg border border-slate-700 bg-slate-950 p-1"
            />
          </label>
          <label className="text-sm font-medium">
            Status
            <select
              name="status"
              defaultValue="TODO"
              disabled={working}
              className="mt-1.5 block h-9 rounded-md border border-line-strong bg-app px-3 text-sm"
            >
              <option value="TODO">To do</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="DONE">Done</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={working}
            className="h-9 rounded-md border border-accent bg-accent px-3.5 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60"
          >
            Add
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {board.columns.map((column, index) => (
            <form
              key={`${column.id}-${column.version}`}
              onSubmit={(event) =>
                handleUpdate(event, column.id, column.version)
              }
              className="grid gap-3 border-b border-line py-3 last:border-b-0 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end"
            >
              <label className="text-xs font-medium text-slate-400">
                Name
                <input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={column.name}
                  disabled={working}
                  className="mt-1 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm text-foreground"
                />
              </label>
              <label className="text-xs font-medium text-slate-400">
                Color
                <input
                  name="color"
                  type="color"
                  defaultValue={column.color ?? "#64748b"}
                  disabled={working}
                  className="mt-1 block h-9 w-14 rounded-lg border border-slate-700 bg-slate-950 p-1"
                />
              </label>
              <label className="text-xs font-medium text-slate-400">
                Status
                <select
                  name="status"
                  defaultValue={column.status}
                  disabled={working}
                  className="mt-1 block h-9 rounded-md border border-line-strong bg-app px-3 text-sm text-foreground"
                >
                  <option value="TODO">To do</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="DONE">Done</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={working}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold hover:bg-slate-800 disabled:opacity-60"
              >
                Save
              </button>
              <div className="flex gap-2 sm:col-span-4">
                <button
                  type="button"
                  onClick={() => moveColumn(index, -1)}
                  disabled={working || index === 0}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  Move left
                </button>
                <button
                  type="button"
                  onClick={() => moveColumn(index, 1)}
                  disabled={working || index === board.columns.length - 1}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  Move right
                </button>
                <button
                  type="button"
                  onClick={() =>
                    archiveColumn(column.id, column.version, column.name)
                  }
                  disabled={
                    working ||
                    column.tasks.length > 0 ||
                    board.columns.length <= 1
                  }
                  className="ml-auto rounded-lg border border-red-900 px-3 py-1.5 text-xs text-red-300 disabled:opacity-40"
                >
                  Archive empty column
                </button>
              </div>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
