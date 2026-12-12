import { Type } from 'class-transformer';
import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class MoveTaskDto {
  @IsUUID('4')
  targetColumnId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000)
  targetIndex!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  taskVersion!: number;
}
