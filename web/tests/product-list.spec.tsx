/** @jest-environment jsdom */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import ProductsPage from '@/app/products/page';
import { SessionProvider } from '@/lib/session';
import {
  ADMIN,
  installFakeApi,
  MANAGER,
  makeProduct,
  type FakeOptions,
} from './fake-api';

const replace = jest.fn();
let search = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(search),
}));

function renderList(options: FakeOptions = {}, query = '') {
  search = query;
  const api = installFakeApi(options);
  render(
    <SessionProvider>
      <ProductsPage />
    </SessionProvider>,
  );
  return api;
}

const rows = () => screen.getAllByRole('row').slice(1);
const productCalls = (api: ReturnType<typeof installFakeApi>) =>
  api.calls().filter((call) => call.startsWith('GET /api/products?'));

beforeEach(() => {
  replace.mockReset();
  window.history.replaceState(null, '', '/products');
});

describe('product list', () => {
  it('shows the first page with the total and the pagination controls', async () => {
    renderList();

    expect(
      await screen.findByText(/45 productos · Página 1 de 3/),
    ).toBeTruthy();
    expect(rows()).toHaveLength(20);
    expect(
      screen.getAllByRole('columnheader').map((cell) => cell.textContent),
    ).toEqual([
      'Descripción',
      'UPC',
      'Categoría',
      'Subcategoría',
      'Alta',
      'Modificación',
      'Acciones',
    ]);
  });

  it('moves between pages and disables the controls at the ends', async () => {
    const api = renderList();
    await screen.findByText(/Página 1 de 3/);

    const button = (name: string) =>
      screen.getByRole('button', { name }) as HTMLButtonElement;
    expect(button('Primera').disabled).toBe(true);
    expect(button('Anterior').disabled).toBe(true);

    fireEvent.click(button('Siguiente'));
    await screen.findByText(/Página 2 de 3/);
    expect(productCalls(api).at(-1)).toContain('page=2');

    fireEvent.click(button('Última'));
    await screen.findByText(/Página 3 de 3/);
    expect(rows()).toHaveLength(5);
    expect(button('Siguiente').disabled).toBe(true);
    expect(button('Última').disabled).toBe(true);

    fireEvent.click(button('Anterior'));
    await screen.findByText(/Página 2 de 3/);
  });

  it('searches from the first page and updates the total', async () => {
    const api = renderList();
    await screen.findByText(/Página 1 de 3/);
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByText(/Página 2 de 3/);

    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'agua' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    await screen.findByText(/20 productos · Página 1 de 1/);
    expect(productCalls(api).at(-1)).toContain('q=agua');
    expect(productCalls(api).at(-1)).toContain('page=1');
  });

  it('offers only the subcategories of the chosen category and filters the table', async () => {
    const api = renderList();
    await screen.findByText(/Página 1 de 3/);
    const sub = screen.getByLabelText('Subcategoría') as HTMLSelectElement;
    expect(sub.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'LAC' },
    });
    await screen.findByText(/25 productos/);
    await waitFor(() => expect(sub.disabled).toBe(false));
    expect(
      within(sub)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Todas', 'LAC-LEC', 'LAC-YOG']);

    fireEvent.change(sub, { target: { value: 'LAC-YOG' } });
    await screen.findByText(/12 productos/);
    expect(productCalls(api).at(-1)).toContain('subCategoryCode=LAC-YOG');
  });

  it('clears the subcategory when the category changes', async () => {
    const api = renderList();
    await screen.findByText(/Página 1 de 3/);
    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'LAC' },
    });
    await waitFor(() =>
      expect(
        within(screen.getByLabelText('Subcategoría')).getAllByRole('option'),
      ).toHaveLength(3),
    );
    fireEvent.change(screen.getByLabelText('Subcategoría'), {
      target: { value: 'LAC-YOG' },
    });
    await screen.findByText(/12 productos/);

    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'BEB' },
    });

    await screen.findByText(/20 productos/);
    expect(
      (screen.getByLabelText('Subcategoría') as HTMLSelectElement).value,
    ).toBe('');
    expect(productCalls(api).at(-1)).not.toContain('subCategoryCode');
  });

  it('says so instead of showing an empty table', async () => {
    renderList();
    await screen.findByText(/Página 1 de 3/);
    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'zzzz' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(
      await screen.findByText('No se encontraron productos.'),
    ).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('writes the dates in UTC with the label', async () => {
    renderList();
    await screen.findByText(/Página 1 de 3/);
    const cells = within(rows()[0]).getAllByRole('cell');
    expect(cells[4].textContent).toBe('2026-01-15 14:30 UTC');
    expect(cells[5].textContent).toBe('2026-02-01 08:05 UTC');
  });

  it('shows that it is loading until the API answers', async () => {
    const api = installFakeApi();
    api.state.hold = (url) => url.includes('/products?');
    search = '';
    render(
      <SessionProvider>
        <ProductsPage />
      </SessionProvider>,
    );
    expect(await screen.findByText('Cargando productos…')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();

    await act(async () => api.state.held.forEach((h) => h.release()));
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.queryByText('Cargando productos…')).toBeNull();
  });

  it('shows the error with a way to retry', async () => {
    const api = renderList();
    api.state.failList = true;
    fireEvent.change(await screen.findByLabelText('Buscar'), {
      target: { value: 'a' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Error interno del servidor');

    api.state.failList = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores a late answer to a request that is no longer wanted', async () => {
    const api = renderList();
    await screen.findByText(/Página 1 de 3/);

    // The next request (search "agua") is held; then the user searches "leche".
    api.state.hold = (url) => url.includes('q=agua');
    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'agua' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(api.state.held).toHaveLength(1));

    api.state.hold = undefined;
    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'leche' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByText(/25 productos · Página 1 de 2/);

    await act(async () => api.state.held[0].release());

    expect(screen.getByText(/25 productos · Página 1 de 2/)).toBeTruthy();
    expect(screen.queryByText(/20 productos/)).toBeNull();
  });

  it('starts from the address bar and keeps it in sync', async () => {
    const api = renderList({}, 'q=leche&page=2');
    await screen.findByText(/25 productos · Página 2 de 2/);
    expect(productCalls(api)[0]).toContain('q=leche');
    expect(productCalls(api)[0]).toContain('page=2');
    expect(window.location.search).toBe('?q=leche&page=2');
  });

  it('shows the notice left by the form once and removes it from the URL', async () => {
    renderList({}, 'notice=created');
    expect(
      (await screen.findByText('Producto creado')).getAttribute('role'),
    ).toBe('status');
    expect(window.location.search).toBe('');
  });
});

describe('actions by role', () => {
  it('shows an admin «Nuevo producto» and «Editar»', async () => {
    renderList({ session: ADMIN });
    await screen.findByText(/Página 1 de 3/);
    expect(screen.getByRole('button', { name: 'Nuevo producto' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(20);
  });

  it('hides them from a manager, who can still open the detail', async () => {
    renderList({ session: MANAGER });
    await screen.findByText(/Página 1 de 3/);
    expect(screen.queryByRole('button', { name: 'Nuevo producto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
    const link = screen.getAllByRole('link', { name: 'Ver' })[0];
    expect(link.getAttribute('href')).toBe('/products/45');
  });

  it('leads an anonymous visitor to the login', async () => {
    renderList({ session: null });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('uses the same shared header and the logout button', async () => {
    renderList({ session: MANAGER, products: [makeProduct(1)] });
    expect(
      await screen.findByRole('button', { name: 'Cerrar sesión' }),
    ).toBeTruthy();
    expect(screen.getByText(/manager@prueba.local · Gerente/)).toBeTruthy();
  });
});

describe('subcategories while a category loads', () => {
  it('never offers the options of the previous category', async () => {
    const api = renderList();
    await screen.findByText(/Página 1 de 3/);
    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'LAC' },
    });
    await screen.findByRole('option', { name: 'LAC-YOG' });

    api.state.hold = (url) => url.includes('/categories/BEB/subcategories');
    fireEvent.change(screen.getByLabelText('Categoría'), {
      target: { value: 'BEB' },
    });
    await waitFor(() => expect(api.state.held).toHaveLength(1));

    expect(screen.queryByRole('option', { name: 'LAC-YOG' })).toBeNull();
    await act(async () => api.state.held[0].release());
    expect(await screen.findByRole('option', { name: 'BEB-AGU' })).toBeTruthy();
  });
});
