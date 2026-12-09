/**
 * Component tests for AccountPanel (profile update, OTP email change, password update, Google-only vs credential delete, and safe purge ordering).
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountPanel } from './AccountPanel.jsx';

afterEach(cleanup);

function makeAccountAuth(overrides = {}) {
  return {
    listAccounts: vi.fn().mockResolvedValue({ data: [{ providerId: 'credential' }], error: null }),
    updateProfile: vi.fn().mockResolvedValue({ data: { user: { name: 'Théo M.' } }, error: null }),
    changePassword: vi.fn().mockResolvedValue({ data: { status: true }, error: null }),
    requestEmailChangeOtp: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
    confirmEmailChangeOtp: vi.fn().mockResolvedValue({ data: { status: true }, error: null }),
    deleteAccount: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
    getAccessToken: vi.fn().mockResolvedValue('fresh.eddsa.jwt'),
    clearLocalSession: vi.fn(),
    ...overrides,
  };
}

describe('AccountPanel', () => {
  it('updates display name, performs 2-step OTP email change, and changes password', async () => {
    const auth = makeAccountAuth({
      listAccounts: vi.fn().mockResolvedValue({
        data: [{ providerId: 'credential' }, { providerId: 'google' }],
        error: null,
      }),
    });
    const season = { clearAllSavedRaces: vi.fn().mockResolvedValue({ deleted_count: 0 }) };

    render(
      <AccountPanel
        user={{ id: 'u1', name: 'Théo', email: 'theo@club.fr', emailVerified: true }}
        auth={auth}
        season={season}
        onAccountDeleted={vi.fn()}
      />,
    );

    await waitFor(() => expect(screen.getByText('Google')).toBeTruthy());
    expect(screen.getByText('E-mail vérifié')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Nom affiché'), { target: { value: 'Théo M.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nom' }));
    await waitFor(() => expect(auth.updateProfile).toHaveBeenCalledWith({ name: 'Théo M.' }));

    fireEvent.change(screen.getByLabelText('Nouvelle adresse e-mail'), {
      target: { value: 'nouveau@club.fr' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le code par e-mail' }));
    await waitFor(() =>
      expect(auth.requestEmailChangeOtp).toHaveBeenCalledWith({ newEmail: 'nouveau@club.fr' }),
    );

    fireEvent.change(screen.getByLabelText('Code de vérification à 6 chiffres'), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Valider la nouvelle adresse' }));
    await waitFor(() =>
      expect(auth.confirmEmailChangeOtp).toHaveBeenCalledWith({
        newEmail: 'nouveau@club.fr',
        otp: '654321',
      }),
    );

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'OldPass123!' },
    });
    fireEvent.change(screen.getByLabelText(/^Nouveau mot de passe/i), {
      target: { value: 'NewPass123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'Mismatch!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour le mot de passe' }));
    expect(screen.getByRole('alert').textContent).toMatch(/ne correspond pas/i);
    expect(auth.changePassword).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'NewPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour le mot de passe' }));
    await waitFor(() =>
      expect(auth.changePassword).toHaveBeenCalledWith({
        currentPassword: 'OldPass123!',
        newPassword: 'NewPass123!',
        revokeOtherSessions: true,
      }),
    );
  });

  it('aborts season purge when deleteAccount rejects wrong password, and purges only after success', async () => {
    const callOrder = [];
    const auth = makeAccountAuth({
      getAccessToken: vi.fn(async opts => {
        callOrder.push(`token:${Boolean(opts?.forceRefresh)}`);
        return 'fresh.eddsa.jwt';
      }),
      deleteAccount: vi
        .fn()
        .mockResolvedValueOnce({
          data: null,
          error: { code: 'INVALID_PASSWORD', message: 'Mot de passe incorrect.' },
        })
        .mockImplementationOnce(async payload => {
          callOrder.push(`deleteUser:${payload.password}`);
          return { data: { success: true }, error: null };
        }),
      clearLocalSession: vi.fn(() => callOrder.push('clearLocalSession')),
    });
    const season = {
      clearAllSavedRaces: vi.fn(async token => {
        callOrder.push(`clearSeason:${token}`);
        return { deleted_count: 2 };
      }),
    };
    const onAccountDeleted = vi.fn();

    render(
      <AccountPanel
        user={{ id: 'u1', name: 'Théo', email: 'theo@club.fr' }}
        auth={auth}
        season={season}
        onAccountDeleted={onAccountDeleted}
      />,
    );

    const passwordInput = await screen.findByLabelText('Confirmez avec votre mot de passe actuel');
    fireEvent.change(passwordInput, { target: { value: 'WrongPass1!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement mon compte' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Mot de passe incorrect.'));
    expect(season.clearAllSavedRaces).not.toHaveBeenCalled();
    expect(auth.clearLocalSession).not.toHaveBeenCalled();

    callOrder.length = 0;
    fireEvent.change(passwordInput, { target: { value: 'ValidPass1!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement mon compte' }));

    await waitFor(() => expect(onAccountDeleted).toHaveBeenCalledWith({ purgeWarning: false }));
    expect(callOrder).toEqual([
      'token:true',
      'deleteUser:ValidPass1!',
      'clearSeason:fresh.eddsa.jwt',
      'clearLocalSession',
    ]);
  });

  it('requires SUPPRIMER keyword and hides local password form for Google-only accounts', async () => {
    const auth = makeAccountAuth({
      listAccounts: vi.fn().mockResolvedValue({ data: [{ providerId: 'google' }], error: null }),
    });
    const season = { clearAllSavedRaces: vi.fn().mockResolvedValue({ deleted_count: 1 }) };
    const onAccountDeleted = vi.fn();

    render(
      <AccountPanel
        user={{ id: 'u2', name: 'Julie', email: 'julie@gmail.com' }}
        auth={auth}
        season={season}
        onAccountDeleted={onAccountDeleted}
      />,
    );

    await waitFor(() =>
      expect(screen.getByText(/connexion Google\. Aucun mot de passe local/i)).toBeTruthy(),
    );
    expect(screen.queryByLabelText('Mot de passe actuel')).toBeNull();

    const confirmInput = screen.getByLabelText('Tapez SUPPRIMER pour confirmer');
    fireEvent.change(confirmInput, { target: { value: 'non' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement mon compte' }));
    expect(screen.getByRole('alert').textContent).toMatch(/SUPPRIMER/);
    expect(auth.deleteAccount).not.toHaveBeenCalled();

    fireEvent.change(confirmInput, { target: { value: 'SUPPRIMER' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement mon compte' }));
    await waitFor(() => expect(auth.deleteAccount).toHaveBeenCalledWith({}));
    expect(onAccountDeleted).toHaveBeenCalledWith({ purgeWarning: false });
  });

  it('sets purgeWarning when fresh JWT is null while saved races exist', async () => {
    const auth = makeAccountAuth({
      getAccessToken: vi.fn().mockResolvedValue(null),
    });
    const season = {
      total: 3,
      clearAllSavedRaces: vi.fn(),
    };
    const onAccountDeleted = vi.fn();

    render(
      <AccountPanel
        user={{ id: 'u3', name: 'Marc', email: 'marc@club.fr' }}
        auth={auth}
        season={season}
        onAccountDeleted={onAccountDeleted}
      />,
    );

    const passwordInput = await screen.findByLabelText('Confirmez avec votre mot de passe actuel');
    fireEvent.change(passwordInput, { target: { value: 'ValidPass1!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement mon compte' }));

    await waitFor(() => expect(onAccountDeleted).toHaveBeenCalledWith({ purgeWarning: true }));
    expect(season.clearAllSavedRaces).not.toHaveBeenCalled();
  });
});
