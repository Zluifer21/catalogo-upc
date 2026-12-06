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
let routeId = '7';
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

const formScope = () => {
  const dialog = screen.queryByRole('dialog');
  return dialog ? within(dialog) : screen;
};
const field = (label: string) => formScope().getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const save = () =>
  fireEvent.click(
    formScope().getByRole('button', { name: /Guardar|Guardando/ }),
  );
const writes = (api: ReturnType<typeof installFakeApi>) =>
  api.calls().filter((call) => !call.startsWith('GET'));

async function openCreateModal(options: FakeOptions = {}) {
  const api = renderPage(<ProductsPage />, options);
  const openButton = await screen.findByRole('button', {
    name: 'Nuevo producto',
  });
  fireEvent.click(openButton);
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('option', { name: 'LAC' });
  return { api, dialog };
}

async function fillValid() {
  await formScope().findByRole('option', { name: 'LAC' });
  type('Código UPC', '012345678905');
  type('Descripción', 'Producto nuevo');
  type('Categoría', 'LAC');
  await formScope().findByRole('option', { name: 'LAC-LEC' });
  type('Subcategoría', 'LAC-LEC');
}

beforeEach(() => {
  replace.mockReset();
  push.mockReset();
  routeId = '7';
  window.history.replaceState(null, '', '/products');
});

