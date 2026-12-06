import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListProductsQuery } from './list-products.query';
import { ProductInputDto } from './product-input.dto';

const VALID = {
  upcCode: '010433218194',
  upcDescription: 'Leche entera 1L',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

/** Same options as the global ValidationPipe. */
async function check<T extends object>(type: new () => T, plain: object) {
  const instance = plainToInstance(type, plain);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: true,
  });
  return {
    instance,
    messages: errors.flatMap((e) => Object.values(e.constraints ?? {})),
  };
}

describe('ProductInputDto', () => {
  it('accepts a valid product', async () => {
    expect((await check(ProductInputDto, VALID)).messages).toEqual([]);
  });

  it('trims the spaces around the UPC but never rewrites its digits', async () => {
    const trimmed = await check(ProductInputDto, {
      ...VALID,
      upcCode: ' 010433218194\n',
    });
    expect(trimmed.messages).toEqual([]);
    expect(trimmed.instance.upcCode).toBe('010433218194');
    const inner = await check(ProductInputDto, {
      ...VALID,
      upcCode: '0104 33218194',
    });
    expect(inner.messages).toEqual([
      'upcCode debe tener exactamente 12 dígitos',
    ]);
  });

  it('keeps the leading zero of the UPC', async () => {
    const { instance } = await check(ProductInputDto, VALID);
    expect(instance.upcCode).toBe('010433218194');
  });

  it.each([
    ['upcCode', 'upcCode es obligatorio'],
    ['categoryCode', 'categoryCode es obligatorio'],
    ['subCategoryCode', 'subCategoryCode es obligatorio'],
    ['upcDescription', 'upcDescription es obligatoria'],
  ])('tells which field is missing: %s', async (field, message) => {
    const rest: Record<string, string> = { ...VALID };
    delete rest[field];
    expect((await check(ProductInputDto, rest)).messages).toEqual([message]);
  });

  it.each(['4.24E+11', '32871O122691', '10433218194', '0104332181944'])(
    'rejects the UPC "%s" without correcting it',
    async (upcCode) => {
      const { messages } = await check(ProductInputDto, { ...VALID, upcCode });
      expect(messages).toEqual(['upcCode debe tener exactamente 12 dígitos']);
    },
  );

  it('rejects a numeric UPC', async () => {
    const { messages } = await check(ProductInputDto, {
      ...VALID,
      upcCode: 10433218194,
    });
    expect(messages).toEqual(['upcCode debe ser texto']);
  });

  it.each(['', '   '])('rejects the blank description "%s"', async (value) => {
    const { messages } = await check(ProductInputDto, {
      ...VALID,
      upcDescription: value,
    });
    expect(messages).toEqual(['upcDescription es obligatoria']);
  });

  it('accepts a description of 200 characters and rejects 201', async () => {
    const ok = await check(ProductInputDto, {
      ...VALID,
      upcDescription: 'a'.repeat(200),
    });
    const tooLong = await check(ProductInputDto, {
      ...VALID,
      upcDescription: 'a'.repeat(201),
    });
    expect(ok.messages).toEqual([]);
    expect(tooLong.messages).toEqual([
      'upcDescription no puede superar 200 caracteres',
    ]);
  });

  it('trims the description and normalizes the codes', async () => {
    const { instance, messages } = await check(ProductInputDto, {
      ...VALID,
      upcDescription: '  Leche  ',
      categoryCode: ' lac ',
      subCategoryCode: 'lac-lec',
    });
    expect(messages).toEqual([]);
    expect(instance).toMatchObject({
      upcDescription: 'Leche',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
  });

  it('rejects codes longer than the columns', async () => {
    const category = await check(ProductInputDto, {
      ...VALID,
      categoryCode: 'A'.repeat(21),
    });
    const sub = await check(ProductInputDto, {
      ...VALID,
      subCategoryCode: 'A'.repeat(31),
    });
    expect(category.messages).toEqual([
      'categoryCode no puede superar 20 caracteres',
    ]);
    expect(sub.messages).toEqual([
      'subCategoryCode no puede superar 30 caracteres',
    ]);
  });

  it.each([
    'dateAdded',
    'addedBy',
    'updatedDate',
    'modifiedBy',
    'id',
    'sourceId',
    'token',
  ])('rejects the server-owned field %s', async (field) => {
    const { messages } = await check(ProductInputDto, {
      ...VALID,
      [field]: 'x',
    });
    expect(messages).toEqual([`property ${field} should not exist`]);
  });
});

describe('ListProductsQuery', () => {
  it('uses page 1 and 20 per page by default', async () => {
    const { instance, messages } = await check(ListProductsQuery, {});
    expect(messages).toEqual([]);
    expect(instance).toMatchObject({ page: 1, pageSize: 20 });
  });

  it('reads numbers from the query string', async () => {
    const { instance } = await check(ListProductsQuery, {
      page: '2',
      pageSize: '50',
    });
    expect(instance).toMatchObject({ page: 2, pageSize: 50 });
  });

  it.each([
    ['pageSize', '101'],
    ['pageSize', '0'],
    ['pageSize', 'muchos'],
    ['pageSize', '2.5'],
    ['page', '0'],
    ['page', '-1'],
    ['page', 'uno'],
  ])('rejects %s=%s', async (field, value) => {
    const { messages } = await check(ListProductsQuery, { [field]: value });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(field);
  });

  it('accepts the maximum page size', async () => {
    expect(
      (await check(ListProductsQuery, { pageSize: '100' })).messages,
    ).toEqual([]);
  });

  it('normalizes the code filters and trims the search', async () => {
    const { instance } = await check(ListProductsQuery, {
      q: '  leche ',
      categoryCode: 'lac',
      subCategoryCode: ' lac-lec ',
    });
    expect(instance).toMatchObject({
      q: 'leche',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
  });

  it('trims the upcCode filter', async () => {
    const { instance, messages } = await check(ListProductsQuery, {
      upcCode: ' 010433218194 ',
    });
    expect(messages).toEqual([]);
    expect(instance.upcCode).toBe('010433218194');
  });

  it('rejects a malformed upcCode filter', async () => {
    const { messages } = await check(ListProductsQuery, { upcCode: '123' });
    expect(messages).toEqual(['upcCode debe tener exactamente 12 dígitos']);
  });

  it('rejects a repeated parameter', async () => {
    const { messages } = await check(ListProductsQuery, { q: ['a', 'b'] });
    expect(messages).toEqual(['q debe ser texto']);
  });

  it('rejects an unknown parameter', async () => {
    const { messages } = await check(ListProductsQuery, { sort: 'id' });
    expect(messages).toEqual(['property sort should not exist']);
  });
});
