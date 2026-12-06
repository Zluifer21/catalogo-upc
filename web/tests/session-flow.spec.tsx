/** @jest-environment jsdom */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import LoginPage from '@/app/login/page';
import HomePage from '@/app/page';
import { PageShell } from '@/components/page-shell';
import { apiRequest } from '@/lib/api-client';
import { SessionProvider } from '@/lib/session';

const replace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

const ADMIN = { email: 'admin@prueba.local', role: 'admin' };
const SECRET_TOKEN = 'TOKEN-QUE-NO-DEBE-GUARDARSE';

/** A tiny stand-in for the API, so the real pages and client run unchanged. */
function fakeApi(
  initialSession: typeof ADMIN | null = null,
  options: { failLogout?: boolean } = {},
) {
  let session = initialSession;
  // jsdom has no Response, so the fake answers with just what the client reads.
  const json = (status: number, body?: unknown) =>
    ({
      ok: status >= 200 && status < 300,
      status,
      text: () =>
        Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
    }) as unknown as Response;

  const fetchMock = jest.fn((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url === '/api/auth/me') {
      return Promise.resolve(
        session ? json(200, session) : json(401, { message: 'No autenticado' }),
      );
    }
    if (url === '/api/auth/login' && method === 'POST') {
      const body = JSON.parse(String(init?.body)) as { password: string };
      if (body.password === 'limite') {
        return Promise.resolve(
          json(429, { message: 'Demasiados intentos. Espera un momento.' }),
        );
      }
      if (body.password !== 'Admin123!') {
        return Promise.resolve(
          json(401, { message: 'Credenciales inválidas' }),
        );
      }
      session = ADMIN;
      return Promise.resolve(
        json(200, { accessToken: SECRET_TOKEN, user: ADMIN }),
      );
    }
    if (url === '/api/auth/logout' && method === 'POST') {
      if (options.failLogout) {
        return Promise.resolve(json(500, { message: 'Error interno' }));
      }
      session = null;
      return Promise.resolve(json(204));
    }
    // Any other route behaves as protected.
    return Promise.resolve(
      session ? json(200, {}) : json(401, { message: 'No autenticado' }),
    );
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return { fetchMock, endSession: () => (session = null) };
}

function renderWithSession(page: React.ReactElement) {
  return render(<SessionProvider>{page}</SessionProvider>);
}

function fillAndSubmit(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Correo'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
}

beforeEach(() => {
  replace.mockReset();
  localStorage.clear();
  sessionStorage.clear();
});

describe('login page', () => {
  it('signs in, goes to the app and keeps nothing in browser storage', async () => {
    fakeApi();
    renderWithSession(<LoginPage />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

    fillAndSubmit(ADMIN.email, 'Admin123!');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.body.innerHTML).not.toContain(SECRET_TOKEN);
  });

  it('sends the credentials with the CSRF header', async () => {
    const { fetchMock } = fakeApi();
    renderWithSession(<LoginPage />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    fillAndSubmit('  admin@prueba.local ', 'Admin123!');
    await waitFor(() => expect(replace).toHaveBeenCalled());

    const [, init] = fetchMock.mock.calls.find(
      ([url]) => url === '/api/auth/login',
    )!;
    expect(init?.headers).toHaveProperty('X-Requested-With', 'fetch');
    expect(JSON.parse(String(init?.body))).toEqual({
      // type="email" drops surrounding spaces itself; the API trims as well.
      username: 'admin@prueba.local',
      password: 'Admin123!',
    });
  });

  it('shows the API message for invalid credentials and stays on the login', async () => {
    fakeApi();
    renderWithSession(<LoginPage />);
    fillAndSubmit(ADMIN.email, 'mala');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Credenciales inválidas',
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it('asks the user to wait when the API answers 429', async () => {
    fakeApi();
    renderWithSession(<LoginPage />);
    fillAndSubmit(ADMIN.email, 'limite');

    expect((await screen.findByRole('alert')).textContent).toMatch(/Espera/);
  });

  it('flags empty fields without calling the API', async () => {
    const { fetchMock } = fakeApi();
    renderWithSession(<LoginPage />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByText('Ingresa tu correo.')).toBeTruthy();
    expect(screen.getByText('Ingresa tu contraseña.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1); // only the /auth/me on load
  });

  it('sends a signed-in user to the app', async () => {
    fakeApi(ADMIN);
    renderWithSession(<LoginPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });
});

describe('page shell (guard and header)', () => {
  it('recovers the session after a reload from /auth/me', async () => {
    fakeApi(ADMIN);
    renderWithSession(
      <PageShell>
        <p>contenido</p>
      </PageShell>,
    );

    expect(await screen.findByText(/admin@prueba.local/)).toBeTruthy();
    expect(screen.getByText(/Administrador/)).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('sends an anonymous visitor to the login', async () => {
    fakeApi();
    renderWithSession(
      <PageShell>
        <p>contenido</p>
      </PageShell>,
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
  });

  it('logs out through the API and returns to the login', async () => {
    const { fetchMock } = fakeApi(ADMIN);
    renderWithSession(
      <PageShell>
        <p>contenido</p>
      </PageShell>,
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Cerrar sesión' }),
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    const [, init] = fetchMock.mock.calls.find(
      ([url]) => url === '/api/auth/logout',
    )!;
    expect(init?.method).toBe('POST');
    expect(init?.headers).toHaveProperty('X-Requested-With', 'fetch');
    expect(screen.queryByText(/admin@prueba.local/)).toBeNull();
  });

  it('keeps the session and says so when the API could not close it', async () => {
    fakeApi(ADMIN, { failLogout: true });
    renderWithSession(
      <PageShell>
        <p>contenido</p>
      </PageShell>,
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Cerrar sesión' }),
    );

    expect((await screen.findByRole('alert')).textContent).toMatch(
      /No se pudo cerrar la sesión/,
    );
    expect(screen.getByText(/admin@prueba.local/)).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
    // The button is usable again to retry.
    expect(
      (
        screen.getByRole('button', {
          name: 'Cerrar sesión',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it('returns to the login when the session expires during use', async () => {
    const { endSession } = fakeApi(ADMIN);
    renderWithSession(
      <PageShell>
        <p>contenido</p>
      </PageShell>,
    );
    await screen.findByText(/admin@prueba.local/);

    endSession();
    await act(async () => {
      await apiRequest('/products').catch(() => undefined);
    });

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
  });
});

describe('home page', () => {
  it('leads to the product list', async () => {
    fakeApi(ADMIN);
    renderWithSession(<HomePage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/products'));
  });
});
