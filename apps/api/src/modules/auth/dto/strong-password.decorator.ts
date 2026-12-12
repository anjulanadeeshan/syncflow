import { applyDecorators } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';

/** Same password policy as registration. */
export function StrongPassword() {
  return applyDecorators(
    IsString(),
    Length(12, 128),
    Matches(/[a-z]/, { message: 'password must contain a lowercase letter' }),
    Matches(/[A-Z]/, { message: 'password must contain an uppercase letter' }),
    Matches(/\d/, { message: 'password must contain a number' }),
  );
}
