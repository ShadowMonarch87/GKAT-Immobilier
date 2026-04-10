import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/ui';
import { registerApi } from '../../services/api';

// ℹ️ AGENT_IMMOBILIER est créé par l'admin Django directement
// Les utilisateurs s'inscrivent uniquement comme client ou propriétaire
const ROLES = [
  ['CLIENT',       'Client',        'Je cherche à acheter ou louer un bien'],
  ['PROPRIETAIRE', 'Propriétaire',  'Je veux vendre ou louer mon bien'],
];

export default function RegisterPage() {
  const { setUser } = useAuth();
  const navigate    = useNavigate();
  const [loading, setLoading] = useState(false);
  const [f, setF]   = useState({
    first_name: '', last_name: '', email: '',
    username: '', password: '', password2: '',
    role: 'CLIENT_ACHETEUR', telephone: '',
  });
  const up = k => e => setF(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (f.password !== f.password2) { toast.e('Les mots de passe ne correspondent pas'); return; }
    if (f.password.length < 8)      { toast.e('Mot de passe trop court (8 caractères min.)'); return; }
    setLoading(true);
    try {
      const data = await registerApi(f);
      if (data?.user) setUser(data.user);
      toast.s('Compte créé — Bienvenue sur GKAT Immobilier !');
      navigate('/');   // ✅ Vers l'accueil, pas le dashboard
    } catch (err) {
      if (err.data && typeof err.data === 'object') {
        const messages = Object.entries(err.data)
          .map(([field, msgs]) => `${field} : ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
          .join(' · ');
        toast.e(messages || err.message);
      } else {
        toast.e(err.message || 'Erreur lors de la création du compte');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: 520 }}>

        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
            <div className="nav-logo-mark">
              <span style={{ fontFamily: 'Georgia,serif', fontSize: 18, fontWeight: 600, color: '#fff' }}>G</span>
            </div>
            <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.5rem', color: 'var(--ink)' }}>
              GKAT <span style={{ color: 'var(--gold)' }}>Immobilier</span>
            </span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 400, color: 'var(--ink)', letterSpacing: '-.03em' }}>Créer un compte</h1>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Choix du rôle en premier — plus clair pour l'utilisateur */}
          <div>
            <label className="form-label">Je suis *</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              {ROLES.map(([v, l, desc]) => (
                <button key={v} type="button" onClick={() => setF(p => ({ ...p, role: v }))}
                  style={{
                    padding: '.875rem 1rem', borderRadius: '.75rem', textAlign: 'left',
                    border: `1.5px solid ${f.role === v ? 'var(--gold)' : 'var(--line2)'}`,
                    background: f.role === v ? 'var(--gold-bg)' : 'var(--surface)',
                    cursor: 'pointer', transition: 'all .18s',
                  }}>
                  <div style={{ fontWeight: 600, color: f.role === v ? 'var(--gold)' : 'var(--ink)', fontSize: '.875rem', fontFamily: 'Jost,sans-serif' }}>{l}</div>
                  <div style={{ fontSize: '.8125rem', color: 'var(--ink4)', marginTop: 2, fontFamily: 'Jost,sans-serif' }}>{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <div><label className="form-label">Prénom *</label>
              <input className="form-input" value={f.first_name} onChange={up('first_name')} required />
            </div>
            <div><label className="form-label">Nom *</label>
              <input className="form-input" value={f.last_name} onChange={up('last_name')} required />
            </div>
          </div>

          <div><label className="form-label">Email *</label>
            <input className="form-input" type="email" value={f.email} onChange={up('email')} required />
          </div>

          <div className="grid-2">
            <div>
              <label className="form-label">Nom d'utilisateur *</label>
              <input className="form-input" value={f.username} onChange={up('username')}
                placeholder="Sans espaces ni accents" required />
            </div>
            <div>
              <label className="form-label">Téléphone</label>
              <input className="form-input" value={f.telephone} onChange={up('telephone')}
                placeholder="+228 90 00 00 00" />
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="form-label">Mot de passe * <span style={{ color: 'var(--ink4)', fontWeight: 400 }}>(8 min)</span></label>
              <input className="form-input" type="password" value={f.password} onChange={up('password')}
                autoComplete="new-password" required minLength={8} />
            </div>
            <div>
              <label className="form-label">Confirmer *</label>
              <input className="form-input" type="password" value={f.password2} onChange={up('password2')}
                autoComplete="new-password" required minLength={8} />
            </div>
          </div>

          <button type="submit" className="btn btn-dark btn-lg" disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
            {loading ? 'Création du compte…' : 'Créer mon compte'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--ink3)', fontSize: '.875rem' }}>
          Déjà inscrit ?{' '}
          <Link to="/login" style={{ color: 'var(--gold)', fontWeight: 600, textDecoration: 'none' }}>Se connecter</Link>
        </p>
      </div>
    </div>
  );
}
