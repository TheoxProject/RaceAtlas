/**
 * Component tests for AuthModal covering Email/Password, Google OAuth, OTP verification, and reset.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthModal } from './AuthModal.jsx';

afterEach(cleanup);

function makeAuth(overrides = {}) {
  return {
    authEnabled: true,
    providers: { email_password: true, google: true },
    signInEmail: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }),
    signUpEmail: vi.fn().mockResolvedValue({ data: { user: { id: 'u1', emailVerified: false } }, error: null }),
    signInGoogle: vi.fn().mockResolvedValue({ data: null, error: null }),
    sendVerificationOtp: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
    verifyEmailOtp: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }),
    requestPasswordResetOtp: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
    resetPasswordWithOtp: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
    ...overrides,
  };
}

describe('AuthModal', () => {
  it('supports email sign-in, Google OAuth, signup OTP flow, and password reset', async () => {
    const auth = makeAuth();
    const onClose = vi.fn();
    const onAuthenticated = vi.fn().mockResolvedValue();

    render(
      <AuthModal
        open={true}
        onClose={onClose}
        auth={auth}
        pendingRacePrompt={true}
        onAuthenticated={onAuthenticated}
      />,
    );

    expect(screen.getByText(/enregistrer cette course/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Continuer avec Google/i }));
    await waitFor(() => expect(auth.signInGoogle).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'rider@club.fr' },
    });
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: 'Secret1234!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() =>
      expect(auth.signInEmail).toHaveBeenCalledWith({
        email: 'rider@club.fr',
        password: 'Secret1234!',
      }),
    );
    expect(onAuthenticated).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('transitions from sign-up to OTP verification and completes sign-in', async () => {
    const auth = makeAuth();
    const onClose = vi.fn();
    const onAuthenticated = vi.fn().mockResolvedValue();

    render(
      <AuthModal
        open={true}
        onClose={onClose}
        auth={auth}
        onAuthenticated={onAuthenticated}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Créer un compte' }));
    fireEvent.change(screen.getByLabelText(/Nom ou prénom/i), {
      target: { value: 'Théo' },
    });
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'theo@club.fr' },
    });
    fireEvent.change(screen.getByLabelText(/Mot de passe/i), {
      target: { value: 'Secret1234!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    await waitFor(() => expect(screen.getByLabelText('Code de vérification')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Code de vérification'), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Valider le code' }));

    await waitFor(() =>
      expect(auth.verifyEmailOtp).toHaveBeenCalledWith({
        email: 'theo@club.fr',
        otp: '654321',
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('completes sign-up immediately without OTP when session or token is issued', async () => {
    const auth = makeAuth({
      signUpEmail: vi.fn().mockResolvedValue({
        data: { user: { id: 'u2', emailVerified: false }, token: 'session-or-jwt' },
        authenticated: true,
        error: null,
      }),
    });
    const onClose = vi.fn();
    const onAuthenticated = vi.fn().mockResolvedValue();

    render(
      <AuthModal
        open={true}
        onClose={onClose}
        auth={auth}
        onAuthenticated={onAuthenticated}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Créer un compte' }));
    fireEvent.change(screen.getByLabelText(/Nom ou prénom/i), {
      target: { value: 'Léa' },
    });
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'lea@club.fr' },
    });
    fireEvent.change(screen.getByLabelText(/Mot de passe/i), {
      target: { value: 'Secret1234!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(auth.sendVerificationOtp).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Code de vérification')).toBeNull();
  });

  it('recovers from EMAIL_NOT_VERIFIED sign-in by sending OTP and opening verify-otp', async () => {
    const auth = makeAuth({
      signInEmail: vi.fn().mockResolvedValue({
        data: null,
        error: { code: 'EMAIL_NOT_VERIFIED', message: 'Adresse e-mail non vérifiée.' },
      }),
    });

    render(<AuthModal open={true} onClose={vi.fn()} auth={auth} />);

    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'unverified@club.fr' },
    });
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: 'Secret1234!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => expect(auth.sendVerificationOtp).toHaveBeenCalledWith('unverified@club.fr'));
    expect(screen.getByLabelText('Code de vérification')).toBeTruthy();
  });

  it('handles forgot-password OTP flow cleanly', async () => {
    const auth = makeAuth();
    render(<AuthModal open={true} onClose={vi.fn()} auth={auth} />);

    fireEvent.click(screen.getByRole('button', { name: /Mot de passe oublié/i }));
    fireEvent.change(screen.getByLabelText(/Adresse e-mail du compte/i), {
      target: { value: 'theo@club.fr' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Envoyer le code de réinitialisation/i }));

    await waitFor(() => expect(screen.getByLabelText(/Code reçu par e-mail/i)).toBeTruthy());
    fireEvent.change(screen.getByLabelText(/Code reçu par e-mail/i), {
      target: { value: '112233' },
    });
    fireEvent.change(screen.getByLabelText(/Nouveau mot de passe/i), {
      target: { value: 'NewSecret123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Réinitialiser le mot de passe/i }));

    await waitFor(() =>
      expect(auth.resetPasswordWithOtp).toHaveBeenCalledWith({
        email: 'theo@club.fr',
        otp: '112233',
        password: 'NewSecret123!',
      }),
    );
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy();
  });

  it('shows a loading message instead of disabled notice while auth config loads', () => {
    const auth = makeAuth({ authEnabled: false, authConfigStatus: 'loading' });
    render(<AuthModal open={true} onClose={vi.fn()} auth={auth} />);

    expect(screen.getByText(/Chargement de l’authentification/i)).toBeTruthy();
    expect(screen.queryByText(/n’est pas activée/i)).toBeNull();
  });

  it('displays OTP delivery error during EMAIL_NOT_VERIFIED sign-in recovery', async () => {
    const auth = makeAuth({
      signInEmail: vi.fn().mockResolvedValue({
        data: null,
        error: { code: 'EMAIL_NOT_VERIFIED', message: 'Adresse e-mail non vérifiée.' },
      }),
      sendVerificationOtp: vi.fn().mockResolvedValue({
        data: null,
        error: { code: 'TOO_MANY_ATTEMPTS', message: 'Trop de tentatives.' },
      }),
    });

    render(<AuthModal open={true} onClose={vi.fn()} auth={auth} />);

    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'unverified@club.fr' },
    });
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: 'Secret1234!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Trop de tentatives.'));
  });

  it('resets mode, inputs, and error banner when closed and reopened', async () => {
    const auth = makeAuth({
      signInEmail: vi.fn().mockResolvedValue({
        data: null,
        error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'E-mail ou mot de passe incorrect.' },
      }),
    });

    const { rerender } = render(<AuthModal open={true} onClose={vi.fn()} auth={auth} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Créer un compte' }));
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'stale@club.fr' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Connexion' }));
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: 'BadSecret1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());

    rerender(<AuthModal open={false} onClose={vi.fn()} auth={auth} />);
    rerender(<AuthModal open={true} onClose={vi.fn()} auth={auth} />);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Adresse e-mail').value).toBe('');
    expect(screen.getByLabelText('Mot de passe').value).toBe('');
  });
});
