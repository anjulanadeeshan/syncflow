import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

export class CreateLabelDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 50)
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @Matches(/^#[0-9a-fA-F]{6}$/)
  color!: string;
}
