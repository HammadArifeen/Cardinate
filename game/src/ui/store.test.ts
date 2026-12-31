import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  Object.assign(globalThis, { document: { documentElement: { style: { setProperty: () => {} } }, querySelector: () => null } });
});
import { fmt } from './store';

describe('big numbers', () => {
  it('stay short, and never round up to a score nobody made', () => {
    expect([950, 12_345, 99_999, 123_999, 999_999].map(fmt)).toEqual(['950', '12,345', '99,999', '123k', '999k']);
    expect([1_999_999, 25_990_000, 999_999_999].map(fmt)).toEqual(['1.99M', '25.9M', '999.9M']);
    expect([1e9, 12_340_000_000].map(fmt)).toEqual(['1.00bn', '12.3bn']);
  });
});
