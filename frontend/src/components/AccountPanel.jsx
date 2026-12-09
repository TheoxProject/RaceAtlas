/**
 * Account management tab panel inside SeasonModal: profile, OTP email change, password update, and secure account deletion.
 */
import { useEffect, useState } from 'react';

function parseProviderFlags(accounts) {
  if (!Array.isArray(accounts) || accounts.length === 0) {
    return { loaded: true, hasCredential: true, hasGoogle: false };
  }
  const providers = new Set(
    accounts.map(acc => String(acc?.providerId || acc?.provider || '').toLowerCase()).filter(Boolean),
  );
  return {
    loaded: true,
    hasCredential: providers.has('credential') || providers.has('email-password'),
    hasGoogle: providers.has('google'),
  };
}

export function AccountPanel({ user, auth, season, onAccountDeleted }) {
  const [providers, setProviders] = useState(() =>
    auth?.listAccounts
      ? { loaded: false, hasCredential: true, hasGoogle: false }
      : { loaded: true, hasCredential: true, hasGoogle: false },
  );

  const [displayNameDraft, setDisplayNameDraft] = useState(null);
  const displayName = displayNameDraft ?? (user?.name || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);

  const [newEmail, setNewEmail] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpStep, setEmailOtpStep] = useState('request');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMessage, setEmailMessage] = useState(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState(null);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const listAccountsFn = auth?.listAccounts;

  useEffect(() => {
    if (!listAccountsFn) {
      return undefined;
    }
    let cancelled = false;
    listAccountsFn()
      .then(res => {
        if (cancelled) return;
        const list = Array.isArray(res?.data) ? res.data : res?.data?.accounts;
        setProviders(parseProviderFlags(list));
      })
      .catch(() => {
        if (!cancelled) {
          setProviders({ loaded: true, hasCredential: true, hasGoogle: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [listAccountsFn]);

  const googleOnly = providers.loaded && !providers.hasCredential && providers.hasGoogle;

  const handleUpdateProfile = async event => {
    event.preventDefault();
    if (!auth?.updateProfile) return;
    setProfileBusy(true);
    setProfileMessage(null);
    const trimmed = displayName.trim();
    const res = await auth.updateProfile({ name: trimmed });
    setProfileBusy(false);
    if (res?.error) {
      setProfileMessage({ tone: 'danger', text: res.error.message });
      return;
    }
    setDisplayNameDraft(null);
    setProfileMessage({ tone: 'status', text: 'Nom affiché mis à jour.' });
  };

  const handleRequestEmailOtp = async event => {
    event.preventDefault();
    if (!auth?.requestEmailChangeOtp) return;
    const target = newEmail.trim();
    if (!target) return;
    setEmailBusy(true);
    setEmailMessage(null);
    const res = await auth.requestEmailChangeOtp({ newEmail: target });
    setEmailBusy(false);
    if (res?.error) {
      setEmailMessage({ tone: 'danger', text: res.error.message });
      return;
    }
    setEmailOtpStep('verify');
    setEmailMessage({
      tone: 'status',
      text: `Un code à 6 chiffres a été envoyé à ${target}.`,
    });
  };

  const handleConfirmEmailOtp = async event => {
    event.preventDefault();
    if (!auth?.confirmEmailChangeOtp) return;
    const target = newEmail.trim();
    const code = emailOtp.trim();
    setEmailBusy(true);
    setEmailMessage(null);
    const res = await auth.confirmEmailChangeOtp({ newEmail: target, otp: code });
    setEmailBusy(false);
    if (res?.error) {
      setEmailMessage({ tone: 'danger', text: res.error.message });
      return;
    }
    setEmailOtpStep('request');
    setNewEmail('');
    setEmailOtp('');
    setEmailMessage({ tone: 'status', text: 'Adresse e-mail mise à jour.' });
  };

  const handleResendEmailOtp = async () => {
    if (!auth?.requestEmailChangeOtp || !newEmail.trim()) return;
    setEmailBusy(true);
    setEmailMessage(null);
    const res = await auth.requestEmailChangeOtp({ newEmail: newEmail.trim() });
    setEmailBusy(false);
    if (res?.error) {
      setEmailMessage({ tone: 'danger', text: res.error.message });
      return;
    }
    setEmailMessage({ tone: 'status', text: 'Nouveau code envoyé.' });
  };

  const handleChangePassword = async event => {
    event.preventDefault();
    if (!auth?.changePassword) return;
    setPasswordMessage(null);
    if (newPassword.length < 8) {
      setPasswordMessage({
        tone: 'danger',
        text: 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        tone: 'danger',
        text: 'La confirmation du nouveau mot de passe ne correspond pas.',
      });
      return;
    }
    setPasswordBusy(true);
    const res = await auth.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions,
    });
    setPasswordBusy(false);
    if (res?.error) {
      setPasswordMessage({ tone: 'danger', text: res.error.message });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordMessage({ tone: 'status', text: 'Mot de passe mis à jour.' });
  };

  const handleDeleteAccount = async event => {
    event.preventDefault();
    if (!auth?.deleteAccount) return;
    setDeleteError('');
    if (googleOnly && deleteConfirmText.trim() !== 'SUPPRIMER') {
      setDeleteError('Tapez exactement SUPPRIMER pour confirmer la suppression du compte.');
      return;
    }
    if (!googleOnly && !deletePassword) {
      setDeleteError('Saisissez votre mot de passe actuel pour confirmer la suppression.');
      return;
    }

    setDeleteBusy(true);
    try {
      const token = await auth.getAccessToken?.({ forceRefresh: true });
      const res = await auth.deleteAccount(googleOnly ? {} : { password: deletePassword });
      if (res?.error) {
        setDeleteBusy(false);
        setDeleteError(res.error.message);
        return;
      }

      let purgeWarning = false;
      if (season?.clearAllSavedRaces) {
        if (!token) {
          if ((season?.total ?? 0) > 0) {
            purgeWarning = true;
          }
        } else {
          try {
            await season.clearAllSavedRaces(token);
          } catch {
            purgeWarning = true;
          }
        }
      }

      auth.clearLocalSession?.();
      setDeleteBusy(false);
      onAccountDeleted?.({ purgeWarning });
    } catch (err) {
      setDeleteBusy(false);
      setDeleteError(err?.message || 'Impossible de supprimer le compte.');
    }
  };

  return (
    <div className="account-panel">
      <section className="account-section" aria-labelledby="account-profile-heading">
        <div className="account-section-head">
          <h3 id="account-profile-heading">Profil et connexion</h3>
          <div className="account-badges">
            {providers.hasCredential && <span className="account-badge">E-mail / mot de passe</span>}
            {providers.hasGoogle && <span className="account-badge">Google</span>}
            {user?.emailVerified && <span className="account-badge is-verified">E-mail vérifié</span>}
          </div>
        </div>

        <p className="account-current-email">
          Adresse actuelle : <strong>{user?.email || 'Non renseignée'}</strong>
        </p>

        {profileMessage && (
          <p
            className={`notice ${profileMessage.tone === 'danger' ? 'danger' : ''}`}
            role={profileMessage.tone === 'danger' ? 'alert' : 'status'}
          >
            {profileMessage.text}
          </p>
        )}

        <form className="auth-form" onSubmit={handleUpdateProfile}>
          <label>
            Nom affiché
            <input
              type="text"
              maxLength={80}
              value={displayName}
              onChange={event => setDisplayNameDraft(event.target.value)}
              placeholder="Théo Dupont"
            />
          </label>
          <div>
            <button type="submit" className="primary-cta" disabled={profileBusy}>
              {profileBusy ? 'Enregistrement…' : 'Enregistrer le nom'}
            </button>
          </div>
        </form>
      </section>

      <section className="account-section" aria-labelledby="account-email-heading">
        <h3 id="account-email-heading">Adresse e-mail</h3>
        <p className="hint">
          La modification d’adresse e-mail est confirmée par un code à 6 chiffres envoyé à la
          nouvelle adresse.
        </p>

        {emailMessage && (
          <p
            className={`notice ${emailMessage.tone === 'danger' ? 'danger' : ''}`}
            role={emailMessage.tone === 'danger' ? 'alert' : 'status'}
          >
            {emailMessage.text}
          </p>
        )}

        {emailOtpStep === 'request' ? (
          <form className="auth-form" onSubmit={handleRequestEmailOtp}>
            <label>
              Nouvelle adresse e-mail
              <input
                type="email"
                required
                autoComplete="email"
                value={newEmail}
                onChange={event => setNewEmail(event.target.value)}
                placeholder="nouvelle@club.fr"
              />
            </label>
            <div>
              <button type="submit" className="outline-button" disabled={emailBusy}>
                {emailBusy ? 'Envoi…' : 'Envoyer le code par e-mail'}
              </button>
            </div>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleConfirmEmailOtp}>
            <label>
              Code de vérification à 6 chiffres
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={12}
                value={emailOtp}
                onChange={event => setEmailOtp(event.target.value)}
                placeholder="123456"
              />
            </label>
            <div className="auth-inline-links">
              <button type="submit" className="primary-cta" disabled={emailBusy}>
                {emailBusy ? 'Validation…' : 'Valider la nouvelle adresse'}
              </button>
              <button
                type="button"
                className="text-button"
                disabled={emailBusy}
                onClick={handleResendEmailOtp}
              >
                Renvoyer le code
              </button>
              <button
                type="button"
                className="text-button"
                disabled={emailBusy}
                onClick={() => {
                  setEmailOtpStep('request');
                  setEmailOtp('');
                  setEmailMessage(null);
                }}
              >
                Annuler
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="account-section" aria-labelledby="account-password-heading">
        <h3 id="account-password-heading">Mot de passe</h3>
        {googleOnly ? (
          <p className="notice" role="status">
            Votre compte utilise la connexion Google. Aucun mot de passe local n’est configuré.
          </p>
        ) : (
          <>
            {passwordMessage && (
              <p
                className={`notice ${passwordMessage.tone === 'danger' ? 'danger' : ''}`}
                role={passwordMessage.tone === 'danger' ? 'alert' : 'status'}
              >
                {passwordMessage.text}
              </p>
            )}
            <form className="auth-form" onSubmit={handleChangePassword}>
              <label>
                Mot de passe actuel
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={event => setCurrentPassword(event.target.value)}
                  placeholder="••••••••"
                />
              </label>
              <label>
                Nouveau mot de passe (8 caractères min.)
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  placeholder="••••••••"
                />
              </label>
              <label>
                Confirmer le nouveau mot de passe
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)}
                  placeholder="••••••••"
                />
              </label>
              <label className="account-checkbox">
                <input
                  type="checkbox"
                  checked={revokeOtherSessions}
                  onChange={event => setRevokeOtherSessions(event.target.checked)}
                />
                <span>Déconnecter les autres appareils</span>
              </label>
              <div>
                <button type="submit" className="outline-button" disabled={passwordBusy}>
                  {passwordBusy ? 'Mise à jour…' : 'Mettre à jour le mot de passe'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      <section
        className="account-section account-danger-zone"
        aria-labelledby="account-delete-heading"
      >
        <h3 id="account-delete-heading">Zone sensible — Supprimer mon compte</h3>
        <p className="hint">
          Cette action supprime définitivement votre compte Neon Auth ainsi que toutes vos courses
          enregistrées dans Ma saison. Elle est irréversible.
        </p>

        {deleteError && (
          <p className="notice danger" role="alert">
            {deleteError}
          </p>
        )}

        <form className="auth-form" onSubmit={handleDeleteAccount}>
          {googleOnly ? (
            <label>
              Tapez SUPPRIMER pour confirmer
              <input
                type="text"
                required
                value={deleteConfirmText}
                onChange={event => setDeleteConfirmText(event.target.value)}
                placeholder="SUPPRIMER"
              />
            </label>
          ) : (
            <label>
              Confirmez avec votre mot de passe actuel
              <input
                type="password"
                required
                autoComplete="current-password"
                value={deletePassword}
                onChange={event => setDeletePassword(event.target.value)}
                placeholder="••••••••"
              />
            </label>
          )}
          <div>
            <button type="submit" className="danger-cta" disabled={deleteBusy}>
              {deleteBusy ? 'Suppression…' : 'Supprimer définitivement mon compte'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
