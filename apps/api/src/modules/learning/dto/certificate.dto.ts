import { IsIn, IsOptional, IsString, IsUUID, Length, MaxLength, ValidateIf, IsArray, ArrayMaxSize } from 'class-validator';
import { CERTIFICATE_KINDS, type CertificateKindValue } from '../learning.types.js';
import { IsDateOnly, IsWebUrl, Trim } from './validators.js';

export class CreateCertificateDto {
  @Trim()
  @IsString()
  @Length(2, 200)
  title!: string;

  @Trim()
  @IsString()
  @Length(2, 120)
  issuer!: string;

  @IsOptional()
  @IsIn(CERTIFICATE_KINDS)
  kind: CertificateKindValue = 'CERTIFICATE';

  @IsDateOnly({ required: true })
  issueDate!: string;

  @IsDateOnly()
  expiryDate?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  credentialId?: string;

  @IsWebUrl()
  verifyUrl?: string;

  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  notes?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  skillIds?: string[];
}

export class UpdateCertificateDto {
  @Trim()
  @IsOptional()
  @IsString()
  @Length(2, 200)
  title?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @Length(2, 120)
  issuer?: string;

  @IsOptional()
  @IsIn(CERTIFICATE_KINDS)
  kind?: CertificateKindValue;

  @IsDateOnly()
  issueDate?: string;

  @IsDateOnly({ nullable: true })
  expiryDate?: string | null;

  @Trim()
  @IsOptional()
  @ValidateIf((_o, value: unknown) => value !== null)
  @IsString()
  @MaxLength(200)
  credentialId?: string | null;

  @IsWebUrl({ nullable: true })
  verifyUrl?: string | null;

  @IsOptional()
  @ValidateIf((_o, value: unknown) => value !== null)
  @IsUUID('4')
  courseId?: string | null;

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
