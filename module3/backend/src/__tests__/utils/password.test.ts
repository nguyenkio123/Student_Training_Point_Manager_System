import { describe, expect, it } from 'vitest';
import {
  generateTemporaryPassword,
  hashPassword,
  verifyPassword,
} from '@/common/utils/password';

describe('Backend password helpers', () => {
  it('hashes and verifies passwords with bcryptjs', async () => {
    const hash = await hashPassword('Admin@123');
    expect(hash).not.toBe('Admin@123');
    expect(await verifyPassword('Admin@123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass@1', hash)).toBe(false);
  });

  it('generates temporary passwords meeting complexity requirements', () => {
    for (let i = 0; i < 10; i += 1) {
      const temp = generateTemporaryPassword(12);
      expect(temp.length).toBeGreaterThanOrEqual(12);
      expect(/[A-Z]/.test(temp)).toBe(true);
      expect(/[a-z]/.test(temp)).toBe(true);
      expect(/\d/.test(temp)).toBe(true);
      expect(/[!@#$%^&*]/.test(temp)).toBe(true);
    }
  });
});
