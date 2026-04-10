import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '../../components/ui';
import { demanderResetPassword, confirmerResetPassword } from '../../services/api';

export default function ForgotPasswordPage() {
  const [step, setStep]       = useState('email'); // 'email' | 'confirm' | 'done'
  const [email, setEmail]     = useState('');
  const [token, setToken]     = useState('');
  const [pwd,   setPwd]       = useState('');
  const [pwd2,  setPwd2]      = useState('');
  const [loading, setLoading] = useState(false);
  const [debugToken, setDebugToken] = useState('');

  const handleEmail = async (e) => {
    e.preventDefault();
    if (!email.trim()) { toast.e('Entrez votre email'); return; }
    setLoading(true);
    try {
      const res = await demanderResetPassword(email.trim());
      if (res.debug_token) setDebugToken(res.debug_token);
      toast.s('Si cet email existe, un lien vous a été envoyé.');
      setStep('confirm');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!token.trim()) { toast.e('Entrez le token reçu par email'); return; }
    if (pwd !== pwd2)  { toast.e('Les mots de passe ne correspondent pas'); return; }
    if (pwd.length < 8){ toast.e('8 caractères minimum'); return; }
    setLoading(true);
    try {
      await confirmerResetPassword(token.trim(), pwd, pwd2);
      toast.s('Mot de passe réinitialisé !');
      setStep('done');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: '1.25rem' }}>
            <div className="nav-logo-mark">
              <span style={{ fontFamily: 'Georgia,serif', fontSize: 18, fontWeight: 600, color: '#fff' }}>G</span>
            </div>
            <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.5rem', color: 'var(--ink)' }}>
              GKAT <span style={{ color: 'var(--gold)' }}>Immobilier</span>
            </span>
          </div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 400, color: 'var(--ink)', letterSpacing: '-.02em' }}>
            {step === 'done' ? 'Mot de passe réinitialisé' : 'Mot de passe oublié'}
          </h1>
        </div>

        {step === 'email' && (
          <form onSubmit={handleEmail} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ color: 'var(--ink3)', fontSize: '.875rem', textAlign: 'center', marginBottom: '.5rem' }}>
              Entrez votre email et nous vous enverrons un lien de réinitialisation.
            </p>
            <div>
              <label className="form-label">Adresse email</label>
              <input className="form-input" type="email" placeholder="votre@email.com"
                value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-dark btn-lg" disabled={loading}
              style={{ width: '100%', justifyContent: 'center' }}>
              {loading ? 'Envoi…' : 'Envoyer le lien'}
            </button>
          </form>
        )}

        {step === 'confirm' && (
          <form onSubmit={handleConfirm} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ color: 'var(--ink3)', fontSize: '.875rem', textAlign: 'center', marginBottom: '.5rem' }}>
              Entrez le token reçu par email et choisissez un nouveau mot de passe.
            </p>
            {debugToken && (
              <div style={{ background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', borderRadius: '.75rem', padding: '.875rem', fontSize: '.8125rem', color: 'var(--gold)', fontFamily: 'DM Mono,monospace,Jost' }}>
                <strong>Token de démo&nbsp;:</strong><br />
                <span style={{ wordBreak: 'break-all', fontWeight: 600 }}>{debugToken}</span>
              </div>
            )}
            <div>
              <label className="form-label">Token reçu par email</label>
              <input className="form-input" placeholder="Coller le token ici"
                value={token} onChange={e => setToken(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Nouveau mot de passe</label>
              <input className="form-input" type="password" placeholder="8 caractères minimum"
                value={pwd} onChange={e => setPwd(e.target.value)} required minLength={8} />
            </div>
            <div>
              <label className="form-label">Confirmer le mot de passe</label>
              <input className="form-input" type="password" placeholder="••••••••"
                value={pwd2} onChange={e => setPwd2(e.target.value)} required minLength={8} />
            </div>
            <button type="submit" className="btn btn-dark btn-lg" disabled={loading}
              style={{ width: '100%', justifyContent: 'center' }}>
              {loading ? 'Réinitialisation…' : 'Réinitialiser le mot de passe'}
            </button>
            <button type="button" className="btn btn-ghost"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setStep('email')}>
              ← Recommencer
            </button>
          </form>
        )}

        {step === 'done' && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--green-bg)', border: '2px solid var(--green-bd)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', fontSize: '1.5rem' }}>
              ✓
            </div>
            <p style={{ color: 'var(--ink3)', marginBottom: '1.5rem' }}>
              Votre mot de passe a été réinitialisé avec succès.
            </p>
            <Link to="/login">
              <button className="btn btn-dark btn-lg" style={{ justifyContent: 'center' }}>
                Se connecter
              </button>
            </Link>
          </div>
        )}

        <p style={{ textAlign: 'center', marginTop: '1.5rem' }}>
          <Link to="/login" style={{ color: 'var(--ink4)', fontSize: '.8125rem', textDecoration: 'none' }}>
            ← Retour à la connexion
          </Link>
        </p>
      </div>
    </div>
  );
}
