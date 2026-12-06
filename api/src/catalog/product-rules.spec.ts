import { MAX_INTEGER, MAX_LENGTH, UPC_PATTERN } from './product-rules';

describe('UPC_PATTERN', () => {
  it.each(['010433218194', '863794026546', '000000000000'])(
    'accepts %s',
    (upc) => {
      expect(UPC_PATTERN.test(upc)).toBe(true);
    },
  );

  it.each([
    '4.24E+11',
    '32871O122691',
    '10433218194',
    '0104332181944',
    ' 010433218194',
    '010433218194\n',
    '',
  ])('rejects "%s"', (upc) => {
    expect(UPC_PATTERN.test(upc)).toBe(false);
  });
});

describe('limits', () => {
  it('match the database columns', () => {
    expect(MAX_LENGTH).toEqual({
      description: 200,
      category: 20,
      subcategory: 30,
      author: 100,
    });
    expect(MAX_INTEGER).toBe(2 ** 31 - 1);
  });
});
