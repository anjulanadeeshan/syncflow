import { MoreHorizontal } from "lucide-react";
import type { Task } from "@/lib/tasks/types";
import { DueDate, PriorityIndicator, StatusIndicator, SubtaskProgress, TaskAssignees, TaskLabels } from "./task-metadata";

export function TaskListRow({ task, projectKey, onOpen }: { task: Task; projectKey: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group grid w-full grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-elevated/55 sm:grid-cols-[20px_86px_minmax(180px,1fr)_150px_90px_88px_28px]"
    >
      <StatusIndicator status={task.status} compact />
      <span className="hidden font-mono text-[11px] text-muted sm:block">{projectKey}-{task.number}</span>
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">{task.title}</span>
          <span className="shrink-0 sm:hidden"><PriorityIndicator priority={task.priority} compact /></span>
        </span>
        <span className="mt-1 flex items-center gap-2 sm:hidden"><TaskLabels labels={task.labels} limit={2} /><DueDate value={task.dueDate} completed={task.status === "DONE"} /></span>
      </span>
      <span className="hidden min-w-0 sm:block"><TaskLabels labels={task.labels} limit={2} /></span>
      <span className="hidden sm:block"><TaskAssignees task={task} /></span>
      <span className="hidden sm:block"><DueDate value={task.dueDate} completed={task.status === "DONE"} /></span>
      <span className="hidden sm:block"><SubtaskProgress task={task} /></span>
      <MoreHorizontal className="h-4 w-4 text-muted opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
    </button>
  );
}
