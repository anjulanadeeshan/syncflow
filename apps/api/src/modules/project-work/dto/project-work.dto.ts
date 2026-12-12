import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { IsDateOnly, Trim } from '../../learning/dto/validators.js';

export class CreateMilestoneDto {
  @Trim() @IsString() @Length(2, 160) title!: string;
  @Trim() @IsOptional() @IsString() @MaxLength(5_000) description?: string;
  @IsDateOnly({ required: true }) dueDate!: string;
}

export class UpdateMilestoneDto {
  @Trim() @IsOptional() @IsString() @Length(2, 160) title?: string;
  @Trim() @IsOptional() @ValidateIf((_o, value: unknown) => value !== null) @IsString() @MaxLength(5_000) description?: string | null;
  @IsDateOnly() dueDate?: string;
  @IsOptional() @IsBoolean() completed?: boolean;
}

export class StartTimerDto {
  @IsOptional() @IsUUID() taskId?: string;
  @Trim() @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class CreateTimeEntryDto {
  @IsOptional() @IsUUID() taskId?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(1_440) minutes!: number;
  @IsDateOnly() workedOn?: string;
  @Trim() @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class UpdateTimeEntryDto {
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(1_440) minutes?: number;
  @IsDateOnly() workedOn?: string;
  @Trim() @IsOptional() @ValidateIf((_o, value: unknown) => value !== null) @IsString() @MaxLength(500) note?: string | null;
}

export class WeekQueryDto {
  /** Any date inside the week; it is moved back to that week's Monday. */
  @IsDateOnly() week?: string;
}

export class ListWeeksQueryDto {
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(52) weeks?: number;
}

export class SaveReflectionDto {
  @Trim() @IsString() @MaxLength(10_000) reflection!: string;
}
