/**
 * React hook managing Neon Auth configuration, current user session, and auth flows.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  changePassword,
  confirmEmailChangeOtp,
  deleteAccount,
  getSession,
  getToken,
  listAccounts,
  requestEmailChangeOtp,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  sendVerificationOtp,
  signInEmail,
  signInGoogle,
  signOut as authSignOut,
  signUpEmail,
  updateUserProfile,
  verifyEmailOtp,
} from '../api/authClient.js';
import { fetchAuthConfig } from '../api/seasonClient.js';

function fallbackDevUrl() {
  return (import.meta.env.VITE_NEON_AUTH_URL || '').trim() || null;
}

export function useAuth() {
  const [config, setConfig] = useState(() => {
    const devUrl = fallbackDevUrl();
    return {
      status: 'loading',
      enabled: Boolean(devUrl),
      baseUrl: devUrl,
      providers: { email_password: Boolean(devUrl), google: Boolean(devUrl) },
    };
  });
  const [sessionState, setSessionState] = useState({ status: 'loading', user: null });

  const refreshSession = useCallback(
    async (baseUrl = config.baseUrl, { forceRefresh = false } = {}) => {
      if (!baseUrl) {
        setSessionState({ status: 'ready', user: null });
        return null;
      }
      const { data } = await getSession(baseUrl, { forceRefresh });
      const user = data?.user ?? data?.session?.user ?? null;
      setSessionState({ status: 'ready', user });
      return user;
    },
    [config.baseUrl],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAuthConfig(controller.signal)
      .then(async payload => {
        if (controller.signal.aborted) return;
        const devUrl = fallbackDevUrl();
        const baseUrl = payload?.base_url || devUrl || null;
        const enabled = Boolean(payload?.enabled || devUrl);
        setConfig({
          status: 'ready',
          enabled,
          baseUrl,
          providers: payload?.providers || { email_password: enabled, google: enabled },
        });
        if (!enabled || !baseUrl) {
          setSessionState({ status: 'ready', user: null });
          return;
        }
        const { data } = await getSession(baseUrl);
        if (!controller.signal.aborted) {
          setSessionState({
            status: 'ready',
            user: data?.user ?? data?.session?.user ?? null,
          });
        }
      })
      .catch(async error => {
        if (error.name === 'AbortError' || controller.signal.aborted) return;
        const devUrl = fallbackDevUrl();
        setConfig({
          status: 'ready',
          enabled: Boolean(devUrl),
          baseUrl: devUrl,
          providers: { email_password: Boolean(devUrl), google: Boolean(devUrl) },
        });
        if (devUrl) {
          const { data } = await getSession(devUrl);
          if (!controller.signal.aborted) {
            setSessionState({
              status: 'ready',
              user: data?.user ?? data?.session?.user ?? null,
            });
          }
        } else {
          setSessionState({ status: 'ready', user: null });
        }
      });
    return () => controller.abort();
  }, []);

  const getAccessToken = useCallback(
    async ({ forceRefresh = false } = {}) => {
      if (!config.baseUrl) return null;
      return getToken(config.baseUrl, { forceRefresh });
    },
    [config.baseUrl],
  );

  const handleSignInEmail = useCallback(
    async credentials => {
      const res = await signInEmail(config.baseUrl, credentials);
      if (!res.error) {
        await refreshSession(config.baseUrl, { forceRefresh: true });
      }
      return res;
    },
    [config.baseUrl, refreshSession],
  );

  const handleSignUpEmail = useCallback(
    async details => {
      const res = await signUpEmail(config.baseUrl, details);
      if (!res.error) {
        const user = await refreshSession(config.baseUrl, { forceRefresh: true });
        return { ...res, authenticated: Boolean(user) };
      }
      return res;
    },
    [config.baseUrl, refreshSession],
  );

  const handleSignInGoogle = useCallback(
    () => signInGoogle(config.baseUrl, { callbackURL: '/' }),
    [config.baseUrl],
  );

  const handleSendVerificationOtp = useCallback(
    email => sendVerificationOtp(config.baseUrl, { email, type: 'email-verification' }),
    [config.baseUrl],
  );

  const handleVerifyEmailOtp = useCallback(
    async payload => {
      const res = await verifyEmailOtp(config.baseUrl, payload);
      if (!res.error) {
        await refreshSession(config.baseUrl, { forceRefresh: true });
      }
      return res;
    },
    [config.baseUrl, refreshSession],
  );

  const handleRequestPasswordResetOtp = useCallback(
    email => requestPasswordResetOtp(config.baseUrl, { email }),
    [config.baseUrl],
  );

  const handleResetPasswordWithOtp = useCallback(
    payload => resetPasswordWithOtp(config.baseUrl, payload),
    [config.baseUrl],
  );

  const handleSignOut = useCallback(async () => {
    await authSignOut(config.baseUrl);
    setSessionState({ status: 'ready', user: null });
  }, [config.baseUrl]);

  const handleListAccounts = useCallback(
    () => listAccounts(config.baseUrl),
    [config.baseUrl],
  );

  const handleUpdateProfile = useCallback(
    async payload => {
      const res = await updateUserProfile(config.baseUrl, payload);
      if (!res.error) {
        await refreshSession(config.baseUrl, { forceRefresh: true });
      }
      return res;
    },
    [config.baseUrl, refreshSession],
  );

  const handleChangePassword = useCallback(
    payload => changePassword(config.baseUrl, payload),
    [config.baseUrl],
  );

  const handleRequestEmailChangeOtp = useCallback(
    payload => requestEmailChangeOtp(config.baseUrl, payload),
    [config.baseUrl],
  );

  const handleConfirmEmailChangeOtp = useCallback(
    async payload => {
      const res = await confirmEmailChangeOtp(config.baseUrl, payload);
      if (!res.error) {
        await refreshSession(config.baseUrl, { forceRefresh: true });
      }
      return res;
    },
    [config.baseUrl, refreshSession],
  );

  const handleDeleteAccount = useCallback(
    payload => deleteAccount(config.baseUrl, payload),
    [config.baseUrl],
  );

  const clearLocalSession = useCallback(() => {
    setSessionState({ status: 'ready', user: null });
  }, []);

  return useMemo(
    () => ({
      authEnabled: config.enabled,
      authConfigStatus: config.status,
      providers: config.providers,
      user: sessionState.user,
      isAuthenticated: Boolean(sessionState.user),
      authLoading: config.status === 'loading' || sessionState.status === 'loading',
      refreshSession,
      getAccessToken,
      signInEmail: handleSignInEmail,
      signUpEmail: handleSignUpEmail,
      signInGoogle: handleSignInGoogle,
      sendVerificationOtp: handleSendVerificationOtp,
      verifyEmailOtp: handleVerifyEmailOtp,
      requestPasswordResetOtp: handleRequestPasswordResetOtp,
      resetPasswordWithOtp: handleResetPasswordWithOtp,
      signOut: handleSignOut,
      listAccounts: handleListAccounts,
      updateProfile: handleUpdateProfile,
      changePassword: handleChangePassword,
      requestEmailChangeOtp: handleRequestEmailChangeOtp,
      confirmEmailChangeOtp: handleConfirmEmailChangeOtp,
      deleteAccount: handleDeleteAccount,
      clearLocalSession,
    }),
    [
      config.enabled,
      config.status,
      config.providers,
      sessionState.user,
      sessionState.status,
      refreshSession,
      getAccessToken,
      handleSignInEmail,
      handleSignUpEmail,
      handleSignInGoogle,
      handleSendVerificationOtp,
      handleVerifyEmailOtp,
      handleRequestPasswordResetOtp,
      handleResetPasswordWithOtp,
      handleSignOut,
      handleListAccounts,
      handleUpdateProfile,
      handleChangePassword,
      handleRequestEmailChangeOtp,
      handleConfirmEmailChangeOtp,
      handleDeleteAccount,
      clearLocalSession,
    ],
  );
}
