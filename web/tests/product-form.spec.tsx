/** @jest-environment jsdom */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import EditProductPage from '@/app/products/[id]/edit/page';
import NewProductPage from '@/app/products/new/page';
import { SessionProvider } from '@/lib/session';
import {
  installFakeApi,
  MANAGER,
  makeProduct,
  type FakeOptions,
} from './fake-api';

const replace = jest.fn();
const push = jest.fn();
let routeId = '7';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push }),
  useParams: () => ({ id: routeId }),
}));

function renderPage(page: React.ReactElement, options: FakeOptions = {}) {
  const api = installFakeApi(options);
  render(<SessionProvider>{page}</SessionProvider>);
  return api;
}

const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const save = () =>
  fireEvent.click(screen.getByRole('button', { name: /Guardar|Guardando/ }));
const writes = (api: ReturnType<typeof installFakeApi>) =>
  api.calls().filter((call) => !call.startsWith('GET'));

async function fillValid() {
  await screen.findByRole('option', { name: 'LAC' });
  type('Código UPC', '012345678905');
  type('Descripción', 'Producto nuevo');
  type('Categoría', 'LAC');
  await screen.findByRole('option', { name: 'LAC-LEC' });
  type('Subcategoría', 'LAC-LEC');
}

beforeEach(() => {
  replace.mockReset();
  push.mockReset();
  routeId = '7';
});

describe('new product form', () => {
  it('does not send anything and flags every missing field', async () => {
    const api = renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });

    save();

    expect(await screen.findByText('El UPC es obligatorio.')).toBeTruthy();
    expect(screen.getByText('La descripción es obligatoria.')).toBeTruthy();
    expect(screen.getByText('La categoría es obligatoria.')).toBeTruthy();
    expect(screen.getByText('La subcategoría es obligatoria.')).toBeTruthy();
    expect(writes(api)).toEqual([]);
  });

  it('links each invalid field to its message', async () => {
    renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });
    save();
    await screen.findByText('El UPC es obligatorio.');

    const upc = field('Código UPC');
    expect(upc.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(
      upc.getAttribute('aria-describedby')!,
    );
    expect(message?.textContent).toBe('El UPC es obligatorio.');
  });

  it('asks for exactly 12 digits', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();
    type('Código UPC', '4.24E+11');
    save();
    expect(
      await screen.findByText('El UPC debe tener exactamente 12 dígitos.'),
    ).toBeTruthy();
    expect(writes(api)).toEqual([]);
  });

  it('refuses a blank description and one over 200 characters', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();
    type('Descripción', '   ');
    save();
    expect(
      await screen.findByText('La descripción es obligatoria.'),
    ).toBeTruthy();

    type('Descripción', 'a'.repeat(201));
    save();
    expect(
      await screen.findByText(/no puede superar 200 caracteres/),
    ).toBeTruthy();
    expect(writes(api)).toEqual([]);
  });

  it('offers only the subcategories of the chosen category and clears the previous choice', async () => {
    renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });
    const sub = field('Subcategoría') as HTMLSelectElement;
    expect(sub.disabled).toBe(true);

    type('Categoría', 'LAC');
    await screen.findByRole('option', { name: 'LAC-YOG' });
    expect(
      within(sub)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Selecciona una subcategoría', 'LAC-LEC', 'LAC-YOG']);
    type('Subcategoría', 'LAC-YOG');
    expect(sub.value).toBe('LAC-YOG');

    type('Categoría', 'BEB');
    expect(sub.value).toBe('');
    await screen.findByRole('option', { name: 'BEB-AGU' });
    expect(screen.queryByRole('option', { name: 'LAC-YOG' })).toBeNull();
  });

  it('only offers categories that exist in the catalog', async () => {
    renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });
    expect(
      within(field('Categoría'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Selecciona una categoría', 'BEB', 'LAC']);
  });

  it('warns about an existing UPC asking the API for that code only', async () => {
    const api = renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });

    type('Código UPC', '100000000003');

    expect(
      await screen.findByText('Este código UPC ya existe en otro producto.'),
    ).toBeTruthy();
    const lookups = api.callsTo('upcCode=');
    expect(lookups).toHaveLength(1);
    expect(lookups[0][0]).toContain('upcCode=100000000003');
    expect(lookups[0][0]).toContain('pageSize=1');
    // It never downloads the list to compare in the browser.
    expect(api.callsTo('/products?page=')).toHaveLength(0);
  });

  it('does not warn about a UPC that is free or still incomplete', async () => {
    const api = renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });

    type('Código UPC', '1000000');
    type('Código UPC', '999999999999');
    await waitFor(() => expect(api.callsTo('upcCode=')).toHaveLength(1));
    expect(screen.queryByText(/ya existe/)).toBeNull();
  });

  it('creates the product, sends only the four fields and returns to the list', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();

    save();

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/products?notice=created'),
    );
    const [, init] = api.fetchMock.mock.calls.find(
      ([url, i]) => url === '/api/products' && i?.method === 'POST',
    )!;
    expect(init?.headers).toHaveProperty('X-Requested-With', 'fetch');
    expect(JSON.parse(String(init?.body))).toEqual({
      upcCode: '012345678905',
      upcDescription: 'Producto nuevo',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
  });

  it('disables the button while the API has not answered', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();
    api.state.hold = (url) => url === '/api/products';

    save();

    const button = (await screen.findByRole('button', {
      name: 'Guardando…',
    })) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    await act(async () => api.state.held.forEach((h) => h.release()));
    expect(writes(api)).toHaveLength(1);
  });

  it('keeps what was typed and flags the UPC when the API answers 409', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();
    api.state.writeFailure = {
      status: 409,
      message: 'El código UPC 012345678905 ya existe',
    };

    save();

    expect(await screen.findByText('Este código UPC ya existe.')).toBeTruthy();
    expect((field('Código UPC') as HTMLInputElement).value).toBe(
      '012345678905',
    );
    expect((field('Descripción') as HTMLInputElement).value).toBe(
      'Producto nuevo',
    );
    expect((field('Subcategoría') as HTMLSelectElement).value).toBe('LAC-LEC');
    expect(push).not.toHaveBeenCalled();
    expect(
      (screen.getByRole('button', { name: 'Guardar' }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it('shows the message of a 400 and keeps what was typed', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();
    api.state.writeFailure = {
      status: 400,
      message: 'La subcategoría LAC-LEC no pertenece a la categoría LAC',
    };

    save();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'no pertenece a la categoría',
    );
    expect((field('Descripción') as HTMLInputElement).value).toBe(
      'Producto nuevo',
    );
  });

  it('shows the permission message when the API answers 403', async () => {
    const api = renderPage(<NewProductPage />);
    await fillValid();
    api.state.writeFailure = {
      status: 403,
      message: 'No tienes permisos para esta acción',
    };

    save();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'No tienes permisos para esta acción',
    );
  });

  it('sends a manager who opens it by hand to the list', async () => {
    const api = renderPage(<NewProductPage />, { session: MANAGER });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/products'));
    expect(screen.queryByLabelText('Código UPC')).toBeNull();
    expect(api.callsTo('/categories')).toHaveLength(0);
  });

  it('sends an anonymous visitor to the login', async () => {
    renderPage(<NewProductPage />, { session: null });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
  });
});

