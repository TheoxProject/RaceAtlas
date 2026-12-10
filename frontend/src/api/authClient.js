/**
 * Neon Auth browser SDK wrapper (Managed Better Auth) with test-harness injection support.
 */
import { createAuthClient } from '@neon/auth';
import { BetterAuthVanillaAdapter } from '@neon/auth/vanilla/adapters';

const ERROR_MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou mot de passe incorrect.',
  INVALID_EMAIL: 'Adresse e-mail invalide.',
  INVALID_PASSWORD: 'Mot de passe invalide (8 caractères minimum recommandés).',
  PASSWORD_TOO_SHORT: 'Le mot de passe est trop court.',
  USER_ALREADY_EXISTS: 'Un compte existe déjà avec cette adresse e-mail.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Un compte existe déjà avec cette adresse e-mail.',
  EMAIL_NOT_VERIFIED: 'Adresse e-mail non vérifiée. Saisissez le code reçu par e-mail.',
  INVALID_OTP: 'Code de vérification incorrect.',
  OTP_EXPIRED: 'Ce code a expiré. Demandez un nouveau code.',
  TOO_MANY_ATTEMPTS: 'Trop de tentatives. Demandez un nouveau code.',
  INVALID_TOKEN: 'Lien ou code expiré.',
  FAILED_TO_UPDATE_USER: 'Impossible de mettre à jour votre profil.',
  PASSWORD_TOO_LONG: 'Le mot de passe est trop long.',
  INVALID_CURRENT_PASSWORD: 'Mot de passe actuel incorrect.',
  CREDENTIAL_ACCOUNT_NOT_FOUND:
    'Aucun mot de passe n’est configuré pour ce compte (connexion Google).',
  SESSION_EXPIRED: 'Votre session a expiré. Reconnectez-vous avant de continuer.',
  SESSION_NOT_FRESH:
    'Par sécurité, reconnectez-vous récemment avant de supprimer votre compte.',
  EMAIL_CAN_NOT_BE_UPDATED: 'Impossible de modifier cette adresse e-mail.',
  SAME_EMAIL: 'La nouvelle adresse e-mail est identique à l’actuelle.',
  USER_NOT_FOUND: 'Compte introuvable.',
  INVALID_ORIGIN:
    'Ce domaine n’est pas autorisé pour la connexion. Vérifiez l’adresse du site ou contactez l’administrateur.',
};

const clientCache = new Map();

function testBridge() {
  if (typeof window !== 'undefined' && window.__RACEATLAS_TEST_AUTH__) {
    return window.__RACEATLAS_TEST_AUTH__;
  }
  return null;
}

function getClient(baseUrl) {
  if (!baseUrl) return null;
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  if (!clientCache.has(cleanUrl)) {
    clientCache.set(
      cleanUrl,
      createAuthClient(cleanUrl, {
        adapter: BetterAuthVanillaAdapter({
          fetchOptions: {
            credentials: 'include',
          },
        }),
      }),
    );
  }
  return clientCache.get(cleanUrl);
}

const FALLBACK_CODES = {
  email_not_confirmed: 'EMAIL_NOT_VERIFIED',
  invalid_credentials: 'INVALID_EMAIL_OR_PASSWORD',
  user_already_exists: 'USER_ALREADY_EXISTS',
  email_exists: 'USER_ALREADY_EXISTS',
  weak_password: 'PASSWORD_TOO_SHORT',
  email_address_invalid: 'INVALID_EMAIL',
  over_request_rate_limit: 'TOO_MANY_ATTEMPTS',
  over_email_send_rate_limit: 'TOO_MANY_ATTEMPTS',
};

