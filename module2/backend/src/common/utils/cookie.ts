import type { CookieOptions, Response } from 'express';

export const AUTH_COOKIE_NAME = 'auth_token';

export function getAuthCookieOptions(maxAgeMs = 1000 * 60 * 60 * 8): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function setAuthCookie(res: Response, token: string, maxAgeMs?: number): void {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAgeMs));
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}
