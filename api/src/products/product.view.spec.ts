import type { Product } from '../catalog/product.entity';
import { currentSecond, formatUtcSeconds, toProductView } from './product.view';

describe('formatUtcSeconds', () => {
  it('drops the milliseconds', () => {
    expect(formatUtcSeconds(new Date('2026-01-15T14:30:00.987Z'))).toBe(
      '2026-01-15T14:30:00Z',
    );
  });

  it('keeps a date that has none', () => {
    expect(formatUtcSeconds(new Date('2026-01-15T14:30:00Z'))).toBe(
      '2026-01-15T14:30:00Z',
    );
  });
});

describe('currentSecond', () => {
  afterEach(() => jest.useRealTimers());

  it('truncates the clock to whole seconds', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-01T10:20:30.999Z'));
    expect(currentSecond().toISOString()).toBe('2026-03-01T10:20:30.000Z');
  });
});

describe('toProductView', () => {
  const product = {
    id: 7,
    sourceId: null,
    upcCode: '010433218194',
    upcDescription: 'Leche',
    subcategoryCode: 'LAC-LEC',
    subCategory: { code: 'LAC-LEC', categoryCode: 'LAC' },
    dateAdded: new Date('2026-01-15T14:30:00Z'),
    updatedDate: new Date('2026-02-01T08:00:00Z'),
    addedBy: 'a@b.c',
    modifiedBy: 'd@e.f',
    internal: 'no debe salir',
  } as unknown as Product;

  it('exposes the contract fields and the category of the subcategory', () => {
    expect(toProductView(product)).toEqual({
      id: 7,
      sourceId: null,
      upcCode: '010433218194',
      upcDescription: 'Leche',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      dateAdded: '2026-01-15T14:30:00Z',
      addedBy: 'a@b.c',
      updatedDate: '2026-02-01T08:00:00Z',
      modifiedBy: 'd@e.f',
    });
  });

  it('does not leak anything outside the contract', () => {
    expect(JSON.stringify(toProductView(product))).not.toContain(
      'no debe salir',
    );
  });
});
