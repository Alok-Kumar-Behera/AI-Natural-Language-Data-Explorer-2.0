import type { NextFunction, Request, Response } from 'express';
import { dbStore, StoredUser } from '../config/store';
import { verifyAuthToken } from '../services/security';

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const decoded = verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ success: false, error: 'Invalid or expired session token.' });
    return;
  }

  const user = await dbStore.findUserById(decoded.userId);
  if (!user) {
    res.status(401).json({ success: false, error: 'Account no longer exists.' });
    return;
  }

  if (!user.verified) {
    res.status(403).json({
      success: false,
      error: 'Email verification is required before accessing protected resources.',
    });
    return;
  }

  req.authUser = user;
  next();
}
