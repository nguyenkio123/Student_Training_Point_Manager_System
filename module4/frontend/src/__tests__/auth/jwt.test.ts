import { beforeAll, describe, expect, it } from 'vitest';
import { signAuthToken, verifyAuthToken } from '@/lib/auth/jwt';

describe('Frontend Edge JWT verification', () => {
  beforeAll(() => {
    process.env.JWT_SECRET =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  it('signs and verifies a valid JWT roundtrip', async () => {
    const token = await signAuthToken({ sub: '1', email: 'admin@system.edu.vn' });
    const payload = await verifyAuthToken(token);

    expect(payload).toEqual({
      sub: '1',
      email: 'admin@system.edu.vn',
    });
  });

  it('returns null for tampered, malformed, or expired tokens', async () => {
    const token = await signAuthToken({ sub: '1', email: 'admin@system.edu.vn' });
    expect(await verifyAuthToken(`${token.slice(0, -4)}xxxx`)).toBeNull();
    expect(await verifyAuthToken('invalid-token')).toBeNull();

    const expired = await signAuthToken(
      { sub: '1', email: 'admin@system.edu.vn' },
      '-1s'
    );
    expect(await verifyAuthToken(expired)).toBeNull();
  });
});
