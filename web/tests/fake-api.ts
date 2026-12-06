/**
 * An in-memory stand-in for the API, so the real pages and the real HTTP
 * client run unchanged in component tests. It mirrors the contract of the
 * products and categories endpoints (D-42..D-46).
 */
import type { Product } from '@/lib/products-api';

export const ADMIN = { email: 'admin@prueba.local', role: 'admin' } as const;
export const MANAGER = {
  email: 'manager@prueba.local',
  role: 'manager',
} as const;

export const CATEGORIES = [
  { code: 'BEB', subs: ['BEB-AGU'] },
  { code: 'LAC', subs: ['LAC-LEC', 'LAC-YOG'] },
];

export function makeProduct(id: number, overrides: Partial<Product> = {}) {
  const lac = id <= 25;
  const sub = lac ? (id % 2 ? 'LAC-LEC' : 'LAC-YOG') : 'BEB-AGU';
  return {
    id,
    sourceId: id,
    upcCode: String(100000000000 + id),
    upcDescription: `${lac ? 'Leche' : 'Agua'} número ${id}`,
    categoryCode: lac ? 'LAC' : 'BEB',
    subCategoryCode: sub,
    dateAdded: '2026-01-15T14:30:00Z',
    addedBy: 'carga',
    updatedDate: '2026-02-01T08:05:00Z',
    modifiedBy: 'carga',
    ...overrides,
  } satisfies Product;
}

export interface FakeOptions {
  session?: { email: string; role: 'admin' | 'manager' } | null;
  products?: Product[];
  /** Status to answer to the next write, to test the API's refusals. */
  writeFailure?: { status: number; message: string };
}

interface Held {
  url: string;
  release: () => void;
}

export function installFakeApi(options: FakeOptions = {}) {
  const state = {
    session: options.session === undefined ? ADMIN : options.session,
    products:
      options.products?.map((product) => ({ ...product })) ??
      Array.from({ length: 45 }, (_, i) => makeProduct(i + 1)),
    writeFailure: options.writeFailure,
    failList: false,
    hold: undefined as ((url: string) => boolean) | undefined,
    held: [] as Held[],
    nextId: 1000,
  };

  // jsdom has no Response, so the fake answers with just what the client reads.
  const reply = (status: number, body?: unknown) =>
    ({
      ok: status >= 200 && status < 300,
      status,
      text: () =>
        Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
    }) as unknown as Response;
  const error = (status: number, message: string) =>
    reply(status, { statusCode: status, message });

  function route(url: string, init?: RequestInit): Response {
    const method = (init?.method ?? 'GET').toUpperCase();
    const { pathname, searchParams } = new URL(url, 'http://fake');
    const path = pathname.replace(/^\/api/, '');

    if (path === '/auth/me') {
      return state.session
        ? reply(200, state.session)
        : error(401, 'No autenticado');
    }
    if (path === '/auth/logout') return reply(204);
    if (!state.session) return error(401, 'No autenticado');

    if (path === '/categories') {
      return reply(
        200,
        CATEGORIES.map(({ code }) => ({ code })),
      );
    }
    const subs = /^\/categories\/([^/]+)\/subcategories$/.exec(path);
    if (subs) {
      const category = CATEGORIES.find((c) => c.code === subs[1]);
      if (!category) return error(404, `La categoría ${subs[1]} no existe`);
      return reply(
        200,
        category.subs.map((code) => ({ code, categoryCode: category.code })),
      );
    }

    if (path === '/products' && method === 'GET') {
      if (state.failList) return error(500, 'Error interno del servidor');
      const q = (searchParams.get('q') ?? '').toLowerCase();
      const category = searchParams.get('categoryCode');
      const sub = searchParams.get('subCategoryCode');
      const upc = searchParams.get('upcCode');
      const page = Number(searchParams.get('page') ?? 1);
      const pageSize = Number(searchParams.get('pageSize') ?? 20);
      const found = state.products
        .filter(
          (p) =>
            (!q ||
              p.upcDescription.toLowerCase().includes(q) ||
              p.upcCode.includes(q)) &&
            (!category || p.categoryCode === category) &&
            (!sub || p.subCategoryCode === sub) &&
            (!upc || p.upcCode === upc),
        )
        .sort((a, b) => b.id - a.id);
      return reply(200, {
        items: found.slice((page - 1) * pageSize, page * pageSize),
        total: found.length,
        page,
        pageSize,
      });
    }

    const one = /^\/products\/(\d+)$/.exec(path);
    if (one && method === 'GET') {
      const product = state.products.find((p) => p.id === Number(one[1]));
      return product
        ? reply(200, product)
        : error(404, `El producto ${one[1]} no existe`);
    }

    if (['POST', 'PUT', 'DELETE'].includes(method)) {
      if (state.writeFailure) {
        return error(state.writeFailure.status, state.writeFailure.message);
      }
      if (state.session.role !== 'admin') {
        return error(403, 'No tienes permisos para esta acción');
      }
      const body = init?.body
        ? (JSON.parse(String(init.body)) as Record<string, string>)
        : {};
      if (method === 'POST' && path === '/products') {
        if (state.products.some((p) => p.upcCode === body.upcCode)) {
          return error(409, `El código UPC ${body.upcCode} ya existe`);
        }
        const created = makeProduct(state.nextId++, {
          ...body,
          addedBy: state.session.email,
          modifiedBy: state.session.email,
        });
        state.products.push(created);
        return reply(201, created);
      }
      if (one && method === 'PUT') {
        const index = state.products.findIndex((p) => p.id === Number(one[1]));
        if (index < 0) return error(404, `El producto ${one[1]} no existe`);
        if (
          state.products.some(
            (p) => p.upcCode === body.upcCode && p.id !== Number(one[1]),
          )
        ) {
          return error(409, `El código UPC ${body.upcCode} ya existe`);
        }
        state.products[index] = {
          ...state.products[index],
          ...body,
          modifiedBy: state.session.email,
        };
        return reply(200, state.products[index]);
      }
      if (one && method === 'DELETE') {
        const index = state.products.findIndex((p) => p.id === Number(one[1]));
        if (index < 0) return error(404, `El producto ${one[1]} no existe`);
        state.products.splice(index, 1);
        return reply(204);
      }
    }
    return error(404, 'Not Found');
  }

  const fetchMock = jest.fn((url: string, init?: RequestInit) => {
    const signal = init?.signal;
    return new Promise<Response>((resolve, reject) => {
      const abort = () =>
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      if (signal?.aborted) return abort();
      signal?.addEventListener('abort', abort);
      const answer = () => resolve(route(url, init));
      if (state.hold?.(url)) {
        state.held.push({ url, release: answer });
      } else {
        answer();
      }
    });
  });
  global.fetch = fetchMock as unknown as typeof fetch;

  return {
    state,
    fetchMock,
    /** Requests made to the API, as `METHOD url`. */
    calls: () =>
      fetchMock.mock.calls.map(
        ([url, init]) => `${(init?.method ?? 'GET').toUpperCase()} ${url}`,
      ),
    callsTo: (needle: string) =>
      fetchMock.mock.calls.filter(([url]) => url.includes(needle)),
  };
}
