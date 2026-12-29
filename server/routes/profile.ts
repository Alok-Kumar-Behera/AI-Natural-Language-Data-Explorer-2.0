import { Router } from 'express';
import { dbStore, toPublicUser } from '../config/store';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import {
  hashPassword,
  isStrongPassword,
  sanitizeStringInput,
  verifyPassword,
} from '../services/security';

export const profileRouter = Router();
profileRouter.use(requireAuth);

profileRouter.get('/me', async (req: AuthenticatedRequest, res) => {
  res.json({ success: true, user: toPublicUser(req.authUser!) });
});

profileRouter.patch('/me', async (req: AuthenticatedRequest, res) => {
  const name = sanitizeStringInput(req.body?.name, 100);
  const role = sanitizeStringInput(req.body?.role, 100);
  const organization = sanitizeStringInput(req.body?.organization, 120);

  if (name.length < 2) {
    res.status(400).json({ success: false, error: 'Full name must be at least 2 characters.' });
    return;
  }

  const updated = await dbStore.updateUser(req.authUser!.id, {
    name,
    role: role || req.authUser!.role,
    organization: organization || req.authUser!.organization,
  });

  if (!updated) {
    res.status(404).json({ success: false, error: 'User not found.' });
    return;
  }

  res.json({ success: true, user: toPublicUser(updated) });
});

profileRouter.post('/change-password', async (req: AuthenticatedRequest, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword) {
    res.status(400).json({ success: false, error: 'Current password is required.' });
    return;
  }

  const validCurrent = await verifyPassword(currentPassword, req.authUser!.passwordHash);
  if (!validCurrent) {
    res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    return;
  }

  const strength = isStrongPassword(newPassword);
  if (!strength.valid) {
    res.status(400).json({ success: false, error: strength.message });
    return;
  }

  const nextHash = await hashPassword(newPassword);
  await dbStore.updateUser(req.authUser!.id, { passwordHash: nextHash });

  res.json({ success: true, message: 'Password updated cleanly.' });
});
