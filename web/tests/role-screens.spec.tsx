/** @jest-environment jsdom */
import { render, screen, waitFor } from '@testing-library/react';
import ProductDetailPage from '@/app/products/[id]/page';
import EditProductPage from '@/app/products/[id]/edit/page';
import NewProductPage from '@/app/products/new/page';
import ProductsPage from '@/app/products/page';
import { SessionProvider } from '@/lib/session';
import { ADMIN, installFakeApi, MANAGER } from './fake-api';

const replace = jest.fn();
const push = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push }),
  useParams: () => ({ id: '45' }),
  useSearchParams: () => new URLSearchParams(''),
}));

type Role = 'admin' | 'manager' | 'anonymous';

const SESSIONS = {
  admin: ADMIN,
  manager: MANAGER,
  anonymous: null,
} as const;

interface Screen {
  name: string;
  element: () => React.ReactElement;
  /** Resolves once the content an allowed user sees is on screen. */
  ready: () => Promise<unknown>;
  /** What each role sees: the controls that must exist and those that must not. */
  sees: { admin: Controls; manager: Controls };
  /** Screens only an administrator may open lead everyone else away. */
  adminOnly: boolean;
}

interface Controls {
  present: string[];
  absent: string[];
}

const link = (name: string) => () => screen.queryAllByRole('link', { name });
const button = (name: string) => () =>
  screen.queryAllByRole('button', { name });
const field = (label: string) => () => screen.queryAllByLabelText(label);

const CONTROLS: Record<string, () => unknown[]> = {
  'link Nuevo producto': link('Nuevo producto'),
  'link Editar': link('Editar'),
  'button Eliminar': button('Eliminar'),
  'link Ver': link('Ver'),
  'link Volver al listado': link('Volver al listado'),
  'field Código UPC': field('Código UPC'),
  'button Guardar': button('Guardar'),
};

const SCREENS: Screen[] = [
  {
    name: 'list /products',
    element: () => <ProductsPage />,
    ready: () => screen.findByRole('table'),
    adminOnly: false,
    sees: {
      admin: {
        present: [
          'link Nuevo producto',
          'link Editar',
          'button Eliminar',
          'link Ver',
        ],
        absent: [],
      },
      manager: {
        present: ['link Ver'],
        absent: ['link Nuevo producto', 'link Editar', 'button Eliminar'],
      },
    },
  },
  {
    name: 'detail /products/:id',
    element: () => <ProductDetailPage />,
    ready: () => screen.findByText('Dado de alta por'),
    adminOnly: false,
    sees: {
      admin: {
        present: ['link Editar', 'button Eliminar', 'link Volver al listado'],
        absent: [],
      },
      manager: {
        present: ['link Volver al listado'],
        absent: ['link Editar', 'button Eliminar'],
      },
    },
  },
  {
    name: 'new /products/new',
    element: () => <NewProductPage />,
    ready: () => screen.findByLabelText('Código UPC'),
    adminOnly: true,
    sees: {
      admin: { present: ['field Código UPC', 'button Guardar'], absent: [] },
      manager: {
        present: [],
        absent: ['field Código UPC', 'button Guardar'],
      },
    },
  },
  {
    name: 'edit /products/:id/edit',
    element: () => <EditProductPage />,
    ready: () => screen.findByLabelText('Código UPC'),
    adminOnly: true,
    sees: {
      admin: { present: ['field Código UPC', 'button Guardar'], absent: [] },
      manager: {
        present: [],
        absent: ['field Código UPC', 'button Guardar'],
      },
    },
  },
];

const CASES = SCREENS.flatMap((screenCase) =>
  (['admin', 'manager', 'anonymous'] as Role[]).map(
    (role) => [screenCase.name, role, screenCase] as const,
  ),
);

beforeEach(() => {
  replace.mockReset();
  push.mockReset();
  window.history.replaceState(null, '', '/products');
});

describe('product screens by role', () => {
  it.each(CASES)('%s as %s', async (_name, role, screenCase) => {
    const api = installFakeApi({ session: SESSIONS[role] });
    render(<SessionProvider>{screenCase.element()}</SessionProvider>);

    if (role === 'anonymous') {
      await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
      expect(
        screen.queryAllByRole('button', { name: 'Cerrar sesión' }),
      ).toEqual([]);
      expect(api.calls().some((call) => call.includes('/products'))).toBe(
        false,
      );
      return;
    }

    if (role === 'manager' && screenCase.adminOnly) {
      // The manager is led to the list and never sees the form.
      await waitFor(() => expect(replace).toHaveBeenCalledWith('/products'));
      expect(api.callsTo('/categories')).toHaveLength(0);
      expect(api.callsTo('/products')).toHaveLength(0);
    } else {
      await screenCase.ready();
      expect(replace).not.toHaveBeenCalled();
      // The header, with «Cerrar sesión», is on every screen a role can open.
      expect(
        screen.getByRole('button', { name: 'Cerrar sesión' }),
      ).toBeTruthy();
    }

    const { present, absent } = screenCase.sees[role];
    for (const control of present)
      expect(CONTROLS[control]().length).toBeGreaterThan(0);
    for (const control of absent) expect(CONTROLS[control]()).toHaveLength(0);

    // A manager never causes a request that could change the catalog.
    if (role === 'manager') {
      expect(api.calls().filter((call) => !call.startsWith('GET'))).toEqual([]);
    }
  });
});
