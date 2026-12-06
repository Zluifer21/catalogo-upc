import { chunk } from './chunk';

describe('chunk', () => {
  it('splits a list into groups of the given size', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('returns no groups for an empty list', () => {
    expect(chunk([], 3)).toEqual([]);
  });

  it('keeps everything in one group when the size is larger', () => {
    expect(chunk([1, 2], 10)).toEqual([[1, 2]]);
  });

  it('rejects a size that is not a positive integer', () => {
    expect(() => chunk([1], 0)).toThrow(RangeError);
    expect(() => chunk([1], 1.5)).toThrow(RangeError);
  });
});
