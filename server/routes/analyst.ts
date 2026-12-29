
import crypto from 'node:crypto';
import { Router } from 'express';

import { dbStore } from '../config/store';
import {
  AuthenticatedRequest,
  requireAuth,
} from '../middleware/auth';

import { createRateLimiter } from '../middleware/rateLimit';
import { orchestrateInsights } from '../services/aiOrchestrator';
import { runDatasetAnalytics } from '../services/pythonBridge';
import { sanitizeStringInput } from '../services/security';

export const analystRouter = Router();

analystRouter.use(requireAuth);

const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
  keyPrefix: 'ai-analyst',
  message:
    'AI query rate limit reached. Please pause briefly before sending another question.',
});

analystRouter.post(
  '/ask',
  aiRateLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.authUser!.id;

      const datasetId = sanitizeStringInput(
        req.body?.datasetId,
        120,
      );

      const question = sanitizeStringInput(
        req.body?.question,
        500,
      );

      if (!datasetId || question.length < 3) {
        res.status(400).json({
          success: false,
          error:
            'Please choose a dataset and enter an analytical question.',
        });
        return;
      }

      const dataset = await dbStore.findDatasetForUser(
        datasetId,
        userId,
      );

      if (!dataset) {
        res.status(404).json({
          success: false,
          error: 'Dataset not found.',
        });
        return;
      }

      // 1. Run deterministic / Python Pandas computation.
      const computed = await runDatasetAnalytics(
        dataset,
        question,
      );

      // 2. Generate natural-language interpretation.
      const insights = await orchestrateInsights({
  datasetName: dataset.name,
  question,
  operationSummary: computed.operationSummary,
  baseAnswerSummary: computed.answerSummary,
  facts: computed.facts,
  chart: computed.chart,
  table: computed.table,
  fallbackNotes: computed.fallbackNotes,
});

      // 3. Save the completed analysis session.
      const session = await dbStore.createSession({
        id: `session_${crypto.randomUUID()}`,
        userId,
        datasetId: dataset.id,
        datasetName: dataset.name,
        question,
        createdAt: new Date().toISOString(),

        provider: insights.provider,
        analyticsEngine: computed.analyticsEngine,

        operationSummary: computed.operationSummary,
        answerSummary: insights.answerSummary,

        facts: computed.facts,
        chart: computed.chart,

        // Preserve the optional Python-generated table.
        ...(computed.table
          ? { table: computed.table }
          : {}),

        notes: insights.notes,
      });

      res.status(201).json({
        success: true,
        session,
      });
    } catch (err) {
      console.error('Analyst route error:', err);

      res.status(500).json({
        success: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to complete data analysis.',
      });
    }
  },
);
