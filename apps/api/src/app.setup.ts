import {
  BadRequestException,
  ValidationPipe,
  type INestApplication,
  type ValidationError,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import compression from 'compression';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ApiExceptionFilter } from './common/http/api-exception.filter.js';

function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): Array<{ field: string; messages: string[] }> {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const current = error.constraints
      ? [{ field, messages: Object.values(error.constraints) }]
      : [];
    return [
      ...current,
      ...flattenValidationErrors(error.children ?? [], field),
    ];
  });
}

export function configureApp(
  app: INestApplication,
  configService: ConfigService,
): void {
  const allowedOrigins = configService
    .getOrThrow<string>('CORS_ORIGIN')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  // Behind a proxy, rate limits must count the visitor's address, not the proxy's.
  // Only the configured number of proxies is trusted, because clients can forge the header.
  const proxyHops = configService.get<number>('TRUST_PROXY_HOPS') ?? 0;
  if (proxyHops > 0) {
    app.getHttpAdapter().getInstance().set('trust proxy', proxyHops);
  }

  // Swagger UI needs inline scripts, so it gets a relaxed policy on its own path only.
  const strict = helmet();
  const docs = helmet({ contentSecurityPolicy: false });
  app.use((request: Request, response: Response, next: NextFunction) =>
    (request.path.startsWith('/api/docs') ? docs : strict)(request, response, next),
  );
  app.use(compression({ threshold: 1_024 }));
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException({
          code: 'VALIDATION_FAILED',
          message: 'Request validation failed.',
          details: flattenValidationErrors(errors),
        }),
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter(app.get(HttpAdapterHost)));
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    maxAge: 86_400,
  });
}

/** Interactive OpenAPI docs at /api/docs. Off in production unless API_DOCS=true. */
export function configureDocs(app: INestApplication, configService: ConfigService): void {
  const enabled =
    configService.get<string>('NODE_ENV') !== 'production' || process.env.API_DOCS === 'true';
  if (!enabled) return;
  const config = new DocumentBuilder()
    .setTitle('SyncFlow API')
    .setDescription(
      'REST API for SyncFlow. Authentication uses HTTP-only session cookies; every write needs the `X-CSRF-Token` header from `GET /auth/csrf`.',
    )
    .setVersion('1.0')
    .addCookieAuth('syncflow_access')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: 'api/docs/openapi.json',
  });
}
