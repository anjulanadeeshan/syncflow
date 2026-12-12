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
import { MAX_SKILL_LEVEL, SKILL_CATEGORIES, type SkillCategoryValue } from '../learning.types.js';
import { Trim } from './validators.js';

export class CreateSkillDto {
  @Trim()
  @IsString()
  @Length(1, 80)
  name!: string;

  @IsIn(SKILL_CATEGORIES)
  category!: SkillCategoryValue;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SKILL_LEVEL)
  level!: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_SKILL_LEVEL)
  targetLevel?: number;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  notes?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  courseIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  certificateIds?: string[];
}

export class UpdateSkillDto {
  @Trim()
  @IsOptional()
  @IsString()
  @Length(1, 80)
  name?: string;

  @IsOptional()
  @IsIn(SKILL_CATEGORIES)
  category?: SkillCategoryValue;

  @Type(() => Number)
  @IsOptional()
  @ValidateIf((_o, value: unknown) => value !== null)
  @IsInt()
  @Min(1)
  @Max(MAX_SKILL_LEVEL)
  targetLevel?: number | null;

  @Trim()
  @IsOptional()
  @ValidateIf((_o, value: unknown) => value !== null)
  @IsString()
  @MaxLength(5_000)
  notes?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  courseIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  certificateIds?: string[];
}

export class SetSkillLevelDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SKILL_LEVEL)
  level!: number;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class GapAnalysisQueryDto {
  @Trim()
  @IsString()
  @Length(1, 80)
  role!: string;
}
