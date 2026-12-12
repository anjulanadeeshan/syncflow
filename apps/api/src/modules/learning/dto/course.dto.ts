import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  COURSE_PROVIDERS,
  COURSE_STATUSES,
  MAX_MODULES_PER_COURSE,
  type CourseProviderValue,
  type CourseStatusValue,
} from '../learning.types.js';
import { IsDateOnly, IsWebUrl, Trim } from './validators.js';

export class CreateCourseDto {
  @Trim()
  @IsString()
  @Length(2, 200)
  title!: string;

  @IsOptional()
  @IsIn(COURSE_PROVIDERS)
  provider: CourseProviderValue = 'OTHER';

  @IsWebUrl()
  url?: string;

  @IsOptional()
  @IsIn(COURSE_STATUSES)
  status: CourseStatusValue = 'PLANNED';

  @IsDateOnly()
  startDate?: string;

  @IsDateOnly()
  targetDate?: string;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5_000)
  estimatedHours?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  progressPercent?: number;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  notes?: string;

  /** Module titles in order, e.g. "Week 1". */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MODULES_PER_COURSE)
  @Trim()
  @IsString({ each: true })
  @Length(1, 200, { each: true })
  modules?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  skillIds?: string[];
}

export class UpdateCourseDto {
  @Trim()
  @IsOptional()
  @IsString()
  @Length(2, 200)
  title?: string;

  @IsOptional()
  @IsIn(COURSE_PROVIDERS)
  provider?: CourseProviderValue;

  @IsWebUrl({ nullable: true })
  url?: string | null;

  @IsOptional()
  @IsIn(COURSE_STATUSES)
  status?: CourseStatusValue;

  @IsDateOnly({ nullable: true })
  startDate?: string | null;

  @IsDateOnly({ nullable: true })
  targetDate?: string | null;

  @Type(() => Number)
  @IsOptional()
  @ValidateIf((_o, value: unknown) => value !== null)
  @IsInt()
  @Min(1)
  @Max(5_000)
  estimatedHours?: number | null;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  progressPercent?: number;

  @Trim()
  @IsOptional()
  @ValidateIf((_o, value: unknown) => value !== null)
  @IsString()
  @MaxLength(10_000)
  notes?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  skillIds?: string[];
}

export class CourseListQueryDto {
  @IsOptional()
  @IsIn(COURSE_STATUSES)
  status?: CourseStatusValue;
}

export class CreateModuleDto {
  @Trim()
  @IsString()
  @Length(1, 200)
  title!: string;
}

export class UpdateModuleDto {
  @Trim()
  @IsOptional()
  @IsString()
  @Length(1, 200)
  title?: string;

  @IsOptional()
  completed?: boolean;
}
