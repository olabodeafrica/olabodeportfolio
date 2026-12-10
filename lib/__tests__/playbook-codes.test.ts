import { describe, expect, it } from 'vitest';
import { generateCode, hashCode, normalizeCode, normalizeEmail } from '../playbook/codes';

describe('activation codes', () => {
  it('generates PLAY-XXXX-XXXX in the safe alphabet', () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^PLAY-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });
  it('generated codes are unique in practice', () => {
    expect(new Set(Array.from({ length: 500 }, generateCode)).size).toBe(500);
  });
  it('normalises forgiving input', () => {
    expect(normalizeCode('play-7k2f-9qx4')).toBe('PLAY-7K2F-9QX4');
    expect(normalizeCode(' PLAY 7K2F 9QX4 ')).toBe('PLAY-7K2F-9QX4');
    expect(normalizeCode('7K2F9QX4')).toBe('PLAY-7K2F-9QX4');
  });
  it('rejects malformed codes', () => {
    expect(normalizeCode('')).toBeNull();
    expect(normalizeCode('PLAY-7K2F')).toBeNull();
    expect(normalizeCode('PLAY-7K2F-9QX4-AAAA')).toBeNull();
    expect(normalizeCode('PLAY-0O1I-LLLL')).toBeNull(); // ambiguous characters are never issued
  });
  it('hashes deterministically and never returns the plaintext', () => {
    const h = hashCode('PLAY-7K2F-9QX4');
    expect(h).toBe(hashCode('PLAY-7K2F-9QX4'));
    expect(h).not.toContain('7K2F');
    expect(h).toHaveLength(64);
    expect(hashCode('PLAY-7K2F-9QX5')).not.toBe(h);
  });
});

describe('normalizeEmail', () => {
  it('lowercases and trims', () => expect(normalizeEmail('  Ada@Example.COM ')).toBe('ada@example.com'));
  it('rejects junk', () => {
    expect(normalizeEmail('nope')).toBeNull();
    expect(normalizeEmail(undefined)).toBeNull();
  });
});
