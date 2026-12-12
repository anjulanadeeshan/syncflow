import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsISO8601, IsOptional, IsUrl, Matches, ValidateIf } from 'class-validator';

/** Trims strings and turns an empty string into undefined-like empty text. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** A real calendar date written as YYYY-MM-DD. */
export function IsDateOnly(options: { nullable?: boolean; required?: boolean } = {}) {
  return applyDecorators(
    ...(options.required ? [] : [IsOptional()]),
    ...(options.nullable ? [ValidateIf((_o, value: unknown) => value !== null)] : []),
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'must be a date written as YYYY-MM-DD' }),
    IsISO8601({ strict: true }),
  );
}

/**
 * Only http and https links. Anything else (notably `javascript:`) would be a
 * script-injection risk once the link is rendered as an anchor.
 */
export function IsWebUrl(options: { nullable?: boolean } = {}) {
  return applyDecorators(
    IsOptional(),
    ...(options.nullable ? [ValidateIf((_o, value: unknown) => value !== null)] : []),
    IsUrl(
      { protocols: ['http', 'https'], require_protocol: true, require_tld: false },
      { message: 'must be a valid http or https URL' },
    ),
  );
}
