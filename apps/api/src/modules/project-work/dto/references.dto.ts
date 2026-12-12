import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { IsWebUrl, Trim } from '../../learning/dto/validators.js';

export const LINK_KINDS = ['PAPER', 'REPOSITORY', 'DOCS', 'OTHER'] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export class CreateNoteDto {
  @Trim() @IsString() @Length(1, 160) title!: string;
  @IsString() @MaxLength(50_000) body!: string;
  @IsOptional() @IsUUID() taskId?: string;
}

export class UpdateNoteDto {
  @Trim() @IsOptional() @IsString() @Length(1, 160) title?: string;
  @IsOptional() @IsString() @MaxLength(50_000) body?: string;
  @IsOptional() @ValidateIf((_o, value: unknown) => value !== null) @IsUUID() taskId?: string | null;
}

export class ListNotesQueryDto {
  @IsOptional() @IsUUID() taskId?: string;
}

export class CreateLinkDto {
  @Trim() @IsString() @Length(1, 160) title!: string;
  @Trim() @IsString() @MaxLength(2_000) @IsWebUrl() url!: string;
  @IsIn(LINK_KINDS) kind!: LinkKind;
  @Trim() @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class UpdateLinkDto {
  @Trim() @IsOptional() @IsString() @Length(1, 160) title?: string;
  @Trim() @IsOptional() @IsString() @MaxLength(2_000) @IsWebUrl() url?: string;
  @IsOptional() @IsIn(LINK_KINDS) kind?: LinkKind;
  @Trim() @IsOptional() @ValidateIf((_o, value: unknown) => value !== null) @IsString() @MaxLength(500) note?: string | null;
}

export class CreateShareLinkDto {
  @Trim() @IsString() @Length(1, 100) label!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(90) expiresInDays!: number;
  @IsOptional() @IsBoolean() includeLogbook?: boolean;
}
