import { describe, expect, it } from 'vitest';
import { MODULES } from './modules';

describe('MODULES', () => {
  it("n'a pas deux modules à la même adresse", () => {
    const slugs = MODULES.map(({ slug }) => slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
