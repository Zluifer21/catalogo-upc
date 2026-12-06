/** @jest-environment jsdom */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import ProductDetailPage from '@/app/products/[id]/page';
import ProductsPage from '@/app/products/page';
import { SessionProvider } from '@/lib/session';
import {
  installFakeApi,
  MANAGER,
  makeProduct,
  type FakeOptions,
} from './fake-api';

const replace = jest.fn();
const push = jest.fn();
let routeId = '45';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push }),
  useParams: () => ({ id: routeId }),
  useSearchParams: () => new URLSearchParams(''),
}));

// jsdom does not implement the modal methods of <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
});

function renderPage(page: React.ReactElement, options: FakeOptions = {}) {
  const api = installFakeApi(options);
  render(<SessionProvider>{page}</SessionProvider>);
  return api;
}

const deletes = (api: ReturnType<typeof installFakeApi>) =>
  api.calls().filter((call) => call.startsWith('DELETE'));
const openDialog = () => screen.queryByRole('dialog');

beforeEach(() => {
  replace.mockReset();
  push.mockReset();
  routeId = '45';
  window.history.replaceState(null, '', '/products');
});

describe('delete from the list', () => {
  async function askToDelete(options: FakeOptions = {}) {
    const api = renderPage(<ProductsPage />, options);
    await screen.findByText(/Página 1 de 3/);
    // The newest product (id 45) is the first row.
    const first = screen.getAllByRole('row')[1];
    fireEvent.click(within(first).getByRole('button', { name: 'Eliminar' }));
    return api;
  }

  it('asks before deleting, names the product and focuses the safe choice', async () => {
    const api = await askToDelete();

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Agua número 45');
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    expect(deletes(api)).toEqual([]);
  });

  it('deletes after confirming and shows «Producto eliminado»', async () => {
    const api = await askToDelete();
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    expect(
      (await screen.findByText('Producto eliminado')).getAttribute('role'),
    ).toBe('status');
    expect(deletes(api)).toEqual(['DELETE /api/products/45']);
    const init = api.fetchMock.mock.calls.find(
      ([, i]) => i?.method === 'DELETE',
    )![1];
    expect(init?.headers).toHaveProperty('X-Requested-With', 'fetch');
    await screen.findByText(/44 productos/);
    expect(screen.queryByText('Agua número 45')).toBeNull();
    expect(openDialog()).toBeNull();
  });

  it('sends nothing and keeps the product when cancelled', async () => {
    const api = await askToDelete();
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(openDialog()).toBeNull();
    expect(deletes(api)).toEqual([]);
    expect(screen.getByText('Agua número 45')).toBeTruthy();
    expect(screen.queryByText('Producto eliminado')).toBeNull();
  });

  it('closes with Escape without deleting', async () => {
    const api = await askToDelete();
    const dialog = await screen.findByRole('dialog');

    fireEvent(dialog, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(openDialog()).toBeNull());
    expect(deletes(api)).toEqual([]);
    expect(screen.getByText('Agua número 45')).toBeTruthy();
  });

  it('disables the buttons while the API has not answered', async () => {
    const api = await askToDelete();
    api.state.hold = (url) => url === '/api/products/45';
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    const busy = (await within(dialog).findByRole('button', {
      name: 'Eliminando…',
    })) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    expect(
      (
        within(dialog).getByRole('button', {
          name: 'Cancelar',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(busy);
    await act(async () => api.state.held.forEach((h) => h.release()));
    await waitFor(() => expect(openDialog()).toBeNull());
    expect(deletes(api)).toHaveLength(1);
  });

  it('says the product no longer exists on a 404 and refreshes the list', async () => {
    const api = await askToDelete();
    const listsBefore = api.callsTo('/products?').length;
    api.state.writeFailure = {
      status: 404,
      message: 'El producto 45 no existe',
    };
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    expect(await screen.findByText('El producto ya no existe')).toBeTruthy();
    expect(openDialog()).toBeNull();
    await waitFor(() =>
      expect(api.callsTo('/products?').length).toBeGreaterThan(listsBefore),
    );
  });

  it('keeps the dialog open with the API message on a 403', async () => {
    const api = await askToDelete();
    api.state.writeFailure = {
      status: 403,
      message: 'No tienes permisos para esta acción',
    };
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'No tienes permisos para esta acción',
    );
    expect(openDialog()).not.toBeNull();
    expect(screen.queryByText('Producto eliminado')).toBeNull();
  });

  it('does not offer deletion to a manager', async () => {
    renderPage(<ProductsPage />, { session: MANAGER });
    await screen.findByText(/Página 1 de 3/);
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
  });
});

describe('product detail', () => {
  const products = [
    makeProduct(45, {
      upcCode: '010433218194',
      upcDescription: 'Leche entera 1L',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      addedBy: 'dhernandez',
      modifiedBy: 'jlopez',
    }),
  ];

  it('shows all the information of the product', async () => {
    renderPage(<ProductDetailPage />, { products });
    await screen.findByText('010433218194');
    const text = document.body.textContent ?? '';
    for (const expected of [
      'Leche entera 1L',
      'LAC-LEC',
      '2026-01-15 14:30 UTC',
      'dhernandez',
      '2026-02-01 08:05 UTC',
      'jlopez',
    ]) {
      expect(text).toContain(expected);
    }
  });

  it('says the product does not exist and offers to go back', async () => {
    routeId = '999';
    renderPage(<ProductDetailPage />, { products });
    expect(await screen.findByText('El producto no existe')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Volver al listado' })
        .getAttribute('href'),
    ).toBe('/products');
  });

  it('shows «Editar» and «Eliminar» to an admin', async () => {
    renderPage(<ProductDetailPage />, { products });
    await screen.findByText('010433218194');
    expect(
      screen.getByRole('link', { name: 'Editar' }).getAttribute('href'),
    ).toBe('/products/45/edit');
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeTruthy();
  });

  it('shows neither to a manager, who can still read it', async () => {
    renderPage(<ProductDetailPage />, { products, session: MANAGER });
    await screen.findByText('010433218194');
    expect(screen.queryByRole('link', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
  });

  it('deletes after confirming and goes back to the list with the notice', async () => {
    const api = renderPage(<ProductDetailPage />, { products });
    await screen.findByText('010433218194');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/products?notice=deleted'),
    );
    expect(deletes(api)).toEqual(['DELETE /api/products/45']);
  });

  it('does not delete when cancelled', async () => {
    const api = renderPage(<ProductDetailPage />, { products });
    await screen.findByText('010433218194');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Cancelar',
      }),
    );
    expect(openDialog()).toBeNull();
    expect(deletes(api)).toEqual([]);
    expect(push).not.toHaveBeenCalled();
  });

  it('leads to the list with a notice when it was already deleted', async () => {
    const api = renderPage(<ProductDetailPage />, { products });
    await screen.findByText('010433218194');
    api.state.writeFailure = {
      status: 404,
      message: 'El producto 45 no existe',
    };
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Eliminar',
      }),
    );
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/products?notice=gone'),
    );
  });
});
