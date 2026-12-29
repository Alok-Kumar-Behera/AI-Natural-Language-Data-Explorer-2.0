import crypto from 'node:crypto';
import { Router } from 'express';
import { dbStore } from '../config/store';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { generateReportPdfBuffer } from '../services/reportService';
import { sanitizeStringInput } from '../services/security';

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

reportsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const reports = await dbStore.listReportsByUser(req.authUser!.id);
  res.json({ success: true, reports });
});

reportsRouter.post('/', async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const sessionId = sanitizeStringInput(req.body?.sessionId, 120);
  if (!sessionId) {
    res.status(400).json({ success: false, error: 'sessionId is required.' });
    return;
  }

  const session = await dbStore.findSessionForUser(sessionId, userId);
  if (!session) {
    res.status(404).json({ success: false, error: 'Analysis session not found.' });
    return;
  }

  const existing = (await dbStore.listReportsByUser(userId)).find((r) => r.sessionId === session.id);
  if (existing) {
    res.json({ success: true, report: existing });
    return;
  }

  const report = await dbStore.createReport({
    id: `rep_${crypto.randomUUID()}`,
    userId,
    title: session.question,
    sessionId: session.id,
    datasetId: session.datasetId,
    datasetName: session.datasetName,
    createdAt: new Date().toISOString(),
    format: 'PDF',
    summary: session.answerSummary,
  });

  res.status(201).json({ success: true, report });
});

reportsRouter.get('/:id/pdf', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const reportId = sanitizeStringInput(req.params.id, 120);
    const report = await dbStore.findReportForUser(reportId, userId);
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found.' });
      return;
    }

    const session = await dbStore.findSessionForUser(report.sessionId, userId);
    if (!session) {
      res.status(404).json({ success: false, error: 'Associated analysis session not found.' });
      return;
    }

    const pdfBuffer = await generateReportPdfBuffer(report, session);
    const safeName = report.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60) || 'report';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to generate PDF report.',
    });
  }
});
