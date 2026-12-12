import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsISO8601, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { PROJECT_TEMPLATES } from '../../project-work/project-templates.js';
import { PROJECT_STATUSES, type ProjectStatusValue } from '../project.types.js';

export class CreateProjectDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 120)
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Length(2, 10)
  @Matches(/^[A-Z][A-Z0-9]*$/, {
    message: 'key must start with a letter and contain only uppercase letters and numbers',
  })
  key!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @IsOptional()
  @IsIn(PROJECT_STATUSES)
  status?: ProjectStatusValue;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'color must be a hex value like #6366f1' })
  color?: string;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  /** Pre-creates labels, starter tasks and milestones. See project-work/project-templates.ts. */
  @IsOptional()
  @IsIn(PROJECT_TEMPLATES.map((template) => template.id))
  templateId?: string;

  @IsOptional()
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsISO8601({ strict: true })
  startDate?: string | null;

  @IsOptional()
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsISO8601({ strict: true })
  targetDate?: string | null;
}
