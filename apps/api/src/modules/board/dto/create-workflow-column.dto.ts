import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { TASK_STATUSES, type TaskStatusValue } from '../../tasks/task.types.js';

export class CreateWorkflowColumnDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 80)
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  color = '#64748b';

  @IsOptional()
  @IsIn(TASK_STATUSES)
  status: TaskStatusValue = 'TODO';
}
