import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { GOAL_TYPES, type GoalTypeValue } from '../learning.types.js';
import { IsDateOnly, Trim } from './validators.js';

export class CreateStudySessionDto {
  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_440)
  minutes!: number;

  /** Defaults to today in the user's time zone. Future dates are rejected. */
  @IsDateOnly()
  studiedOn?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class StudyListQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 30;
}

export class CreateGoalDto {
  @IsIn(GOAL_TYPES)
  type!: GoalTypeValue;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(168)
  target!: number;

  @IsDateOnly()
  dueDate?: string;
}
