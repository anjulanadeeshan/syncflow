import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../tasks/task.types.js';
import type {
  TaskPriorityValue,
  TaskStatusValue,
} from '../../tasks/task.types.js';

export const MY_TASK_DUE_FILTERS = [
  'overdue',
  'today',
  'week',
  'none',
] as const;
export type MyTaskDueFilter = (typeof MY_TASK_DUE_FILTERS)[number];

export class MyTasksQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;

  @IsOptional()
  @IsUUID('4')
  projectId?: string;

  @IsOptional()
  @IsIn(TASK_PRIORITIES)
  priority?: TaskPriorityValue;

  @IsOptional()
  @IsIn(TASK_STATUSES)
  status?: TaskStatusValue;

  @IsOptional()
  @IsIn(MY_TASK_DUE_FILTERS)
  due?: MyTaskDueFilter;

  /** Completed tasks are hidden unless requested (or filtered by status DONE). */
  @IsOptional()
  @IsIn(['true', 'false'])
  includeDone: 'true' | 'false' = 'false';

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @Length(1, 200)
  search?: string;
}
