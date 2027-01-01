
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.schema.js';
import { createRequestLogger } from './common/logging/request-logger.js';

async function bootstrap(): Promise<void> {
  // rawBody: the payment webhook's signature is checked on the exact bytes Cashfree sent.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  // Log HTTP requests and attach a request ID.
  app.use(createRequestLogger());

  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Behind a proxy (Render), read the caller's IP from X-Forwarded-For, for the per-IP OTP limit and the logs.
  const proxyHops = config.get('TRUST_PROXY_HOPS', { infer: true });
  if (proxyHops > 0) app.set('trust proxy', proxyHops);

  // The owner dashboard is a website on another domain. Only the listed sites may call the API from a browser.
  // Sign-in uses the Authorization header, not cookies, so no credentials are allowed across sites.
  const webOrigins = config.get('WEB_ORIGINS', { infer: true });
  if (webOrigins.length > 0) {
    app.enableCors({
      origin: webOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'Content-Disposition'],
      credentials: false,
      maxAge: 600,
    });
  }

  // API docs are for development only; they are not served in production.
  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('CALFIT API')
        .setDescription('Backend API for the CALFIT gym management and social app')
        .setVersion('0.1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(config.get('PORT', { infer: true }));
}

void bootstrap();
