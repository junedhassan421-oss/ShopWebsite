import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  isSupabaseAdminUser,
  isSupabaseConfigured,
  verifySupabaseUserFromToken,
} from './supabase.ts';

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthPayload {
  userId: number;
  authUserId?: string;
  accessToken?: string;
  authProvider?: 'supabase' | 'local';
  email: string;
  name: string;
  role: 'CUSTOMER' | 'ADMIN';
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const hashBuffer = Buffer.from(hashHex, 'hex');
  if (derived.length !== hashBuffer.length) return false;
  return crypto.timingSafeEqual(derived, hashBuffer);
}

export function signAuthToken(payload: Omit<AuthPayload, 'exp'>): string {
  const fullPayload: AuthPayload = {
    ...payload,
    authProvider: payload.authProvider || 'local',
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyAuthToken(token: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as AuthPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

async function resolveAuthPayload(token: string): Promise<AuthPayload | null> {
  // 1. Check local HMAC session token first (2 dot-separated parts)
  if (token.split('.').length === 2) {
    return verifyAuthToken(token);
  }

  // 2. Otherwise verify as a Supabase Auth JWT (3 dot-separated parts)
  if (isSupabaseConfigured()) {
    const supaUser = await verifySupabaseUserFromToken(token);
    if (supaUser) {
      const isAdmin = await isSupabaseAdminUser(
        supaUser.id,
        token,
        supaUser.email || undefined,
        Boolean(supaUser.email_confirmed_at)
      );
      const meta = (supaUser.user_metadata || {}) as Record<string, unknown>;
      return {
        userId: 0,
        authUserId: supaUser.id,
        accessToken: token,
        authProvider: 'supabase',
        email: supaUser.email || '',
        name: String(meta.full_name || meta.name || supaUser.email || 'Customer'),
        role: isAdmin ? 'ADMIN' : 'CUSTOMER',
        exp: Date.now() + 1000 * 60 * 60,
      };
    }
  }

  return null;
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (token) {
    const payload = await resolveAuthPayload(token);
    if (payload) {
      req.auth = payload;
    }
  }
  next();
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const payload = await resolveAuthPayload(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }
  req.auth = payload;
  next();
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const payload = await resolveAuthPayload(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }
  req.auth = payload;
  if (req.auth.role !== 'ADMIN') {
    res.status(403).json({ error: 'Admin privileges required' });
    return;
  }
  next();
}
