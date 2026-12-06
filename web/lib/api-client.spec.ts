import {
  apiRequest,
  ApiError,
  NETWORK_ERROR_MESSAGE,
  setUnauthorizedHandler,
} from './api-client';

function respond(status: number, body?: unknown) {
  return Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
}

describe('apiRequest', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setUnauthorizedHandler(undefined);
  });

  it('prefixes the path with /api and sends the cookie', async () => {
    fetchMock.mockReturnValue(respond(200, { email: 'a@b.c' }));
    await apiRequest('/auth/me');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/me');
    expect(init.credentials).toBe('same-origin');
  });

  it('does not add X-Requested-With to queries', async () => {
    fetchMock.mockReturnValue(respond(200, {}));
    await apiRequest('/auth/me');
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).not.toHaveProperty('X-Requested-With');
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'adds X-Requested-With to %s',
    async (method) => {
      fetchMock.mockReturnValue(respond(204));
      await apiRequest('/x', { method });
      const init = fetchMock.mock.calls[0][1] as RequestInit;
      expect(init.headers).toHaveProperty('X-Requested-With', 'fetch');
    },
  );

  it('sends a JSON body with its content type', async () => {
    fetchMock.mockReturnValue(respond(200, {}));
    await apiRequest('/auth/login', { method: 'POST', body: { a: 1 } });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toHaveProperty('Content-Type', 'application/json');
  });

  it('returns undefined for 204', async () => {
    fetchMock.mockReturnValue(respond(204));
    await expect(apiRequest('/x', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('turns an error response into ApiError with the API message', async () => {
    fetchMock.mockReturnValue(
      respond(401, { message: 'Credenciales inválidas' }),
    );
    await expect(apiRequest('/auth/login', { method: 'POST' })).rejects.toEqual(
      expect.objectContaining({
        status: 401,
        message: 'Credenciales inválidas',
      }),
    );
  });

  it('uses the first message of a validation error', async () => {
    fetchMock.mockReturnValue(
      respond(400, { message: ['primero', 'segundo'] }),
    );
    await expect(apiRequest('/x')).rejects.toThrow('primero');
  });

  it('falls back to the status when the body has no message', async () => {
    fetchMock.mockReturnValue(respond(500));
    await expect(apiRequest('/x')).rejects.toThrow('Error 500');
  });

  it('reports a network failure as status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const error = await apiRequest('/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      message: NETWORK_ERROR_MESSAGE,
    });
  });

  it('calls the unauthorized handler on a 401', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockReturnValue(respond(401, { message: 'No autenticado' }));
    await apiRequest('/auth/me').catch(() => undefined);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not treat a failed login as an expired session', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockReturnValue(
      respond(401, { message: 'Credenciales inválidas' }),
    );
    await apiRequest('/auth/login', { method: 'POST' }).catch(() => undefined);
    expect(handler).not.toHaveBeenCalled();
  });

  it('does not call the handler for other errors', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockReturnValue(respond(403, { message: 'x' }));
    await apiRequest('/x', { method: 'POST' }).catch(() => undefined);
    expect(handler).not.toHaveBeenCalled();
  });
});
