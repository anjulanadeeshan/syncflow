import { IsString, Length } from 'class-validator';
import { StrongPassword } from './strong-password.decorator.js';

export class ResetPasswordDto {
  @IsString()
  @Length(10, 200)
  token!: string;

  @StrongPassword()
  password!: string;
}
