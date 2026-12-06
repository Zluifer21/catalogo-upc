import { apiRequest } from './api-client';

export interface Product {
  id: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  addedBy: string;
  updatedDate: string;
  modifiedBy: string;
}

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

/** What the form sends; the server sets authors and dates. */
export interface ProductInput {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

export interface Category {
  code: string;
}

export interface SubCategory {
  code: string;
  categoryCode: string;
}

export interface ListParams {
  page: number;
  pageSize: number;
  q: string;
  categoryCode: string;
  subCategoryCode: string;
}

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
const MAX_PAGE = 1_000_000;
/** The API refuses a longer search with 400, so a shared link must not carry one. */
export const MAX_SEARCH_LENGTH = 100;

export const DEFAULT_LIST_PARAMS: ListParams = {
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  q: '',
  categoryCode: '',
  subCategoryCode: '',
};

function positiveInteger(value: string | null, fallback: number, max: number) {
  if (value === null || !/^[0-9]{1,9}$/.test(value)) return fallback;
  const number = Number(value);
  return number >= 1 && number <= max ? number : fallback;
}

/** Reads the list state from a URL; anything malformed falls back to its default. */
export function parseListParams(search: URLSearchParams | string): ListParams {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search;
  return {
    page: positiveInteger(params.get('page'), 1, MAX_PAGE),
    pageSize: positiveInteger(
      params.get('pageSize'),
      DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE,
    ),
    q: (params.get('q') ?? '').trim().slice(0, MAX_SEARCH_LENGTH),
    categoryCode: (params.get('categoryCode') ?? '').trim().toUpperCase(),
    subCategoryCode: (params.get('subCategoryCode') ?? '').trim().toUpperCase(),
  };
}

/** The part of the list state worth keeping in the address bar (no defaults). */
export function toUrlSearch(params: ListParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.categoryCode) search.set('categoryCode', params.categoryCode);
  if (params.subCategoryCode) {
    search.set('subCategoryCode', params.subCategoryCode);
  }
  if (params.page !== 1) search.set('page', String(params.page));
  if (params.pageSize !== DEFAULT_PAGE_SIZE) {
    search.set('pageSize', String(params.pageSize));
  }
  return search.toString();
}

/** The query string sent to GET /products: always paged, filters only when set. */
export function buildListQuery(params: ListParams): string {
  const search = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.q.trim()) search.set('q', params.q.trim());
  if (params.categoryCode) search.set('categoryCode', params.categoryCode);
  if (params.subCategoryCode) {
    search.set('subCategoryCode', params.subCategoryCode);
  }
  return search.toString();
}

export function listProducts(params: ListParams, signal?: AbortSignal) {
  return apiRequest<ProductPage>(`/products?${buildListQuery(params)}`, {
    signal,
  });
}

export function getProduct(id: string | number, signal?: AbortSignal) {
  return apiRequest<Product>(`/products/${encodeURIComponent(String(id))}`, {
    signal,
  });
}

/** Asks the API for a single UPC; it never downloads the whole catalog. */
export function findProductsByUpc(upcCode: string, signal?: AbortSignal) {
  return apiRequest<ProductPage>(
    `/products?${new URLSearchParams({ upcCode, pageSize: '1' }).toString()}`,
    { signal },
  );
}

export function createProduct(input: ProductInput) {
  return apiRequest<Product>('/products', { method: 'POST', body: input });
}

export function updateProduct(id: string | number, input: ProductInput) {
  return apiRequest<Product>(`/products/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    body: input,
  });
}

export function deleteProduct(id: string | number) {
  return apiRequest(`/products/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
  });
}

export function listCategories(signal?: AbortSignal) {
  return apiRequest<Category[]>('/categories', { signal });
}

export function listSubCategories(categoryCode: string, signal?: AbortSignal) {
  return apiRequest<SubCategory[]>(
    `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
    { signal },
  );
}
