import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ✅ FIXED CORS FOR RENDER + VERCEL
  app.enableCors({
    origin: [
      'https://jira-clone-frontend-mocha.vercel.app',
      'https://jira-clone-frontend-dmqheqjde-majdgh12s-projects.vercel.app',
      'http://localhost:4321',
      'http://localhost:3000',
    ],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: 'Content-Type, Authorization',
    credentials: true,
  });

  // Validation
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  await app.listen(process.env.PORT || 3000);
}

bootstrap();