describe('new product modal', () => {
  it('enforces maxLength 12 on UPC and renders description as a textarea with maxLength 200', async () => {
    await openCreateModal();

    const upc = field('Código UPC') as HTMLInputElement;
    expect(upc.tagName).toBe('INPUT');
    expect(upc.maxLength).toBe(12);

    const description = field('Descripción') as HTMLTextAreaElement;
    expect(description.tagName).toBe('TEXTAREA');
    expect(description.maxLength).toBe(200);
    expect(formScope().getByText('0 / 200')).toBeTruthy();
  });

  it('does not send anything and flags every missing field', async () => {
    const { api } = await openCreateModal();

    save();

    expect(await formScope().findByText('El UPC es obligatorio.')).toBeTruthy();
    expect(
      formScope().getByText('La descripción es obligatoria.'),
    ).toBeTruthy();
    expect(formScope().getByText('La categoría es obligatoria.')).toBeTruthy();
    expect(
      formScope().getByText('La subcategoría es obligatoria.'),
    ).toBeTruthy();
    expect(writes(api)).toEqual([]);
  });

  it('links each invalid field to its message', async () => {
    await openCreateModal();
    save();
    await formScope().findByText('El UPC es obligatorio.');

    const upc = field('Código UPC');
    expect(upc.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(
      upc.getAttribute('aria-describedby')!,
    );
    expect(message?.textContent).toBe('El UPC es obligatorio.');
  });

  it('asks for exactly 12 digits', async () => {
    const { api } = await openCreateModal();
    await fillValid();
    type('Código UPC', '4.24E+11');
    save();
    expect(
      await formScope().findByText('El UPC debe tener exactamente 12 dígitos.'),
    ).toBeTruthy();
    expect(writes(api)).toEqual([]);
  });

  it('refuses a blank description and one over 200 characters', async () => {
    const { api } = await openCreateModal();
    await fillValid();
    type('Descripción', '   ');
    save();
    expect(
      await formScope().findByText('La descripción es obligatoria.'),
    ).toBeTruthy();

    type('Descripción', 'a'.repeat(201));
    save();
    expect(
      await formScope().findByText(/no puede superar 200 caracteres/),
    ).toBeTruthy();
    expect(writes(api)).toEqual([]);
  });

  it('offers only the subcategories of the chosen category and clears the previous choice', async () => {
    await openCreateModal();
    const sub = field('Subcategoría') as HTMLSelectElement;
    expect(sub.disabled).toBe(true);

    type('Categoría', 'LAC');
    await formScope().findByRole('option', { name: 'LAC-YOG' });
    expect(
      within(sub)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Selecciona una subcategoría', 'LAC-LEC', 'LAC-YOG']);
    type('Subcategoría', 'LAC-YOG');
    expect(sub.value).toBe('LAC-YOG');

    type('Categoría', 'BEB');
    expect(sub.value).toBe('');
    await formScope().findByRole('option', { name: 'BEB-AGU' });
    expect(formScope().queryByRole('option', { name: 'LAC-YOG' })).toBeNull();
  });

  it('only offers categories that exist in the catalog', async () => {
    await openCreateModal();
    expect(
      within(field('Categoría'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Selecciona una categoría', 'BEB', 'LAC']);
  });

  it('warns about an existing UPC asking the API for that code only', async () => {
    const { api } = await openCreateModal();

    type('Código UPC', '100000000003');

    expect(
      await formScope().findByText(
        'Este código UPC ya existe en otro producto.',
      ),
    ).toBeTruthy();
    const lookups = api.callsTo('upcCode=');
    expect(lookups).toHaveLength(1);
    expect(lookups[0][0]).toContain('upcCode=100000000003');
    expect(lookups[0][0]).toContain('pageSize=1');
  });

  it('does not warn about a UPC that is free or still incomplete', async () => {
    const { api } = await openCreateModal();

    type('Código UPC', '1000000');
    type('Código UPC', '999999999999');
    await waitFor(() => expect(api.callsTo('upcCode=')).toHaveLength(1));
    expect(formScope().queryByText(/ya existe/)).toBeNull();
  });

  it('creates the product, closes the modal, shows the notice and reloads the list', async () => {
    const { api } = await openCreateModal();
    const listsBefore = api.callsTo('/products?').length;
    await fillValid();

    save();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      (await screen.findByText('Producto creado')).getAttribute('role'),
    ).toBe('status');
    await waitFor(() =>
      expect(api.callsTo('/products?').length).toBeGreaterThan(listsBefore),
    );
    expect(push).not.toHaveBeenCalled();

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

  it('closes on Cancel or Escape and reopens with a clean form', async () => {
    const { dialog } = await openCreateModal();
    type('Código UPC', '123');
    save();
    await formScope().findByText('El UPC debe tener exactamente 12 dígitos.');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo producto' }));
    const reopened = await screen.findByRole('dialog');
    expect(
      (within(reopened).getByLabelText('Código UPC') as HTMLInputElement).value,
    ).toBe('');
    expect(
      within(reopened).queryByText('El UPC debe tener exactamente 12 dígitos.'),
    ).toBeNull();

    fireEvent(reopened, new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('disables the buttons and ignores Escape while the API has not answered', async () => {
    const { api, dialog } = await openCreateModal();
    await fillValid();
    api.state.hold = (url) => url === '/api/products';

    save();

    const button = (await within(dialog).findByRole('button', {
      name: 'Guardando…',
    })) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(
      (
        within(dialog).getByRole('button', {
          name: 'Cancelar',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeNull();

    fireEvent.click(button);
    await act(async () => api.state.held.forEach((h) => h.release()));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(writes(api)).toHaveLength(1);
  });

  it('keeps the modal open and flags the UPC when the API answers 409', async () => {
    const { api } = await openCreateModal();
    await fillValid();
    api.state.writeFailure = {
      status: 409,
      message: 'El código UPC 012345678905 ya existe',
    };

    save();

    expect(
      await formScope().findByText('Este código UPC ya existe.'),
    ).toBeTruthy();
    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect((field('Código UPC') as HTMLInputElement).value).toBe(
      '012345678905',
    );
    expect((field('Descripción') as HTMLTextAreaElement).value).toBe(
      'Producto nuevo',
    );
    expect((field('Subcategoría') as HTMLSelectElement).value).toBe('LAC-LEC');
    expect(
      (
        formScope().getByRole('button', {
          name: 'Guardar',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it('shows the message of a 400 and keeps what was typed', async () => {
    const { api } = await openCreateModal();
    await fillValid();
    api.state.writeFailure = {
      status: 400,
      message: 'La subcategoría LAC-LEC no pertenece a la categoría LAC',
    };

    save();

    expect((await formScope().findByRole('alert')).textContent).toContain(
      'no pertenece a la categoría',
    );
    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect((field('Descripción') as HTMLTextAreaElement).value).toBe(
      'Producto nuevo',
    );
  });

  it('shows the permission message when the API answers 403', async () => {
    const { api } = await openCreateModal();
    await fillValid();
    api.state.writeFailure = {
      status: 403,
      message: 'No tienes permisos para esta acción',
    };

    save();

    expect((await formScope().findByRole('alert')).textContent).toBe(
      'No tienes permisos para esta acción',
    );
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });

  it('does not offer «Nuevo producto» to a manager', async () => {
    renderPage(<ProductsPage />, { session: MANAGER });
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: 'Nuevo producto' })).toBeNull();
  });
});

describe('edit product modal', () => {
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

  async function openEditModalFromList(options: FakeOptions = {}) {
    const api = renderPage(<ProductsPage />, { products, ...options });
    await screen.findByText('Leche entera');
    const row = screen.getByText('Leche entera').closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog');
    return { api, dialog };
  }

  it('loads the product into the modal with UPC and textarea limits', async () => {
    await openEditModalFromList();
    const upc = (await formScope().findByLabelText(
      'Código UPC',
    )) as HTMLInputElement;
    await waitFor(() => expect(upc.value).toBe('010433218194'));
    expect(upc.maxLength).toBe(12);

    const description = field('Descripción') as HTMLTextAreaElement;
    expect(description.tagName).toBe('TEXTAREA');
    expect(description.maxLength).toBe(200);
    expect(description.value).toBe('Leche entera');

    expect((field('Categoría') as HTMLSelectElement).value).toBe('LAC');
    await formScope().findByRole('option', { name: 'LAC-YOG' });
    expect((field('Subcategoría') as HTMLSelectElement).value).toBe('LAC-LEC');
  });

  it('shows the audit data as read-only text, updates in place and reloads the list', async () => {
    const { api } = await openEditModalFromList();
    const listsBefore = api.callsTo('/products?').length;
    const audit = await formScope().findByText('Dado de alta por');
    expect(audit.nextElementSibling?.textContent).toBe('dhernandez');
    expect(formScope().getByText('2026-01-15 14:30 UTC')).toBeTruthy();
    expect(formScope().getByText('jlopez')).toBeTruthy();
    expect(formScope().queryByLabelText('Modificado por')).toBeNull();

    await formScope().findByRole('option', { name: 'LAC-YOG' });
    type('Descripción', 'Leche editada');
    save();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      (await screen.findByText('Producto actualizado')).getAttribute('role'),
    ).toBe('status');
    await waitFor(() =>
      expect(api.callsTo('/products?').length).toBeGreaterThan(listsBefore),
    );
    expect(push).not.toHaveBeenCalled();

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

  it('edits from the detail screen using the same modal and refreshes the detail', async () => {
    renderPage(<ProductDetailPage />, { products });
    await screen.findByText('010433218194');
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    await formScope().findByRole('option', { name: 'LAC-YOG' });

    type('Descripción', 'Leche desde detalle');
    save();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      (await screen.findByText('Producto actualizado')).getAttribute('role'),
    ).toBe('status');
    expect(
      await screen.findByRole('heading', { name: 'Leche desde detalle' }),
    ).toBeTruthy();
  });

  it('does not warn that the own UPC already exists', async () => {
    const { api } = await openEditModalFromList();
    await waitFor(() => expect(api.callsTo('upcCode=')).toHaveLength(1));
    await formScope().findByRole('option', { name: 'LAC-YOG' });
    expect(formScope().queryByText(/ya existe/)).toBeNull();
  });

  it('says so when the product no longer exists and lets the user close the modal', async () => {
    const api = renderPage(<ProductsPage />, { products });
    await screen.findByText('Leche entera');
    api.state.products = [makeProduct(8)];
    const row = screen.getByText('Leche entera').closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));

    expect(await formScope().findByText('El producto no existe')).toBeTruthy();
    fireEvent.click(formScope().getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('flags the UPC of another product on a 409 and keeps the values', async () => {
    await openEditModalFromList();
    await formScope().findByRole('option', { name: 'LAC-YOG' });
    type('Código UPC', makeProduct(8).upcCode);
    save();
    expect(
      await formScope().findByText('Este código UPC ya existe.'),
    ).toBeTruthy();
    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect((field('Código UPC') as HTMLInputElement).value).toBe(
      makeProduct(8).upcCode,
    );
  });
});

describe('subcategories while a category loads', () => {
  it('never offers the options of the previous category', async () => {
    const { api } = await openCreateModal();
    type('Categoría', 'LAC');
    await formScope().findByRole('option', { name: 'LAC-YOG' });

    api.state.hold = (url) => url.includes('/categories/BEB/subcategories');
    type('Categoría', 'BEB');
    await waitFor(() => expect(api.state.held).toHaveLength(1));

    expect(formScope().queryByRole('option', { name: 'LAC-YOG' })).toBeNull();
    await act(async () => api.state.held[0].release());
    expect(
      await formScope().findByRole('option', { name: 'BEB-AGU' }),
    ).toBeTruthy();
  });
});
