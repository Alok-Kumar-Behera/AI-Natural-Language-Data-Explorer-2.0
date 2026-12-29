import { Router } from 'express';
import { dbStore } from '../config/store';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { sanitizeStringInput } from '../services/security';

export const historyRouter = Router();
historyRouter.use(requireAuth);

historyRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const sessions = await dbStore.listSessionsByUser(req.authUser!.id);
  res.json({ success: true, sessions });
});

historyRouter.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const sessionId = sanitizeStringInput(req.params.id, 120);
  const deleted = await dbStore.deleteSessionForUser(sessionId, req.authUser!.id);
  if (!deleted) {
    res.status(404).json({ success: false, error: 'Analysis session not found.' });
    return;
  }
  res.json({ success: true });
});
