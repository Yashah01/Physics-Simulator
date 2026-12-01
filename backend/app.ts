import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { seedDatabase } from './db/seed.js';
import { correlationIdMiddleware } from './middlewares/correlationId.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { rateLimitMiddleware } from './middlewares/rateLimit.js';
import { authRouter } from './routes/auth.routes.js';
import { adminRouter, classroomRouter, storageRouter } from './routes/classroom.routes.js';
import { experimentRouter } from './routes/experiment.routes.js';
import { simulationRouter, userRouter } from './routes/simulation.routes.js';

export function createApp(): express.Express {
  seedDatabase();

  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: env.NODE_ENV === 'production' ? env.CLIENT_ORIGIN : true,
      credentials: true,
    }),
  );
  app.use(correlationIdMiddleware);
  app.use(cookieParser());
  // Strict payload limit to mitigate DoS / oversized JSON queries
  app.use(express.json({ limit: '2mb' }));

  // Default API Cache-Control: no-store unless explicitly cached by GET cache middleware
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', rateLimitMiddleware(240, 60_000));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'quantumlab-physics-simulator',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/experiments', experimentRouter);
  app.use('/api/simulations', simulationRouter);
  app.use('/api/users', userRouter);
  app.use('/api/classrooms', classroomRouter);
  app.use('/api/storage', storageRouter);
  app.use('/api/admin', adminRouter);

  // Serve locally uploaded snapshot/3D assets (use /tmp/uploads on read-only Vercel serverless FS)
  const uploadsDir = process.env.VERCEL ? '/tmp/uploads' : path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      maxAge: '7d',
    }),
  );

  // Serve production Vite build when dist/ exists
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    );
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
