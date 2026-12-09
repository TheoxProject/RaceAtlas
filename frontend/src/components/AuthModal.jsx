/**
 * Accessible Neon Auth modal supporting Email/Password, Google OAuth, OTP verification, and Password Reset.
 */
import { useEffect, useState } from 'react';

export function AuthModal(props) {
  if (!props.open) return null;
  return <AuthModalDialog {...props} />;
}

function AuthModalDialog({
  onClose,
  auth,
  pendingRacePrompt = false,
  onAuthenticated,
}) {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const switchMode = nextMode => {
    setMode(nextMode);
    setError('');
    setInfo('');
    if (nextMode !== 'forgot-password') setResetRequested(false);
  };

  const handleSignIn = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    const res = await auth.signInEmail({ email: email.trim(), password });
    if (res.error) {
      if (res.error.code === 'EMAIL_NOT_VERIFIED') {
        const otpRes = await auth.sendVerificationOtp(email.trim());
        setBusy(false);
        setMode('verify-otp');
        if (otpRes?.error) {
          setError(otpRes.error.message);
        } else {
          setInfo('Un code de vérification vient d’être envoyé à votre adresse e-mail.');
        }
        return;
      }
      setBusy(false);
      setError(res.error.message);
      return;
    }
    setBusy(false);
    await onAuthenticated?.();
    onClose();
  };

  const handleSignUp = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    const res = await auth.signUpEmail({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    if (res.error) {
      setBusy(false);
      setError(res.error.message);
      return;
    }
    if (res.authenticated || res.data?.session || res.data?.token) {
      setBusy(false);
      await onAuthenticated?.();
      onClose();
      return;
    }
    const otpRes = await auth.sendVerificationOtp(email.trim());
    setBusy(false);
    setMode('verify-otp');
    if (otpRes?.error) {
      setError(otpRes.error.message);
    } else {
      setInfo('Compte créé. Saisissez le code à 6 chiffres envoyé par e-mail.');
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setError('');
    const res = await auth.signInGoogle();
    if (res?.error) {
      setBusy(false);
      setError(res.error.message);
      return;
    }
    if (res?.data?.user) {
      setBusy(false);
      await onAuthenticated?.();
      onClose();
      return;
    }
    if (!res?.data?.url) {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const res = await auth.verifyEmailOtp({ email: email.trim(), otp: otp.trim() });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    await onAuthenticated?.();
    onClose();
  };

  const handleResendOtp = async () => {
    setBusy(true);
    setError('');
    const res = await auth.sendVerificationOtp(email.trim());
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setInfo('Nouveau code envoyé.');
  };

  const handleRequestReset = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const res = await auth.requestPasswordResetOtp(email.trim());
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setResetRequested(true);
    setInfo('Code de réinitialisation envoyé à votre adresse e-mail.');
  };

  const handleConfirmReset = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const res = await auth.resetPasswordWithOtp({
      email: email.trim(),
      otp: otp.trim(),
      password,
    });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setMode('signin');
    setOtp('');
    setPassword('');
    setResetRequested(false);
    setInfo('Mot de passe mis à jour. Vous pouvez maintenant vous connecter.');
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section
        className="modal-card auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={event => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">Compte Neon Auth · Ma saison</p>
            <h2 id="auth-modal-title">
              {mode === 'signup'
                ? 'Créer un compte'
                : mode === 'verify-otp'
                  ? 'Vérifier votre e-mail'
                  : mode === 'forgot-password'
                    ? 'Mot de passe oublié'
                    : 'Connexion à RaceAtlas'}
            </h2>
          </div>
          <button
            type="button"
            className="text-button"
            aria-label="Fermer la fenêtre de connexion"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          {pendingRacePrompt && (
            <p className="modal-banner">
              Connectez-vous pour enregistrer cette course dans <strong>Ma saison</strong>.
            </p>
          )}

          {auth.authConfigStatus === 'loading' && !auth.authEnabled ? (
            <p className="notice" role="status">
              Chargement de l’authentification…
            </p>
          ) : !auth.authEnabled ? (
            <p className="notice">
              L’authentification Neon Auth n’est pas activée sur cet environnement.
            </p>
          ) : (
            <>
              {(mode === 'signin' || mode === 'signup') && (
                <>
                  <div className="segmented modal-tabs" role="tablist" aria-label="Mode d’accès">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signin'}
                      aria-pressed={mode === 'signin'}
                      onClick={() => switchMode('signin')}
                    >
                      Connexion
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signup'}
                      aria-pressed={mode === 'signup'}
                      onClick={() => switchMode('signup')}
                    >
                      Créer un compte
                    </button>
                  </div>

                  {auth.providers?.google && (
                    <>
                      <button
                        type="button"
                        className="google-auth-btn"
                        disabled={busy}
                        onClick={handleGoogle}
                      >
                        <span className="google-mark" aria-hidden="true">
                          G
                        </span>
                        <span>Continuer avec Google</span>
                      </button>

                      <div className="auth-divider" aria-hidden="true">
                        <span>ou par e-mail</span>
                      </div>
                    </>
                  )}
                </>
              )}

              {info && (
                <p className="notice" role="status">
                  {info}
                </p>
              )}
              {error && (
                <p className="notice danger" role="alert">
                  {error}
                </p>
              )}

              {mode === 'signin' && (
                <form className="auth-form" onSubmit={handleSignIn}>
                  <label>
                    Adresse e-mail
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      placeholder="nom@club.fr"
                    />
                  </label>
                  <label>
                    Mot de passe
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      placeholder="••••••••"
                    />
                  </label>
                  <div className="auth-form-actions">
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => switchMode('forgot-password')}
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                  <button type="submit" className="primary-cta" disabled={busy}>
                    {busy ? 'Connexion…' : 'Se connecter'}
                  </button>
                </form>
              )}

              {mode === 'signup' && (
                <form className="auth-form" onSubmit={handleSignUp}>
                  <label>
                    Nom ou prénom (optionnel)
                    <input
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={event => setName(event.target.value)}
                      placeholder="Théo Dupont"
                    />
                  </label>
                  <label>
                    Adresse e-mail
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      placeholder="nom@club.fr"
                    />
                  </label>
                  <label>
                    Mot de passe (8 caractères min.)
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      placeholder="••••••••"
                    />
                  </label>
                  <button type="submit" className="primary-cta" disabled={busy}>
                    {busy ? 'Création…' : 'Créer mon compte'}
                  </button>
                </form>
              )}

              {mode === 'verify-otp' && (
                <form className="auth-form" onSubmit={handleVerifyOtp}>
                  <p className="hint">
                    Saisissez le code envoyé à <strong>{email}</strong>.
                  </p>
                  <label>
                    Code de vérification
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={12}
                      value={otp}
                      onChange={event => setOtp(event.target.value)}
                      placeholder="123456"
                    />
                  </label>
                  <button type="submit" className="primary-cta" disabled={busy}>
                    {busy ? 'Vérification…' : 'Valider le code'}
                  </button>
                  <div className="auth-inline-links">
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy}
                      onClick={handleResendOtp}
                    >
                      Renvoyer un code
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => switchMode('signin')}
                    >
                      ← Retour
                    </button>
                  </div>
                </form>
              )}

              {mode === 'forgot-password' && !resetRequested && (
                <form className="auth-form" onSubmit={handleRequestReset}>
                  <label>
                    Adresse e-mail du compte
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      placeholder="nom@club.fr"
                    />
                  </label>
                  <button type="submit" className="primary-cta" disabled={busy}>
                    {busy ? 'Envoi…' : 'Envoyer le code de réinitialisation'}
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => switchMode('signin')}
                  >
                    ← Retour à la connexion
                  </button>
                </form>
              )}

              {mode === 'forgot-password' && resetRequested && (
                <form className="auth-form" onSubmit={handleConfirmReset}>
                  <label>
                    Code reçu par e-mail
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={otp}
                      onChange={event => setOtp(event.target.value)}
                      placeholder="123456"
                    />
                  </label>
                  <label>
                    Nouveau mot de passe (8 caractères min.)
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      placeholder="••••••••"
                    />
                  </label>
                  <button type="submit" className="primary-cta" disabled={busy}>
                    {busy ? 'Mise à jour…' : 'Réinitialiser le mot de passe'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
