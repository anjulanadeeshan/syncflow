import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp, configureDocs } from './app.setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  configureApp(app, configService);
  configureDocs(app, configService);

  const port = configService.getOrThrow<number>('PORT');
  await app.listen(port);
}
await bootstrap();
