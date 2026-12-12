import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  CircleDot,
  ListChecks,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from "lucide-react";
import { useState } from "react";
import { AvatarGroup } from "@/components/ui/avatar";
import type { Task, TaskPriority, TaskStatus } from "@/lib/tasks/types";
import { cn } from "@/lib/ui/cn";

const priorityConfig: Record<TaskPriority, { label: string; icon: typeof SignalLow; className: string }> = {
  LOW: { label: "Low", icon: SignalLow, className: "text-muted" },
  MEDIUM: { label: "Medium", icon: SignalMedium, className: "text-blue-400" },
  HIGH: { label: "High", icon: SignalHigh, className: "text-amber-400" },
  URGENT: { label: "Urgent", icon: AlertCircle, className: "text-red-400" },
};

const statusConfig: Record<TaskStatus, { label: string; icon: typeof Circle; className: string }> = {
  TODO: { label: "To do", icon: Circle, className: "text-muted" },
  IN_PROGRESS: { label: "In progress", icon: CircleDot, className: "text-blue-400" },
  DONE: { label: "Completed", icon: CheckCircle2, className: "text-emerald-400" },
};

export function PriorityIndicator({ priority, compact = false }: { priority: TaskPriority; compact?: boolean }) {
  const config = priorityConfig[priority];
  const Icon = config.icon;
  return (
    <span title={`Priority: ${config.label}`} className={cn("inline-flex items-center gap-1.5 text-xs", config.className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {!compact ? config.label : <span className="sr-only">{config.label}</span>}
    </span>
  );
}

export function StatusIndicator({ status, compact = false }: { status: TaskStatus; compact?: boolean }) {
  const config = statusConfig[status];
  const Icon = config.icon;
  return (
    <span title={config.label} className={cn("inline-flex items-center gap-1.5 text-xs", config.className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {!compact ? config.label : <span className="sr-only">{config.label}</span>}
    </span>
  );
}

export function TaskLabels({ labels, limit = 3 }: { labels: Task["labels"]; limit?: number }) {
  if (!labels.length) return null;
  return (
    <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
      {labels.slice(0, limit).map((label) => (
        <span key={label.id} className="inline-flex max-w-28 items-center gap-1 truncate rounded border border-line px-1.5 py-0.5 text-[11px] text-secondary">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: label.color }} aria-hidden="true" />
          <span className="truncate">{label.name}</span>
        </span>
      ))}
      {labels.length > limit ? <span className="text-[11px] text-muted">+{labels.length - limit}</span> : null}
    </span>
  );
}

export function formatTaskDate(value: string) {
  const due = new Date(value);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const days = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return due.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function DueDate({ value, completed }: { value: string | null; completed: boolean }) {
  const [now] = useState(Date.now);
  if (!value) return null;
  const overdue = !completed && new Date(value).getTime() < now;
  return (
    <span title={new Date(value).toLocaleString()} className={cn("inline-flex items-center gap-1 text-xs", overdue ? "text-red-400" : "text-muted")}>
      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
      {overdue ? "Overdue" : formatTaskDate(value)}
    </span>
  );
}

export function SubtaskProgress({ task }: { task: Task }) {
  if (!task.subtasks.length) return null;
  const completed = task.subtasks.filter((item) => item.isCompleted).length;
  return (
    <span title={`${completed} of ${task.subtasks.length} subtasks complete`} className="inline-flex items-center gap-1 text-xs text-muted">
      <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
      {completed}/{task.subtasks.length}
    </span>
  );
}

export function TaskAssignees({ task }: { task: Task }) {
  return <AvatarGroup users={task.assignees} />;
}
