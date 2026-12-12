"use client";

import dynamic from "next/dynamic";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  Settings2,
} from "lucide-react";
import { AvatarGroup } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DueDate,
  PriorityIndicator,
  SubtaskProgress,
  TaskLabels,
} from "@/components/tasks/task-metadata";
import { ApiError } from "@/lib/auth/api";
import { getBoard, moveBoardTask } from "@/lib/board/api";
import type { BoardColumn, BoardResponse } from "@/lib/board/types";
import type { Task } from "@/lib/tasks/types";

const WorkflowSettingsDialog = dynamic(() =>
  import("./workflow-settings-dialog").then(
    (module) => module.WorkflowSettingsDialog,
  ),
);

function Column({
  column,
  allColumns,
  moving,
  onAddTask,
  onOpenTask,
  onMove,
  readOnly,
}: {
  column: BoardColumn;
  allColumns: BoardColumn[];
  moving: boolean;
  onAddTask: (columnId: string) => void;
  onOpenTask: (task: Task) => void;
  onMove: (taskId: string, targetColumnId: string, targetIndex: number) => void;
  readOnly: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.id}`,
    data: { columnId: column.id },
  });
  return (
    <section
      className={`w-[286px] shrink-0 rounded-md border bg-sidebar ${isOver ? "border-accent" : "border-line"}`}
      aria-labelledby={`column-${column.id}`}
    >
      <header className="flex h-10 items-center gap-2 border-b border-line px-3">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: column.color ?? "#64748b" }}
        />
        <h2
          id={`column-${column.id}`}
          className="min-w-0 flex-1 truncate text-xs font-medium text-secondary"
        >
          {column.name}
        </h2>
        <span
          className="font-mono text-[11px] text-muted"
          aria-label={`${column.tasks.length} tasks`}
        >
          {column.tasks.length}
        </span>
      </header>
      <div ref={setNodeRef} className="min-h-36 space-y-2 p-2">
        <SortableContext
          items={column.tasks.map((task) => task.id)}
          strategy={verticalListSortingStrategy}
        >
          {column.tasks.map((task, index) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              column={column}
              allColumns={allColumns}
              index={index}
              moving={moving}
              readOnly={readOnly}
              onOpen={() => onOpenTask(task)}
              onMove={onMove}
            />
          ))}
        </SortableContext>
        {column.tasks.length === 0 ? (
          <p className="rounded-md border border-dashed border-line-strong p-5 text-center text-xs text-muted">
            Drop a task here
          </p>
        ) : null}
      </div>
      <div className="border-t border-line p-2">
        <button
          type="button"
          onClick={() => onAddTask(column.id)}
          disabled={moving || readOnly}
          className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-xs font-medium text-muted hover:bg-elevated hover:text-foreground disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add task
        </button>
      </div>
    </section>
  );
}

function SortableTaskCard({
  task,
  column,
  allColumns,
  index,
  moving,
  readOnly,
  onOpen,
  onMove,
}: {
  task: Task;
  column: BoardColumn;
  allColumns: BoardColumn[];
  index: number;
  moving: boolean;
  readOnly: boolean;
  onOpen: () => void;
  onMove: (taskId: string, targetColumnId: string, targetIndex: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { columnId: column.id },
    disabled: moving || readOnly,
  });
  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-md border border-line bg-surface p-3 transition-colors hover:border-line-strong ${isDragging ? "z-20 opacity-50" : ""}`}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag ${task.title}`}
          className="cursor-grab rounded p-1 text-muted hover:bg-elevated hover:text-foreground"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 text-left"
        >
          <span className="font-mono text-[10px] text-muted">
            #{task.number}
          </span>
          <span className="mt-1 block text-sm font-medium leading-5 text-foreground">
            {task.title}
          </span>
        </button>
        <PriorityIndicator priority={task.priority} compact />
      </div>
      <div className="mt-2">
        <TaskLabels labels={task.labels} limit={2} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <AvatarGroup users={task.assignees} />
        <span className="flex items-center gap-2">
          <SubtaskProgress task={task} />
          <DueDate value={task.dueDate} completed={task.status === "DONE"} />
        </span>
      </div>
      <div className="mt-3 grid grid-cols-[auto_auto_1fr] gap-1.5 border-t border-line pt-2">
        <button
          type="button"
          aria-label={`Move ${task.title} up`}
          disabled={moving || readOnly || index === 0}
          onClick={() => onMove(task.id, column.id, index - 1)}
          className="rounded border border-line px-1.5 py-1 text-xs text-muted disabled:opacity-30"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Move ${task.title} down`}
          disabled={moving || readOnly || index === column.tasks.length - 1}
          onClick={() => onMove(task.id, column.id, index + 1)}
          className="rounded border border-line px-1.5 py-1 text-xs text-muted disabled:opacity-30"
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <select
          aria-label={`Move ${task.title} to another column`}
          disabled={moving || readOnly}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            const target = allColumns.find(
              (item) => item.id === event.target.value,
            );
            if (target) onMove(task.id, target.id, target.tasks.length);
          }}
          className="min-w-0 rounded border border-line bg-app px-2 py-1 text-[11px] text-secondary"
        >
          <option value="">Move to…</option>
          {allColumns
            .filter((item) => item.id !== column.id)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
        </select>
      </div>
    </article>
  );
}

