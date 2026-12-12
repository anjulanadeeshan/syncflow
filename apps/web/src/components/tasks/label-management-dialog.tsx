"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/auth/api";
import { createLabel, deleteLabel, updateLabel } from "@/lib/tasks/api";
import type { Label } from "@/lib/tasks/types";

export function LabelManagementDialog({
  organizationId,
  projectId,
  labels,
  onClose,
  onChanged,
}: {
  organizationId: string;
  projectId: string;
  labels: Label[];
  onClose: () => void;
  onChanged: (labels: Label[]) => void;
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

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const data = new FormData(formElement);
    setWorking(true);
    setError("");
    try {
      const response = await createLabel(organizationId, projectId, {
        name: String(data.get("name") ?? "").trim(),
        color: String(data.get("color") ?? "#3b82f6"),
      });
      onChanged(
        [...labels, response.label].sort((left, right) =>
          left.name.localeCompare(right.name),
        ),
      );
      formElement.reset();
    } catch (caught) {
      showError(caught, "Unable to create this label.");
    } finally {
      setWorking(false);
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>, label: Label) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setWorking(true);
    setError("");
    try {
      const response = await updateLabel(organizationId, projectId, label.id, {
        name: String(data.get("name") ?? "").trim(),
        color: String(data.get("color") ?? label.color),
      });
      onChanged(
        labels
          .map((item) =>
            item.id === response.label.id ? response.label : item,
          )
          .sort((left, right) => left.name.localeCompare(right.name)),
      );
    } catch (caught) {
      showError(caught, "Unable to update this label.");
    } finally {
      setWorking(false);
    }
  }

  async function handleDelete(label: Label) {
    if (
      !window.confirm(`Delete the "${label.name}" label from this project?`)
    ) {
      return;
    }
    setWorking(true);
    setError("");
    try {
      await deleteLabel(organizationId, projectId, label.id);
      onChanged(labels.filter((item) => item.id !== label.id));
    } catch (caught) {
      showError(caught, "Unable to delete this label.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-labels-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-line bg-surface p-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="manage-labels-title" className="text-xl font-semibold">
              Project labels
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Labels are unique within this project and can be assigned to many
              tasks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close label management"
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
          className="mt-6 flex flex-wrap items-end gap-3 border-b border-line pb-5"
          onSubmit={handleCreate}
        >
          <label className="min-w-52 flex-1 text-sm font-medium">
            New label name
            <input
              name="name"
              required
              maxLength={50}
              disabled={working}
              className="mt-1.5 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Color
            <input
              name="color"
              type="color"
              defaultValue="#3b82f6"
              disabled={working}
              className="mt-2 block h-11 w-16 rounded-lg border border-slate-700 bg-slate-950 p-1"
            />
          </label>
          <button
            type="submit"
            disabled={working}
            className="h-9 rounded-md border border-accent bg-accent px-3.5 text-sm font-medium hover:bg-[#7680e3] disabled:opacity-60"
          >
            Add label
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {labels.length === 0 ? (
            <p className="rounded-md border border-dashed border-line-strong p-6 text-center text-sm text-muted">
              No labels have been created for this project.
            </p>
          ) : (
            labels.map((label) => (
              <form
                key={`${label.id}-${label.updatedAt}`}
                className="flex flex-wrap items-end gap-3 border-b border-line py-3 last:border-b-0"
                onSubmit={(event) => void handleUpdate(event, label)}
              >
                <label className="min-w-48 flex-1 text-xs font-medium text-slate-400">
                  Name
                  <input
                    name="name"
                    required
                    maxLength={50}
                    defaultValue={label.name}
                    disabled={working}
                    className="mt-1 h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm text-foreground"
                  />
                </label>
                <label className="text-xs font-medium text-slate-400">
                  Color
                  <input
                    name="color"
                    type="color"
                    defaultValue={label.color}
                    disabled={working}
                    className="mt-1 block h-9 w-14 rounded-lg border border-slate-700 bg-slate-950 p-1"
                  />
                </label>
                <button
                  type="submit"
                  disabled={working}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold hover:bg-slate-800 disabled:opacity-60"
                >
                  Save
                </button>
                <button
                  type="button"
                  disabled={working}
                  onClick={() => void handleDelete(label)}
                  className="rounded-lg border border-red-900 px-3 py-2 text-sm font-semibold text-red-300 hover:bg-red-950/50 disabled:opacity-60"
                >
                  Delete
                </button>
              </form>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
