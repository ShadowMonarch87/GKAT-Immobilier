import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Icon, Av, Bdg, ThemeToggle } from '../ui';
import NotificationBell from '../ui/NotificationBell';
import { ROLE_LBL } from '../../utils/helpers';

const ROLE_CLS = {
  ADMIN: 'bdg-red', PROPRIETAIRE: 'bdg-gold',
  CLIENT: 'bdg-blue', CLIENT_ACHETEUR: 'bdg-blue', CLIENT_LOCATAIRE: 'bdg-blue',
  AGENT_IMMOBILIER: 'bdg-neutral',
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [drop, setDrop]         = useState(false);
  const dropRef = useRef(null);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', h);
    return () => window.removeEventListener('scroll', h);
  }, []);

  useEffect(() => {
    const h = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setDrop(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  useEffect(() => { setDrop(false); }, [location.pathname]);

  const handleLogout = async () => { await logout(); setDrop(false); navigate('/'); };
  const isActive = path => location.pathname === path ? 'active' : '';
  const name = `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.username || '';
  const isProp = user?.role === 'PROPRIETAIRE';

  return (
    <nav className={`nav${scrolled ? ' scrolled' : ''}`}>
      <div className="nav-inner">

        {/* Logo */}
        <Link to="/" className="nav-logo" style={{ textDecoration: 'none' }}>
          <div className="nav-logo-mark">
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 16, fontWeight: 600, color: '#fff', letterSpacing: '-.02em' }}>G</span>
          </div>
          <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--ink)', letterSpacing: '.02em' }}>
            GKAT <span style={{ color: 'var(--gold)' }}>Immobilier</span>
          </span>
        </Link>

        {/* Links */}
        <div className="nav-links">
          {[['/', 'Accueil'], ['/biens', 'Propriétés'], ['/carte', 'Carte']].map(([path, label]) => (
            <Link key={path} to={path} style={{ textDecoration: 'none' }}>
              <button className={`nav-link ${isActive(path)}`}>{label}</button>
            </Link>
          ))}
        </div>

        {/* Right */}
        <div className="nav-right">
          <ThemeToggle />
          <NotificationBell />

          {/* CTA Publier for proprietaire */}
          {isProp && (
            <button
              className="btn btn-gold btn-sm"
              onClick={() => navigate('/dashboard?tab=new')}
              style={{ gap: 6, borderRadius: '.75rem' }}
            >
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Publier un bien
            </button>
          )}

          {user ? (
            <div ref={dropRef} style={{ position: 'relative' }}>
              <button
                onClick={() => setDrop(!drop)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '.375rem .75rem .375rem .375rem',
                  background: drop ? 'var(--bg2)' : 'var(--surface)',
                  border: '1px solid var(--line2)', borderRadius: '.875rem',
                  cursor: 'pointer', transition: 'all .18s',
                }}
              >
                <Av name={name} size={28} />
                <span style={{ color: 'var(--ink)', fontSize: '.8125rem', fontWeight: 500, maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.first_name || user.username}
                </span>
                <span style={{ color: 'var(--ink4)', fontSize: '.65rem', transition: 'transform .2s', transform: drop ? 'rotate(180deg)' : 'none', lineHeight: 1 }}>▼</span>
              </button>

              {drop && (
                <div style={{
                  position: 'absolute', right: 0, top: 'calc(100% + 8px)',
                  background: 'var(--surface)', border: '1px solid var(--line)',
                  borderRadius: '.875rem', width: 220,
                  boxShadow: '0 12px 40px rgba(0,0,0,.12)',
                  overflow: 'hidden', zIndex: 999,
                  animation: 'fadeUp .15s ease',
                }}>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
                    <div style={{ color: 'var(--ink)', fontSize: '.8125rem', fontWeight: 600, marginBottom: 4 }}>{name || user.username}</div>
                    <div style={{ color: 'var(--ink4)', fontSize: '.75rem', marginBottom: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</div>
                    <Bdg v={ROLE_CLS[user.role] || 'bdg-neutral'}>{ROLE_LBL[user.role] || user.role}</Bdg>
                  </div>

                  {[
                    { label: 'Tableau de bord', icon: 'chart',    path: '/dashboard' },
                    { label: 'Mon profil',       icon: 'settings', path: '/dashboard' },
                  ].map(item => (
                    <button
                      key={item.label}
                      onClick={() => { navigate(item.path); setDrop(false); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 16px', background: 'none', border: 'none', color: 'var(--ink3)', fontSize: '.8125rem', fontFamily: 'Jost,sans-serif', fontWeight: 500, cursor: 'pointer', transition: 'all .15s', textAlign: 'left' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    >
                      <Icon name={item.icon} size={14} />{item.label}
                    </button>
                  ))}

                  <div style={{ borderTop: '1px solid var(--line)' }}>
                    <button
                      onClick={handleLogout}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 16px', background: 'none', border: 'none', color: 'var(--red)', fontSize: '.8125rem', fontFamily: 'Jost,sans-serif', fontWeight: 500, cursor: 'pointer', transition: 'all .15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--red-bg)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    >
                      <Icon name="logout" size={14} />Déconnexion
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <Link to="/login"    style={{ textDecoration: 'none' }}><button className="btn btn-ghost">Connexion</button></Link>
              <Link to="/register" style={{ textDecoration: 'none' }}><button className="btn btn-dark">S'inscrire</button></Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
