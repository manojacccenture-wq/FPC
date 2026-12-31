import { describe, expect, it } from 'vitest';
import { loginSchema } from './login.schema';

describe('loginSchema', () => {
  it('accepts a valid email and non-empty password', () => {
    const result = loginSchema.safeParse({
      email: 'admin@tsf.org',
      password: 'any-password',
      rememberMe: true,
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid email and empty password', () => {
    const result = loginSchema.safeParse({
      email: 'not-an-email',
      password: '',
      rememberMe: false,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map((i) => i.path[0]);
      expect(fields).toContain('email');
      expect(fields).toContain('password');
    }
  });
});
