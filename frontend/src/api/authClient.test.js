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

const {
  changePassword,
  confirmEmailChangeOtp,
  deleteAccount,
  getToken,
  listAccounts,
  requestEmailChangeOtp,
  signInEmail,
  updateUserProfile,
} = await import('./authClient.js');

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

  it('guards ERROR_MESSAGES against Object.prototype keys', async () => {
    const baseUrl = 'https://auth.example.test/err-proto';
    const thrown = Object.assign(new Error('Fallback message'), {
      code: 'toString',
      status: 400,
    });
    const client = {
      signIn: {
        email: vi.fn().mockRejectedValue(thrown),
      },
    };
    mockClients.set(baseUrl, client);

    const res = await signInEmail(baseUrl, { email: 'rider@club.fr', password: 'x' });

    expect(res.error).toEqual({
      code: 'toString',
      status: 400,
      message: 'Fallback message',
    });
  });

  it('maps INVALID_ORIGIN errors to a clear French message', async () => {
    const baseUrl = 'https://auth.example.test/err-origin';
    const thrown = Object.assign(new Error('Invalid origin'), {
      status: 403,
      error: {
        code: 'INVALID_ORIGIN',
        status: 403,
        message: 'Invalid origin',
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
      code: 'INVALID_ORIGIN',
      status: 403,
      message:
        'Ce domaine n’est pas autorisé pour la connexion. Vérifiez l’adresse du site ou contactez l’administrateur.',
    });
  });
});

describe('authClient account management methods', () => {
  beforeEach(() => {
    mockClients.clear();
    vi.unstubAllGlobals();
  });

  it('calls client SDK methods for listAccounts, updateUser, changePassword, and deleteUser', async () => {
    const baseUrl = 'https://auth.example.test/account-ops';
    const client = {
      listAccounts: vi.fn().mockResolvedValue({ data: [{ providerId: 'credential' }] }),
      updateUser: vi.fn().mockResolvedValue({ data: { user: { name: 'Théo V2' } } }),
      changePassword: vi.fn().mockResolvedValue({ data: { status: true } }),
      deleteUser: vi.fn().mockResolvedValue({ data: { success: true } }),
    };
    mockClients.set(baseUrl, client);

    const accounts = await listAccounts(baseUrl);
    expect(accounts.data).toEqual([{ providerId: 'credential' }]);

    await updateUserProfile(baseUrl, { name: 'Théo V2' });
    expect(client.updateUser).toHaveBeenCalledWith({ name: 'Théo V2' });

    await changePassword(baseUrl, {
      currentPassword: 'OldPassword1!',
      newPassword: 'NewPassword1!',
      revokeOtherSessions: true,
    });
    expect(client.changePassword).toHaveBeenCalledWith({
      currentPassword: 'OldPassword1!',
      newPassword: 'NewPassword1!',
      revokeOtherSessions: true,
    });

    await deleteAccount(baseUrl, { password: 'NewPassword1!' });
    expect(client.deleteUser).toHaveBeenCalledWith({ password: 'NewPassword1!' });
  });

  it('uses emailOtp methods or fetch fallback for OTP email change', async () => {
    const sdkUrl = 'https://auth.example.test/email-otp-sdk';
    const sdkClient = {
      emailOtp: {
        requestEmailChange: vi.fn().mockResolvedValue({ data: { success: true } }),
        changeEmail: vi.fn().mockResolvedValue({ data: { status: true } }),
      },
    };
    mockClients.set(sdkUrl, sdkClient);

    await requestEmailChangeOtp(sdkUrl, { newEmail: 'new@club.fr' });
    await confirmEmailChangeOtp(sdkUrl, { newEmail: 'new@club.fr', otp: '123456' });
    expect(sdkClient.emailOtp.requestEmailChange).toHaveBeenCalledWith({ newEmail: 'new@club.fr' });
    expect(sdkClient.emailOtp.changeEmail).toHaveBeenCalledWith({
      newEmail: 'new@club.fr',
      otp: '123456',
    });

    const fetchUrl = 'https://auth.example.test/email-otp-fetch';
    mockClients.set(fetchUrl, {});
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const reqRes = await requestEmailChangeOtp(fetchUrl, { newEmail: 'fallback@club.fr' });
    expect(reqRes.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      `${fetchUrl}/email-otp/request-email-change`,
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ newEmail: 'fallback@club.fr' }),
      }),
    );
  });
});
