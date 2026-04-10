import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle, toast } from '../../components/ui';
import { verify2FA } from '../../services/api';

export default function LoginPage() {
  const { login, setUser }  = useAuth();
  const navigate            = useNavigate();
  const location            = useLocation();
  const from                = location.state?.from || '/';

  const [u, setU]           = useState('');
  const [p, setP]           = useState('');
  const [loading, setLoading] = useState(false);

  // Étape 2FA
  const [step, setStep]       = useState('login'); // 'login' | '2fa'
  const [tempToken, setTempToken] = useState('');
  const [code, setCode]       = useState(['', '', '', '', '', '']);
  const [verifying, setVerifying] = useState(false);
  const inputRefs             = useRef([]);

  // Focus auto sur le premier champ 2FA
  useEffect(() => {
    if (step === '2fa') inputRefs.current[0]?.focus();
  }, [step]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!u.trim() || !p.trim()) { toast.e('Remplissez tous les champs'); return; }
    setLoading(true);
    try {
      const data = await login(u.trim(), p);
      if (data?.requires_2fa) {
        setTempToken(data.temp_token);
        setStep('2fa');
        return;
      }
      toast.s('Bienvenue sur GKAT Immobilier !');
      navigate(from, { replace: true });
    } catch (err) {
      toast.e(err.message || 'Identifiants incorrects');
    } finally {
      setLoading(false);
    }
  };

  // Gestion saisie code 2FA chiffre par chiffre
  const handleCodeChange = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...code];
    next[i] = val;
    setCode(next);
    if (val && i < 5) inputRefs.current[i + 1]?.focus();
    // Auto-submit quand les 6 chiffres sont saisis
    if (val && i === 5 && next.every(c => c !== '')) {
      submitCode(next.join(''));
    }
  };

  const handleCodeKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !code[i] && i > 0) {
      inputRefs.current[i - 1]?.focus();
    }
    if (e.key === 'Enter') {
      const full = code.join('');
      if (full.length === 6) submitCode(full);
    }
  };

  const handleCodePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setCode(pasted.split(''));
      submitCode(pasted);
    }
  };

  const submitCode = async (codeStr) => {
    if (verifying) return;
    setVerifying(true);
    try {
      const data = await verify2FA(tempToken, codeStr);
      // Stocker les vrais tokens
      localStorage.setItem('gkat_access', data.access);
      localStorage.setItem('gkat_refresh', data.refresh);
      if (data.user) setUser(data.user);
      toast.s('Authentification réussie !');
      navigate(from, { replace: true });
    } catch (err) {
      toast.e(err.message || 'Code invalide');
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const Logo = () => (
    <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: '1.5rem' }}>
        <div className="nav-logo-mark">
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 18, fontWeight: 600, color: '#fff' }}>G</span>
        </div>
        <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.5rem', color: 'var(--ink)' }}>
          GKAT <span style={{ color: 'var(--gold)' }}>Immobilier</span>
        </span>
      </div>
    </div>
  );

  // ── Étape 2FA ──
  if (step === '2fa') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: 420 }}>
          <Logo />

          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:56, height:56, borderRadius:16, background:'var(--blue-bg)', border:'1px solid var(--blue-bd)', marginBottom:'.75rem' }}>
              <svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="var(--blue)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2z"/>
                <path d="M7 11V7a5 5 0 0110 0v4"/>
              </svg>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 400, color: 'var(--ink)', letterSpacing: '-.03em', marginBottom: '.5rem' }}>
              Vérification 2FA
            </h1>
            <p style={{ color: 'var(--ink4)', fontSize: '.875rem', lineHeight: 1.6 }}>
              Entrez le code à 6 chiffres affiché dans votre application d'authentification (Google Authenticator, Authy…)
            </p>
          </div>

          {/* Champs code 6 chiffres */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: '1.5rem' }}>
            {code.map((c, i) => (
              <input
                key={i}
                ref={el => inputRefs.current[i] = el}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={c}
                onChange={e => handleCodeChange(i, e.target.value)}
                onKeyDown={e => handleCodeKeyDown(i, e)}
                onPaste={i === 0 ? handleCodePaste : undefined}
                style={{
                  width: 52, height: 60,
                  textAlign: 'center',
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  fontFamily: 'Jost, sans-serif',
                  border: `2px solid ${c ? 'var(--gold)' : 'var(--line2)'}`,
                  borderRadius: '.75rem',
                  background: 'var(--bg2)',
                  color: 'var(--ink)',
                  outline: 'none',
                  transition: 'border-color .15s',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            className="btn btn-dark btn-lg"
            disabled={verifying || code.join('').length < 6}
            onClick={() => submitCode(code.join(''))}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {verifying ? 'Vérification…' : 'Confirmer'}
          </button>

          <p style={{ textAlign: 'center', marginTop: '1.25rem', color: 'var(--ink4)', fontSize: '.8125rem', lineHeight: 1.6 }}>
            Vous pouvez aussi utiliser un code de secours (8 caractères hexadécimaux).
          </p>

          {/* Code de secours */}
          <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.875rem' }}>
            <p style={{ fontSize: '.8125rem', color: 'var(--ink3)', marginBottom: '.5rem', fontFamily: 'Jost,sans-serif' }}>
              Code de secours :
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="form-input"
                placeholder="XXXXXXXX"
                maxLength={8}
                style={{ fontFamily: 'monospace', letterSpacing: '.1em', textTransform: 'uppercase' }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && e.target.value.length === 8) submitCode(e.target.value);
                }}
              />
              <button
                type="button"
                className="btn btn-ghost"
                onClick={e => {
                  const input = e.target.previousSibling;
                  if (input.value.length === 8) submitCode(input.value);
                  else toast.e('Le code de secours fait 8 caractères');
                }}
              >
                OK
              </button>
            </div>
          </div>

          <p style={{ textAlign: 'center', marginTop: '1.5rem' }}>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--ink4)', fontSize: '.8125rem', cursor: 'pointer', textDecoration: 'underline' }}
              onClick={() => { setStep('login'); setCode(['', '', '', '', '', '']); }}
            >
              ← Retour à la connexion
            </button>
          </p>
        </div>
      </div>
    );
  }

  // ── Étape login normale ──
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <Logo />
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 400, color: 'var(--ink)', letterSpacing: '-.03em' }}>Connexion</h1>
          <p style={{ color: 'var(--ink4)', marginTop: 8, fontSize: '.875rem' }}>
            Démo&nbsp;: <span style={{ color: 'var(--gold)', fontWeight: 600 }}>admin</span>&nbsp;·&nbsp;
            <span style={{ color: 'var(--gold)', fontWeight: 600 }}>proprietaire</span>&nbsp;·&nbsp;
            <span style={{ color: 'var(--gold)', fontWeight: 600 }}>client</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label className="form-label">Identifiant</label>
            <input className="form-input" placeholder="nom d'utilisateur" value={u}
              onChange={e => setU(e.target.value)} autoComplete="username" required />
          </div>
          <div>
            <label className="form-label">Mot de passe</label>
            <input className="form-input" type="password" placeholder="••••••••" value={p}
              onChange={e => setP(e.target.value)} autoComplete="current-password" required />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '.8125rem', color: 'var(--ink3)' }}>Thème&nbsp;:</span>
              <ThemeToggle />
            </div>
            <Link to="/forgot-password" style={{ fontSize: '.8125rem', color: 'var(--gold)', textDecoration: 'none' }}>
              Mot de passe oublié ?
            </Link>
          </div>

          <button type="submit" className="btn btn-dark btn-lg" disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--ink3)', fontSize: '.875rem' }}>
          Pas encore de compte ?{' '}
          <Link to="/register" style={{ color: 'var(--gold)', fontWeight: 600, textDecoration: 'none' }}>S'inscrire</Link>
        </p>
        <p style={{ textAlign: 'center', marginTop: '.75rem' }}>
          <Link to="/" style={{ color: 'var(--ink4)', fontSize: '.8125rem', textDecoration: 'none' }}>← Retour à l'accueil</Link>
        </p>
      </div>
    </div>
  );
}
