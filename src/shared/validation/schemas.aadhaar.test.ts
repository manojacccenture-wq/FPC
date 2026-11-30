import { describe, expect, it } from 'vitest';
import { aadhaarSchema, isValidVerhoeff } from './schemas';

describe('aadhaarSchema & isValidVerhoeff', () => {
  it('accepts valid 12-digit Aadhaar numbers with or without spacing', () => {
    const schema = aadhaarSchema(true);

    expect(isValidVerhoeff('234123412346')).toBe(true);
    expect(isValidVerhoeff('987654321012')).toBe(true);

    expect(schema.parse('234123412346')).toBe('234123412346');
    expect(schema.parse('2341 2341 2346')).toBe('234123412346');
    expect(schema.parse('9876-5432-1012')).toBe('987654321012');
  });

  it('rejects leading 0/1, wrong length, and invalid Verhoeff checksums', () => {
    const schema = aadhaarSchema(true, 'Farmer Aadhaar');

    expect(() => schema.parse('')).toThrow('Farmer Aadhaar is required');
    expect(() => schema.parse(undefined)).toThrow('Farmer Aadhaar is required');
    expect(() => schema.parse('134123412346')).toThrow('cannot start with 0 or 1');
    expect(() => schema.parse('23412341234')).toThrow('valid 12-digit number');
    expect(() => schema.parse('234123412340')).toThrow('checksum is invalid');
  });

  it('supports optional mode while validating non-empty inputs', () => {
    const schema = aadhaarSchema(false, 'Nominee Aadhaar');

    expect(schema.parse('')).toBe('');
    expect(schema.parse(undefined)).toBe('');
    expect(schema.parse('9876 5432 1012')).toBe('987654321012');
    expect(() => schema.parse('987654321019')).toThrow('checksum is invalid');
  });
});
