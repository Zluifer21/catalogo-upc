import { BadRequestException } from '@nestjs/common';
import { ParseProductIdPipe } from './parse-product-id.pipe';

describe('ParseProductIdPipe', () => {
  const pipe = new ParseProductIdPipe();

  it.each([
    ['1', 1],
    ['107', 107],
    ['2147483647', 2147483647],
  ])('reads %s', (value, id) => {
    expect(pipe.transform(value)).toBe(id);
  });

  it.each([
    '0',
    '-1',
    '1.5',
    'abc',
    '',
    '1e3',
    ' 5',
    '5 ',
    '99999999999999999999',
  ])('refuses "%s"', (value) => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });
});
