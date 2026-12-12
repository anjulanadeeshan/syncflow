"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MessageSquare, History } from "lucide-react";
import { ApiError } from "@/lib/auth/api";
import { useAuth } from "@/lib/auth/auth-context";
import {
  createComment,
  deleteComment,
  listActivity,
  listComments,
  updateComment,
} from "@/lib/collaboration/api";
import type {
  TaskActivity,
  TaskComment,
} from "@/lib/collaboration/types";

const activityLabels: Record<string, string> = {
  TASK_CREATED: "created the task",
  TASK_UPDATED: "updated the task",
  TASK_ASSIGNEES_CHANGED: "changed the assignees",
  TASK_PRIORITY_CHANGED: "changed the priority",
  TASK_MOVED: "moved the task",
  TASK_COMPLETED: "completed the task",
  TASK_ARCHIVED: "archived the task",
  COMMENT_CREATED: "added a comment",
  COMMENT_EDITED: "edited a comment",
  COMMENT_DELETED: "deleted a comment",
};

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "The collaboration data could not be updated.";
}

export function TaskCollaboration({
  organizationId,
  projectId,
  taskId,
}: {
  organizationId: string;
  projectId: string;
  taskId: string;
}) {
  const { user } = useAuth();
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [commentTotal, setCommentTotal] = useState(0);
  const [commentPage, setCommentPage] = useState(1);
  const [activity, setActivity] = useState<TaskActivity[]>([]);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityPage, setActivityPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function refreshActivity() {
    const response = await listActivity(organizationId, projectId, taskId);
    setActivity(response.activity);
    setActivityTotal(response.total);
    setActivityPage(1);
  }

  useEffect(() => {
    let active = true;
    void Promise.all([
      listComments(organizationId, projectId, taskId),
      listActivity(organizationId, projectId, taskId),
    ])
      .then(([commentResponse, activityResponse]) => {
        if (!active) return;
        setComments(commentResponse.comments);
        setCommentTotal(commentResponse.total);
        setCommentPage(1);
        setActivity(activityResponse.activity);
        setActivityTotal(activityResponse.total);
        setActivityPage(1);
      })
      .catch((caught) => active && setError(errorMessage(caught)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [organizationId, projectId, taskId]);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = String(data.get("comment") ?? "").trim();
    if (!body) return;
    setWorking(true);
    setError("");
    try {
      const response = await createComment(organizationId, projectId, taskId, body);
      setComments((current) => [response.comment, ...current]);
      setCommentTotal((total) => total + 1);
      form.reset();
      await refreshActivity();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setWorking(false);
    }
  }

  async function handleEdit(comment: TaskComment) {
    const body = window.prompt("Edit comment", comment.body ?? "")?.trim();
    if (!body || body === comment.body) return;
    setWorking(true);
    setError("");
    try {
      const response = await updateComment(
        organizationId,
        projectId,
        taskId,
        comment.id,
        body,
      );
      setComments((current) =>
        current.map((item) => (item.id === comment.id ? response.comment : item)),
      );
      await refreshActivity();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setWorking(false);
    }
  }

  async function handleDelete(comment: TaskComment) {
    if (!window.confirm("Delete this comment? Its deleted state remains in the audit history.")) return;
    setWorking(true);
    setError("");
    try {
      await deleteComment(organizationId, projectId, taskId, comment.id);
      setComments((current) =>
        current.map((item) =>
          item.id === comment.id
            ? { ...item, body: null, deletedAt: new Date().toISOString() }
            : item,
        ),
      );
      await refreshActivity();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setWorking(false);
    }
  }

  async function loadMoreComments() {
    setWorking(true);
    try {
      const next = commentPage + 1;
      const response = await listComments(organizationId, projectId, taskId, next);
      setComments((current) => [...current, ...response.comments]);
      setCommentPage(next);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setWorking(false);
    }
  }

  async function loadMoreActivity() {
    setWorking(true);
    try {
      const next = activityPage + 1;
      const response = await listActivity(organizationId, projectId, taskId, next);
      setActivity((current) => [...current, ...response.activity]);
      setActivityPage(next);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setWorking(false);
    }
  }

  if (loading) {
    return <p className="mt-8 border-t border-line pt-6 text-sm text-muted">Loading comments and activity…</p>;
  }

  return (
    <div className="mt-8 space-y-8 border-t border-line pt-6">
      {error ? (
        <p role="alert" className="rounded-md border border-red-900 bg-red-950/30 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      ) : null}

      <section aria-labelledby="task-comments-heading">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-muted" aria-hidden="true" />
          <h3 id="task-comments-heading" className="text-base font-medium">Comments</h3>
          <span className="text-xs text-muted">{commentTotal}</span>
        </div>
        <form className="mt-4" onSubmit={handleAdd}>
          <textarea
            name="comment"
            required
            maxLength={5000}
            disabled={working}
            rows={3}
            placeholder="Add a comment"
            className="w-full resize-y rounded-md border border-line-strong bg-app px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <div className="mt-2 flex justify-end">
            <button disabled={working} className="h-9 rounded-md bg-accent px-3.5 text-sm font-medium disabled:opacity-60">
              Comment
            </button>
          </div>
        </form>
        <div className="mt-4 divide-y divide-line">
          {comments.length === 0 ? <p className="py-4 text-sm text-muted">No comments yet.</p> : null}
          {comments.map((comment) => (
            <article key={comment.id} className="py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{comment.author.name}</p>
                  <p className="text-xs text-muted">
                    {new Date(comment.createdAt).toLocaleString()}
                    {comment.editedAt ? " · edited" : ""}
                  </p>
                </div>
                {!comment.deletedAt && user?.id === comment.author.id ? (
                  <div className="flex gap-3 text-xs">
                    <button type="button" disabled={working} onClick={() => void handleEdit(comment)} className="text-secondary hover:text-foreground">Edit</button>
                    <button type="button" disabled={working} onClick={() => void handleDelete(comment)} className="text-red-400 hover:text-red-300">Delete</button>
                  </div>
                ) : null}
              </div>
              <p className={`mt-2 whitespace-pre-wrap text-sm ${comment.deletedAt ? "italic text-muted" : "text-secondary"}`}>
                {comment.deletedAt ? "Comment deleted" : comment.body}
              </p>
            </article>
          ))}
        </div>
        {comments.length < commentTotal ? (
          <button type="button" disabled={working} onClick={() => void loadMoreComments()} className="mt-2 text-sm text-accent hover:text-foreground">Load older comments</button>
        ) : null}
      </section>

      <section aria-labelledby="task-activity-heading">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-muted" aria-hidden="true" />
          <h3 id="task-activity-heading" className="text-base font-medium">Activity</h3>
        </div>
        <ol className="mt-4 border-l border-line pl-4">
          {activity.length === 0 ? <li className="py-2 text-sm text-muted">No activity recorded yet.</li> : null}
          {activity.map((entry) => (
            <li key={entry.id} className="relative pb-4 text-sm before:absolute before:-left-[19px] before:top-1.5 before:h-2 before:w-2 before:rounded-full before:bg-line-strong">
              <span className="font-medium">{entry.actor.name}</span>{" "}
              <span className="text-secondary">{activityLabels[entry.action] ?? "updated the task"}</span>
              <time className="mt-0.5 block text-xs text-muted" dateTime={entry.createdAt}>
                {new Date(entry.createdAt).toLocaleString()}
              </time>
            </li>
          ))}
        </ol>
        {activity.length < activityTotal ? (
          <button type="button" disabled={working} onClick={() => void loadMoreActivity()} className="text-sm text-accent hover:text-foreground">Load older activity</button>
        ) : null}
      </section>
    </div>
  );
}
