import { registerDecorator, type ValidationOptions } from 'class-validator';

function isValidTimeZone(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function IsTimeZone(options?: ValidationOptions) {
  return (target: object, propertyName: string) => {
    registerDecorator({
      name: 'isTimeZone',
      target: target.constructor,
      propertyName,
      options: {
        message: 'timezone must be a valid IANA time zone, such as Asia/Colombo',
        ...options,
      },
      validator: { validate: isValidTimeZone },
    });
  };
}