export function KanbanBoard({
  organizationId,
  projectId,
  refreshKey,
  onAddTask,
  onOpenTask,
}: {
  organizationId: string;
  projectId: string;
  refreshKey: number;
  onAddTask: (columnId: string) => void;
  onOpenTask: (task: Task) => void;
}) {
  const [board, setBoard] = useState<BoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setBoard(await getBoard(organizationId, projectId));
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to load the Kanban board.",
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId, projectId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  async function performMove(
    taskId: string,
    targetColumnId: string,
    targetIndex: number,
  ) {
    if (!board || moving || board.project.archivedAt) return;
    const sourceColumn = board.columns.find((column) =>
      column.tasks.some((task) => task.id === taskId),
    );
    const targetColumn = board.columns.find(
      (column) => column.id === targetColumnId,
    );
    const task = sourceColumn?.tasks.find((item) => item.id === taskId);
    if (!sourceColumn || !targetColumn || !task) return;

    const previous = structuredClone(board);
    const next = structuredClone(board);
    const nextSource = next.columns.find(
      (column) => column.id === sourceColumn.id,
    )!;
    const nextTarget = next.columns.find(
      (column) => column.id === targetColumn.id,
    )!;
    nextSource.tasks = nextSource.tasks.filter((item) => item.id !== taskId);
    const optimisticTask = {
      ...task,
      workflowColumnId: targetColumn.id,
      status: targetColumn.status,
      version: task.version + 1,
    };
    nextTarget.tasks.splice(targetIndex, 0, optimisticTask);
    next.columns.forEach((column) => {
      column.tasks = column.tasks.map((item, index) => ({
        ...item,
        rank: (index + 1) * 1_000,
      }));
    });
    setBoard(next);
    setMoving(true);
    setError("");
    try {
      const response = await moveBoardTask(organizationId, projectId, taskId, {
        targetColumnId,
        targetIndex,
        taskVersion: task.version,
      });
      const placements = new Map(
        response.placements.map((placement) => [placement.id, placement]),
      );
      const normalizedTasks = next.columns
        .flatMap((column) => column.tasks)
        .map((item) => {
          const placement = placements.get(item.id);
          const serverTask =
            item.id === response.task.id ? response.task : item;
          return placement ? { ...serverTask, ...placement } : serverTask;
        });
      setBoard({
        ...next,
        columns: next.columns.map((column) => ({
          ...column,
          tasks: normalizedTasks
            .filter((item) => item.workflowColumnId === column.id)
            .sort((left, right) => left.rank - right.rank),
        })),
      });
      setAnnouncement(`Moved ${task.title} to ${targetColumn.name}.`);
    } catch (caught) {
      setBoard(previous);
      const message =
        caught instanceof ApiError
          ? caught.message
          : "Unable to move this task.";
      setError(`${message} The board was restored.`);
      setAnnouncement(`Move failed for ${task.title}.`);
    } finally {
      setMoving(false);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    if (!board || !event.over) return;
    const taskId = String(event.active.id);
    const overId = String(event.over.id);
    let targetColumn: BoardColumn | undefined;
    let targetIndex = 0;
    if (overId.startsWith("column:")) {
      targetColumn = board.columns.find(
        (column) => column.id === overId.slice(7),
      );
      targetIndex = targetColumn?.tasks.length ?? 0;
    } else {
      targetColumn = board.columns.find((column) =>
        column.tasks.some((task) => task.id === overId),
      );
      targetIndex =
        targetColumn?.tasks.findIndex((task) => task.id === overId) ?? 0;
    }
    if (targetColumn) void performMove(taskId, targetColumn.id, targetIndex);
  }

  if (loading && !board)
    return (
      <div
        role="status"
        className="rounded-md border border-line bg-surface p-5 text-secondary"
      >
        Loading Kanban board…
      </div>
    );
  if (!board)
    return (
      <div
        role="alert"
        className="rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
      >
        {error || "Kanban board unavailable."}
      </div>
    );

  return (
    <section aria-label="Kanban board" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">Kanban board</h2>
          <p className="mt-0.5 text-xs text-muted">
            Drag tasks or use each card’s accessible movement controls.
          </p>
        </div>
        {board.project.role === "PROJECT_MANAGER" &&
        !board.project.archivedAt ? (
          <Button
            type="button"
            onClick={() => setSettingsOpen(true)}
            variant="secondary"
            size="sm"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            Manage workflow
          </Button>
        ) : null}
      </div>
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300"
        >
          {error}
        </div>
      ) : null}
      {moving ? (
        <div
          role="status"
          className="rounded-md border border-indigo-900 bg-indigo-950/30 p-3 text-sm text-indigo-300"
        >
          Saving task position…
        </div>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-3 overflow-x-auto pb-3">
          {board.columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              allColumns={board.columns}
              moving={moving}
              readOnly={Boolean(board.project.archivedAt)}
              onAddTask={onAddTask}
              onOpenTask={onOpenTask}
              onMove={(taskId, columnId, index) =>
                void performMove(taskId, columnId, index)
              }
            />
          ))}
        </div>
      </DndContext>
      {settingsOpen ? (
        <WorkflowSettingsDialog
          organizationId={organizationId}
          projectId={projectId}
          board={board}
          onClose={() => setSettingsOpen(false)}
          onReload={load}
        />
      ) : null}
    </section>
  );
}
