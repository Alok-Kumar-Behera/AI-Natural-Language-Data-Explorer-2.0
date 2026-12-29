import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { getStorageMode, initializeDatabase } from './config/store';
import { analystRouter } from './routes/analyst';
import { authRouter } from './routes/auth';
import { datasetsRouter } from './routes/datasets';
import { historyRouter } from './routes/history';
import { profileRouter } from './routes/profile';
import { reportsRouter } from './routes/reports';
import { getAiProviderAvailability } from './services/aiOrchestrator';
import { isEmailServiceConfigured } from './services/emailService';
import { isPythonServiceConfigured } from './services/pythonBridge';

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false }));

  // Ensure DB initialization runs before API routes
  app.use('/api', async (_req, _res, next) => {
    await initializeDatabase();
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      storageMode: getStorageMode(),
      analyticsEngine: isPythonServiceConfigured() ? 'python-pandas' : 'node-deterministic',
      aiProviders: getAiProviderAvailability(),
      emailConfigured: isEmailServiceConfigured(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/datasets', datasetsRouter);
  app.use('/api/analyst', analystRouter);
  app.use('/api/history', historyRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/profile', profileRouter);

  // API error handler (e.g. Multer file size/type limits)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ success: false, error: 'Uploaded file exceeds the 10 MB limit.' });
        return;
      }
      res.status(400).json({ success: false, error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(400).json({ success: false, error: message });
  });

  return app;
}
