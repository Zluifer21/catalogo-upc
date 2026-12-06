import {
  buildListQuery,
  DEFAULT_LIST_PARAMS,
  parseListParams,
  toUrlSearch,
} from './products-api';
import { formatUtc } from './format';

describe('buildListQuery', () => {
  it('always pages and sends no empty filter', () => {
    expect(buildListQuery(DEFAULT_LIST_PARAMS)).toBe('page=1&pageSize=20');
  });

  it('adds the search and the filters, encoded', () => {
    const query = buildListQuery({
      page: 3,
      pageSize: 50,
      q: ' leche & miel ',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
    const params = new URLSearchParams(query);
    expect(Object.fromEntries(params)).toEqual({
      page: '3',
      pageSize: '50',
      q: 'leche & miel',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
    expect(query).not.toContain(' & ');
  });
});

describe('parseListParams', () => {
  it('uses the defaults for an empty URL', () => {
    expect(parseListParams('')).toEqual(DEFAULT_LIST_PARAMS);
  });

  it('reads every parameter and normalizes the codes', () => {
    expect(
      parseListParams(
        'page=2&pageSize=50&q=%20pan%20&categoryCode=pan&subCategoryCode=pan-mol',
      ),
    ).toEqual({
      page: 2,
      pageSize: 50,
      q: 'pan',
      categoryCode: 'PAN',
      subCategoryCode: 'PAN-MOL',
    });
  });

  it('cuts a search longer than the API accepts', () => {
    expect(parseListParams(`q=${'a'.repeat(150)}`).q).toHaveLength(100);
  });

  it.each(['page=0', 'page=-2', 'page=abc', 'page=1.5', 'page=99999999999'])(
    'falls back to page 1 for %s',
    (search) => {
      expect(parseListParams(search).page).toBe(1);
    },
  );

  it.each(['pageSize=0', 'pageSize=101', 'pageSize=x'])(
    'falls back to the default size for %s',
    (search) => {
      expect(parseListParams(search).pageSize).toBe(20);
    },
  );

  it('round-trips through the address bar', () => {
    const params = {
      page: 4,
      pageSize: 20,
      q: 'a b',
      categoryCode: 'BEB',
      subCategoryCode: '',
    };
    expect(parseListParams(toUrlSearch(params))).toEqual(params);
  });
});

describe('toUrlSearch', () => {
  it('leaves the defaults out', () => {
    expect(toUrlSearch(DEFAULT_LIST_PARAMS)).toBe('');
  });
});

describe('formatUtc', () => {
  it('writes the date with the UTC label', () => {
    expect(formatUtc('2026-01-15T14:30:00Z')).toBe('2026-01-15 14:30 UTC');
  });

  it('keeps what it cannot read', () => {
    expect(formatUtc('mañana')).toBe('mañana');
  });
});
