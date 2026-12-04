import jwt from 'jsonwebtoken';
import type { CookieOptions, RequestHandler } from 'express';
import type { Role, User } from '../repositories/types';
import { AppError, unauthorized } from '../errors';

export const SESSION_COOKIE = 'vk_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface SessionClaims {
  uid: number;
  role: Role;
}

export function signSession(user: Pick<User, 'id' | 'role'>, secret: string): string {
  return jwt.sign({ uid: user.id, role: user.role } satisfies SessionClaims, secret, {
    algorithm: 'HS256',
    expiresIn: SESSION_TTL_SECONDS,
    issuer: 'visualkube',
  });
}

export function verifySession(token: string, secret: string): SessionClaims | null {
  try {
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'visualkube' });
    if (typeof decoded !== 'object' || decoded === null) return null;
    const { uid, role } = decoded as Partial<SessionClaims>;
    if (typeof uid !== 'number' || (role !== 'user' && role !== 'admin')) return null;
    return { uid, role };
  } catch {
    return null;
  }
}

export function cookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_TTL_SECONDS * 1000 };
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}

/** Resolves the session cookie into req.user (if valid). Never rejects. */
export function sessionMiddleware(secret: string, findUser: (id: number) => Promise<User | null>): RequestHandler {
  return async (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === 'string' && token) {
      const claims = verifySession(token, secret);
      if (claims) {
        try {
          req.user = (await findUser(claims.uid)) ?? undefined;
        } catch (err) {
          return next(err);
        }
      }
    }
    next();
  };
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  next();
};

export function assertOwnerOrAdmin(user: User | undefined, ownerId: number): asserts user is User {
  if (!user) throw unauthorized();
  if (user.id !== ownerId && user.role !== 'admin') throw new AppError('FORBIDDEN', '작성자 또는 관리자만 할 수 있습니다.');
}
