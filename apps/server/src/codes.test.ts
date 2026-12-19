import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, generateCode } from './codes';

describe('generateCode', () => {
  it('returns requested length using unambiguous alphabet', () => {
    const code = generateCode(8);
    expect(code).toHaveLength(8);
    expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    expect(generateCode(6)).toHaveLength(6);
  });
});