function normalizeError(err) {
  const rawCode =
    (typeof err?.error?.code === 'string' && err.error.code) ||
    (typeof err?.code === 'string' && err.code) ||
    '';
  const code = Object.hasOwn(FALLBACK_CODES, rawCode) ? FALLBACK_CODES[rawCode] : rawCode;
  const status = err?.error?.status || err?.status || 400;
  const message =
    (Object.hasOwn(ERROR_MESSAGES, code) && ERROR_MESSAGES[code]) ||
    err?.error?.message ||
    err?.message ||
    'Impossible de finaliser la demande d’authentification.';
  return { code: String(code || 'AUTH_ERROR'), status, message };
}

async function postAuthJson(baseUrl, path, body) {
  const cleanUrl = baseUrl ? baseUrl.replace(/\/+$/, '') : '';
  if (!cleanUrl) {
    return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  }
  return runAuthCall(async () => {
    const response = await fetch(`${cleanUrl}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      return {
        data: null,
        error: {
          code: payload?.code || 'AUTH_ERROR',
          status: response.status,
          message: payload?.message || 'Impossible de finaliser la demande d’authentification.',
        },
      };
    }
    return { data: payload, error: null };
  });
}

async function runAuthCall(fn) {
  try {
    const result = await fn();
    if (result && typeof result === 'object' && 'error' in result && result.error) {
      return { data: null, error: normalizeError(result.error) };
    }
    return { data: result?.data ?? result ?? null, error: null };
  } catch (err) {
    return { data: null, error: normalizeError(err) };
  }
}

export async function getSession(baseUrl, { forceRefresh = false } = {}) {
  const bridge = testBridge();
  if (bridge?.getSession) return runAuthCall(() => bridge.getSession({ forceRefresh }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: null };
  const options = forceRefresh
    ? { fetchOptions: { headers: { 'X-Force-Fetch': 'true' } } }
    : undefined;
  return runAuthCall(() => client.getSession(options));
}

function isJwt(value) {
  if (typeof value !== 'string') return false;
  const parts = value.split('.');
  return parts.length === 3 && parts.every(Boolean);
}

export async function getToken(baseUrl, { forceRefresh = false } = {}) {
  const bridge = testBridge();
  if (bridge?.getToken) {
    const res = await runAuthCall(() => bridge.getToken({ forceRefresh }));
    return res.data?.token ?? res.data ?? null;
  }
  const client = getClient(baseUrl);
  if (!client) return null;
  const sessionRes = await getSession(baseUrl, { forceRefresh });
  if (!sessionRes.data?.session && !sessionRes.data?.user) return null;
  const sessionJwt = sessionRes.data?.session?.token;
  if (isJwt(sessionJwt)) return sessionJwt;
  if (typeof client.token === 'function') {
    const tokenRes = await runAuthCall(() => client.token());
    return tokenRes.data?.token ?? null;
  }
  return null;
}

export async function signInEmail(baseUrl, { email, password }) {
  const bridge = testBridge();
  if (bridge?.signInEmail) return runAuthCall(() => bridge.signInEmail({ email, password }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.signIn.email({ email, password }));
}

export async function signUpEmail(baseUrl, { name, email, password }) {
  const bridge = testBridge();
  if (bridge?.signUpEmail) return runAuthCall(() => bridge.signUpEmail({ name, email, password }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.signUp.email({ name: name || email.split('@')[0], email, password }));
}

export async function signInGoogle(baseUrl, { callbackURL = '/' } = {}) {
  const bridge = testBridge();
  if (bridge?.signInGoogle) return runAuthCall(() => bridge.signInGoogle({ callbackURL }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  const originUrl =
    typeof window !== 'undefined' ? new URL(callbackURL, window.location.origin).href : callbackURL;
  return runAuthCall(() =>
    client.signIn.social({
      provider: 'google',
      callbackURL: originUrl,
    }),
  );
}

export async function sendVerificationOtp(baseUrl, { email, type = 'email-verification' }) {
  const bridge = testBridge();
  if (bridge?.sendVerificationOtp) {
    return runAuthCall(() => bridge.sendVerificationOtp({ email, type }));
  }
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.emailOtp.sendVerificationOtp({ email, type }));
}

export async function verifyEmailOtp(baseUrl, { email, otp }) {
  const bridge = testBridge();
  if (bridge?.verifyEmailOtp) return runAuthCall(() => bridge.verifyEmailOtp({ email, otp }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.emailOtp.verifyEmail({ email, otp }));
}

export async function requestPasswordResetOtp(baseUrl, { email }) {
  const bridge = testBridge();
  if (bridge?.requestPasswordResetOtp) {
    return runAuthCall(() => bridge.requestPasswordResetOtp({ email }));
  }
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  if (client.forgetPassword?.emailOtp) {
    return runAuthCall(() => client.forgetPassword.emailOtp({ email }));
  }
  return runAuthCall(() =>
    client.emailOtp.sendVerificationOtp({ email, type: 'forget-password' }),
  );
}

export async function resetPasswordWithOtp(baseUrl, { email, otp, password }) {
  const bridge = testBridge();
  if (bridge?.resetPasswordWithOtp) {
    return runAuthCall(() => bridge.resetPasswordWithOtp({ email, otp, password }));
  }
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.emailOtp.resetPassword({ email, otp, password }));
}

export async function signOut(baseUrl) {
  const bridge = testBridge();
  if (bridge?.signOut) return runAuthCall(() => bridge.signOut());
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: null };
  return runAuthCall(() => client.signOut());
}

export async function listAccounts(baseUrl) {
  const bridge = testBridge();
  if (bridge?.listAccounts) return runAuthCall(() => bridge.listAccounts());
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: null };
  if (typeof client.listAccounts !== 'function') {
    return { data: [], error: null };
  }
  return runAuthCall(() => client.listAccounts());
}

export async function updateUserProfile(baseUrl, { name }) {
  const bridge = testBridge();
  if (bridge?.updateUserProfile) return runAuthCall(() => bridge.updateUserProfile({ name }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.updateUser({ name }));
}

export async function changePassword(
  baseUrl,
  { currentPassword, newPassword, revokeOtherSessions = true },
) {
  const bridge = testBridge();
  if (bridge?.changePassword) {
    return runAuthCall(() =>
      bridge.changePassword({ currentPassword, newPassword, revokeOtherSessions }),
    );
  }
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() =>
    client.changePassword({ currentPassword, newPassword, revokeOtherSessions }),
  );
}

export async function requestEmailChangeOtp(baseUrl, { newEmail }) {
  const bridge = testBridge();
  if (bridge?.requestEmailChangeOtp) {
    return runAuthCall(() => bridge.requestEmailChangeOtp({ newEmail }));
  }
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  if (typeof client.emailOtp?.requestEmailChange === 'function') {
    return runAuthCall(() => client.emailOtp.requestEmailChange({ newEmail }));
  }
  return postAuthJson(baseUrl, '/email-otp/request-email-change', { newEmail });
}

export async function confirmEmailChangeOtp(baseUrl, { newEmail, otp }) {
  const bridge = testBridge();
  if (bridge?.confirmEmailChangeOtp) {
    return runAuthCall(() => bridge.confirmEmailChangeOtp({ newEmail, otp }));
  }
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  if (typeof client.emailOtp?.changeEmail === 'function') {
    return runAuthCall(() => client.emailOtp.changeEmail({ newEmail, otp }));
  }
  return postAuthJson(baseUrl, '/email-otp/change-email', { newEmail, otp });
}

export async function deleteAccount(baseUrl, { password } = {}) {
  const bridge = testBridge();
  if (bridge?.deleteAccount) return runAuthCall(() => bridge.deleteAccount({ password }));
  const client = getClient(baseUrl);
  if (!client) return { data: null, error: normalizeError(new Error('Auth non configurée.')) };
  return runAuthCall(() => client.deleteUser(password ? { password } : {}));
}
