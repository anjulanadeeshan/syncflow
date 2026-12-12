import { IsString, MaxLength } from 'class-validator';
import { StrongPassword } from './strong-password.decorator.js';

export class ChangePasswordDto {
  @IsString()
  @MaxLength(128)
  currentPassword!: string;

  @StrongPassword()
  newPassword!: string;
}
