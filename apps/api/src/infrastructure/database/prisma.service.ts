import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(configService: ConfigService) {
    const configuredConnectionString =
      configService.getOrThrow<string>('DATABASE_URL');
    const connectionUrl = new URL(configuredConnectionString);

    if (configService.get<boolean>('DATABASE_USE_LIBPQ_SSL_COMPAT')) {
      connectionUrl.searchParams.set('uselibpqcompat', 'true');
    }

    const adapter = new PrismaPg({
      connectionString: connectionUrl.toString(),
      // A remote/hosted database costs several network round trips (TCP, TLS,
      // auth) to open each connection. pg's default closes idle connections
      // after 10s, so almost every request after a short pause paid that cost
      // again. Keep warm connections for 5 minutes instead.
      idleTimeoutMillis: 300_000,
      // Fail fast with a clear error instead of hanging when the database is
      // unreachable.
      connectionTimeoutMillis: 10_000,
    });

    super({
      adapter,
      transactionOptions: {
        // Hosted poolers can take longer than Prisma's two-second default to
        // lease a cold connection. Keep the limit explicit and configurable.
        maxWait: configService.getOrThrow<number>(
          'DATABASE_TRANSACTION_MAX_WAIT_MS',
        ),
        timeout: configService.getOrThrow<number>(
          'DATABASE_TRANSACTION_TIMEOUT_MS',
        ),
      },
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
