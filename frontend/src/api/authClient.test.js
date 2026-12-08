/**
 * Unit tests for Neon Auth token extraction and error normalization.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockClients = new Map();

vi.mock('@neon/auth', () => ({
  createAuthClient: vi.fn(url => mockClients.get(url)),
}));

vi.mock('@neon/auth/vanilla/adapters', () => ({
  BetterAuthVanillaAdapter: vi.fn(options => options),
}));

const { getToken, signInEmail } = await import('./authClient.js');

describe('authClient.getToken', () => {
  beforeEach(() => {
    mockClients.clear();
  });

  it('returns session.token directly when it is already a 3-part JWT', async () => {
    const baseUrl = 'https://auth.example.test/jwt-direct';
    const client = {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { token: 'header.payload.signature' }, user: { id: 'u1' } },
      }),
      token: vi.fn(),
    };
    mockClients.set(baseUrl, client);

    const jwt = await getToken(baseUrl);

    expect(jwt).toBe('header.payload.signature');
    expect(client.token).not.toHaveBeenCalled();
  });

  it('falls back to client.token() when session.token is an opaque session token or malformed', async () => {
    const baseUrl = 'https://auth.example.test/opaque-fallback';
    const client = {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { token: '..' }, user: { id: 'u1' } },
      }),
      token: vi.fn().mockResolvedValue({
        data: { token: 'eddsa.jwt.value' },
      }),
    };
    mockClients.set(baseUrl, client);

    const jwt = await getToken(baseUrl);

    expect(jwt).toBe('eddsa.jwt.value');
    expect(client.token).toHaveBeenCalledTimes(1);
  });

  it('returns null without calling client.token() when no active session exists', async () => {
    const baseUrl = 'https://auth.example.test/no-session';
    const client = {
      getSession: vi.fn().mockResolvedValue({ data: null }),
      token: vi.fn(),
    };
    mockClients.set(baseUrl, client);

    const jwt = await getToken(baseUrl);

    expect(jwt).toBeNull();
    expect(client.token).not.toHaveBeenCalled();
  });
});

describe('authClient error normalization', () => {
  beforeEach(() => {
    mockClients.clear();
  });

  it('prefers raw Better Auth err.error.code over mapped @neon/auth err.code', async () => {
    const baseUrl = 'https://auth.example.test/err-unverified';
    const thrown = Object.assign(new Error('Email not verified'), {
      code: 'email_not_confirmed',
      status: 422,
      error: {
        code: 'EMAIL_NOT_VERIFIED',
        status: 403,
        message: 'Email not verified',
      },
    });
    const client = {
      signIn: {
        email: vi.fn().mockRejectedValue(thrown),
      },
    };
    mockClients.set(baseUrl, client);

    const res = await signInEmail(baseUrl, { email: 'rider@club.fr', password: 'Secret1234!' });

    expect(res.data).toBeNull();
    expect(res.error).toEqual({
      code: 'EMAIL_NOT_VERIFIED',
      status: 403,
      message: 'Adresse e-mail non vérifiée. Saisissez le code reçu par e-mail.',
    });
  });

  it('maps fallback @neon/auth codes when err.error.code is absent', async () => {
    const baseUrl = 'https://auth.example.test/err-fallback';
    const thrown = Object.assign(new Error('Invalid login credentials'), {
      code: 'invalid_credentials',
      status: 401,
    });
    const client = {
      signIn: {
        email: vi.fn().mockRejectedValue(thrown),
      },
    };
    mockClients.set(baseUrl, client);

    const res = await signInEmail(baseUrl, { email: 'rider@club.fr', password: 'bad' });

    expect(res.data).toBeNull();
    expect(res.error).toEqual({
      code: 'INVALID_EMAIL_OR_PASSWORD',
      status: 401,
      message: 'E-mail ou mot de passe incorrect.',
    });
  });
});
