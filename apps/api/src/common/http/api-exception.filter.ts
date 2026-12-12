import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import {
  describeDatabaseError,
  isDatabaseUnavailableError,
} from './database-error.js';

type ErrorPayload = {
  code?: string;
  message?: string | string[];
  details?: unknown;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const context = host.switchToHttp();
    const path = httpAdapter.getRequestUrl(context.getRequest()) as string;

    if (isDatabaseUnavailableError(exception)) {
      this.logger.error(
        `Database unavailable while handling ${path}: ${describeDatabaseError(exception)}`,
      );
      httpAdapter.reply(
        context.getResponse(),
        {
          statusCode: HttpStatus.SERVICE_UNAVAILABLE,
          code: 'DATABASE_UNAVAILABLE',
          message:
            'The service is temporarily unavailable. Please try again shortly.',
          timestamp: new Date().toISOString(),
          path,
        },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
      return;
    }

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const response =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const payload: ErrorPayload =
      typeof response === 'object' && response !== null
        ? (response as ErrorPayload)
        : { message: typeof response === 'string' ? response : undefined };
    const fallbackMessage =
      status === HttpStatus.INTERNAL_SERVER_ERROR
        ? 'An unexpected error occurred.'
        : 'Request failed.';

    if (status >= 500) {
      // Never send internals to the client, but always record them server-side.
      this.logger.error(
        `Unhandled error on ${path}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    httpAdapter.reply(
      context.getResponse(),
      {
        statusCode: status,
        code: payload.code ?? `HTTP_${status}`,
        message: Array.isArray(payload.message)
          ? payload.message.join(', ')
          : (payload.message ?? fallbackMessage),
        ...(payload.details === undefined ? {} : { details: payload.details }),
        timestamp: new Date().toISOString(),
        path,
      },
      status,
    );
  }
}