describe('edit product form', () => {
  const products = [
    makeProduct(7, {
      upcCode: '010433218194',
      upcDescription: 'Leche entera',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      addedBy: 'dhernandez',
      modifiedBy: 'jlopez',
    }),
    makeProduct(8),
  ];

  it('loads the product into the form', async () => {
    renderPage(<EditProductPage />, { products });
    await waitFor(() =>
      expect((field('Código UPC') as HTMLInputElement).value).toBe(
        '010433218194',
      ),
    );
    expect((field('Descripción') as HTMLInputElement).value).toBe(
      'Leche entera',
    );
    expect((field('Categoría') as HTMLSelectElement).value).toBe('LAC');
    await screen.findByRole('option', { name: 'LAC-YOG' });
    expect((field('Subcategoría') as HTMLSelectElement).value).toBe('LAC-LEC');
  });

  it('shows the audit data as read-only text and does not send it', async () => {
    const api = renderPage(<EditProductPage />, { products });
    const audit = await screen.findByText('Dado de alta por');
    expect(audit.nextElementSibling?.textContent).toBe('dhernandez');
    expect(screen.getByText('2026-01-15 14:30 UTC')).toBeTruthy();
    expect(screen.getByText('jlopez')).toBeTruthy();
    expect(screen.queryByLabelText('Modificado por')).toBeNull();

    await screen.findByRole('option', { name: 'LAC-YOG' });
    type('Descripción', 'Leche editada');
    save();

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/products?notice=updated'),
    );
    const [, init] = api.fetchMock.mock.calls.find(
      ([url, i]) => url === '/api/products/7' && i?.method === 'PUT',
    )!;
    expect(Object.keys(JSON.parse(String(init?.body))).sort()).toEqual([
      'categoryCode',
      'subCategoryCode',
      'upcCode',
      'upcDescription',
    ]);
  });

  it('does not warn that the own UPC already exists', async () => {
    const api = renderPage(<EditProductPage />, { products });
    await waitFor(() => expect(api.callsTo('upcCode=')).toHaveLength(1));
    await screen.findByRole('option', { name: 'LAC-YOG' });
    expect(screen.queryByText(/ya existe/)).toBeNull();
  });

  it('says so when the product does not exist', async () => {
    routeId = '999';
    renderPage(<EditProductPage />, { products });
    expect(await screen.findByText('El producto no existe')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Volver al listado' })
        .getAttribute('href'),
    ).toBe('/products');
  });

  it('flags the UPC of another product on a 409 and keeps the values', async () => {
    renderPage(<EditProductPage />, { products });
    await screen.findByRole('option', { name: 'LAC-YOG' });
    type('Código UPC', makeProduct(8).upcCode);
    save();
    expect(await screen.findByText('Este código UPC ya existe.')).toBeTruthy();
    expect((field('Código UPC') as HTMLInputElement).value).toBe(
      makeProduct(8).upcCode,
    );
  });
});

describe('subcategories while a category loads', () => {
  it('never offers the options of the previous category', async () => {
    const api = renderPage(<NewProductPage />);
    await screen.findByRole('option', { name: 'LAC' });
    type('Categoría', 'LAC');
    await screen.findByRole('option', { name: 'LAC-YOG' });

    api.state.hold = (url) => url.includes('/categories/BEB/subcategories');
    type('Categoría', 'BEB');
    await waitFor(() => expect(api.state.held).toHaveLength(1));

    expect(screen.queryByRole('option', { name: 'LAC-YOG' })).toBeNull();
    await act(async () => api.state.held[0].release());
    expect(await screen.findByRole('option', { name: 'BEB-AGU' })).toBeTruthy();
  });
});
