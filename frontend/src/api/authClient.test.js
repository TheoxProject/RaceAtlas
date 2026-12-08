/**
 * Unit tests for Neon Auth token extraction ensuring opaque session tokens fall back to client.token().
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockClients = new Map();

vi.mock('@neon/auth', () => ({
  createAuthClient: vi.fn(url => mockClients.get(url)),
}));

vi.mock('@neon/auth/vanilla/adapters', () => ({
  BetterAuthVanillaAdapter: vi.fn(options => options),
}));

const { getToken } = await import('./authClient.js');

describe('authClient.getToken', () => {
  beforeEach(() => {
    mockClients.clear();
  });

  it('returns session.token directly when it is already a 3-part JWT', async () => {
    const baseUrl = 'https://auth.example.test/jwt-direct';
    const client = {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { token: 'header.payload.signature' } },
      }),
      token: vi.fn(),
    };
    mockClients.set(baseUrl, client);

    const jwt = await getToken(baseUrl);

    expect(jwt).toBe('header.payload.signature');
    expect(client.token).not.toHaveBeenCalled();
  });

  it('falls back to client.token() when session.token is an opaque session token', async () => {
    const baseUrl = 'https://auth.example.test/opaque-fallback';
    const client = {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { token: 'opaque-session-token' } },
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
});
