import { Router } from 'express';
import multer from 'multer';
import { dbStore } from '../config/store';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { exportDatasetToXlsx } from '../services/excelService';
import { cleanDatasetRowsRemoteOrLocal, inspectUploadedFile } from '../services/pythonBridge';
import { seedSampleWorkspaceForUser } from '../services/sampleSeed';
import { sanitizeStringInput } from '../services/security';
import { datasetToCsv } from '../../src/utils/previewAnalytics';

export const datasetsRouter = Router();
datasetsRouter.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    if (lower.endsWith('.csv') || lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      cb(null, true);
    } else {
      cb(new Error('Only .csv, .xls, and .xlsx files are permitted.'));
    }
  },
});

datasetsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const datasets = await dbStore.listDatasetsByUser(userId);
  res.json({ success: true, datasets });
});

datasetsRouter.post('/load-samples', async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  await seedSampleWorkspaceForUser(userId);
  const datasets = await dbStore.listDatasetsByUser(userId);
  res.json({ success: true, datasets });
});

datasetsRouter.post('/upload', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ success: false, error: 'Please select a CSV or Excel file to upload.' });
      return;
    }

    const customName = sanitizeStringInput(req.body?.name, 120);
    const profiled = await inspectUploadedFile({
      buffer: file.buffer,
      fileName: file.originalname,
      customName,
    });

    const saved = await dbStore.createDataset({
      ...profiled,
      userId: req.authUser!.id,
    });

    res.status(201).json({ success: true, dataset: saved });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to parse uploaded file.',
    });
  }
});

datasetsRouter.patch('/:id', async (req: AuthenticatedRequest, res) => {
  const datasetId = sanitizeStringInput(req.params.id, 120);
  const name = sanitizeStringInput(req.body?.name, 120);
  if (name.length < 2) {
    res.status(400).json({ success: false, error: 'Dataset name must be at least 2 characters.' });
    return;
  }

  const updated = await dbStore.renameDatasetForUser(datasetId, req.authUser!.id, name);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Dataset not found.' });
    return;
  }

  res.json({ success: true, dataset: updated });
});

datasetsRouter.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const datasetId = sanitizeStringInput(req.params.id, 120);
  const deleted = await dbStore.deleteDatasetForUser(datasetId, req.authUser!.id);
  if (!deleted) {
    res.status(404).json({ success: false, error: 'Dataset not found.' });
    return;
  }
  res.json({ success: true });
});

datasetsRouter.get('/:id/download', async (req: AuthenticatedRequest, res) => {
  const datasetId = sanitizeStringInput(req.params.id, 120);
  const dataset = await dbStore.findDatasetForUser(datasetId, req.authUser!.id);
  if (!dataset) {
    res.status(404).json({ success: false, error: 'Dataset not found.' });
    return;
  }

  const cleaned = req.query.cleaned === 'true';
  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  const safeBase = dataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'dataset';
  const suffix = cleaned ? '_cleaned' : '_original';

  if (format === 'xlsx') {
    const buffer = await exportDatasetToXlsx(dataset, cleaned);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeBase}${suffix}.xlsx"`);
    res.send(buffer);
    return;
  }

  const rows = cleaned ? await cleanDatasetRowsRemoteOrLocal(dataset) : dataset.rows;
  const csv = datasetToCsv({ ...dataset, rows }, false);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeBase}${suffix}.csv"`);
  res.send(csv);
});
