import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { ApiExceptionFilter } from '@/common/filters/api-exception.filter';
import { AppModule } from './app.module';

function parseCorsOrigins(raw?: string): string | string[] {
  if (!raw) return 'http://localhost:3000';
  const list = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (list.length === 0) return 'http://localhost:3000';
  return list.length === 1 ? list[0] : list;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  app.use(cookieParser());

  app.enableCors({
    origin: parseCorsOrigins(process.env.FRONTEND_URL),
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  app.useGlobalFilters(new ApiExceptionFilter());

  if (process.env.ENABLE_SWAGGER !== 'false') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Student Training Point Portal API')
      .setDescription('Modules 1–4 — Accounts & RBAC, Events, Training Points, Notifications, Reports & Backup')
      .setVersion('1.0.0')
      .addCookieAuth('auth_token')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`NestJS backend listening on http://localhost:${port}/api`);
}

bootstrap();
