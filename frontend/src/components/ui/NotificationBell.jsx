import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getNotifications, getNotifCount, marquerLue, marquerToutesLues } from '../../services/api';
import { Icon } from './index';

// Icône SVG inline par type de notification
function NotifIcon({ type }) {
  const map = {
    NOUVELLE_DEMANDE_VISITE: 'calendar',
    VISITE_CONFIRMEE:        'check',
    VISITE_ANNULEE:          'x',
    PAIEMENT_RECU:           'wallet',
    NOUVELLE_INSCRIPTION:    'user',
    NOUVELLE_CONNEXION:      'lock',
    BIEN_PUBLIE:             'home',
    NOUVEAU_BIEN:            'home',
    NOUVEAU_AVIS:            'star',
    RESERVATION_RECUE:       'calendar',
    RESERVATION_CONFIRMEE:   'check',
    RESERVATION_ANNULEE:     'x',
    LITIGE_OUVERT:           'warning',
    default:                 'bell',
  };
  const name = map[type] || map.default;
  const colorMap = {
    check: 'var(--green)', x: 'var(--red)', warning: 'var(--gold)',
    wallet: 'var(--gold)', lock: 'var(--blue)', home: 'var(--ink3)',
    calendar: 'var(--blue)', star: 'var(--gold)', user: 'var(--ink3)',
    bell: 'var(--ink3)',
  };
  return (
    <span style={{
      width: 32, height: 32, borderRadius: 8, flexShrink: 0, marginTop: 2,
      background: 'var(--bg2)', border: '1px solid var(--line)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <Icon name={name} size={15} color={colorMap[name] || 'var(--ink3)'} />
    </span>
  );
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `il y a ${d}j`;
  if (h > 0) return `il y a ${h}h`;
  if (m > 0) return `il y a ${m}min`;
  return "à l'instant";
}

export default function NotificationBell() {
  const { user }             = useAuth();
  const [open, setOpen]      = useState(false);
  const [count, setCount]    = useState(0);
  const [notifs, setNotifs]  = useState([]);
  const [loading, setLoading]= useState(false);
  const dropRef              = useRef(null);
  const intervalRef          = useRef(null);

  // Poll notification count every 15s
  const pollCount = useCallback(() => {
    if (!user) return;
    getNotifCount().then(d => setCount(d.non_lues || 0)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    pollCount();
    intervalRef.current = setInterval(pollCount, 15000);
    return () => clearInterval(intervalRef.current);
  }, [user, pollCount]);

  // Close on outside click
  useEffect(() => {
    const h = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const handleOpen = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    setLoading(true);
    try {
      const data = await getNotifications();
      setNotifs(Array.isArray(data) ? data : data.results || []);
    } catch {}
    finally { setLoading(false); }
  };

  const handleMarquerLue = async (id) => {
    try {
      await marquerLue(id);
      setNotifs(n => n.map(x => x.id === id ? { ...x, lue: true } : x));
      setCount(c => Math.max(0, c - 1));
    } catch {}
  };

  const handleToutLire = async () => {
    try {
      await marquerToutesLues();
      setNotifs(n => n.map(x => ({ ...x, lue: true })));
      setCount(0);
    } catch {}
  };

  if (!user) return null;

  return (
    <div ref={dropRef} style={{ position: 'relative' }}>
      <button
        onClick={handleOpen}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink3)', padding: 6, borderRadius: '.5rem', position: 'relative', transition: 'all .18s' }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg2)'}
        onMouseLeave={e => e.currentTarget.style.background = 'none'}
        title="Notifications"
      >
        {/* Bell icon */}
        <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 01-3.46 0" />
        </svg>
        {count > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            background: 'var(--red)', color: '#fff',
            borderRadius: '50%', width: count > 9 ? 18 : 16, height: count > 9 ? 18 : 16,
            fontSize: '.6rem', fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '2px solid var(--surface)',
            fontFamily: 'Jost,sans-serif',
          }}>
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', right: 0, top: 'calc(100% + 8px)',
          background: 'var(--surface)', border: '1px solid var(--line)',
          borderRadius: '1rem', width: 340, maxHeight: 480,
          boxShadow: '0 12px 40px rgba(0,0,0,.15)',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
          zIndex: 999, animation: 'fadeUp .15s ease',
        }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
            <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.0625rem', color: 'var(--ink)' }}>
              Notifications {count > 0 && <span style={{ background: 'var(--red)', color: '#fff', borderRadius: 999, fontSize: '.65rem', padding: '1px 6px', fontFamily: 'Jost', fontWeight: 700, marginLeft: 6 }}>{count}</span>}
            </span>
            {count > 0 && (
              <button type="button" onClick={handleToutLire} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontSize: '.75rem', cursor: 'pointer', fontFamily: 'Jost,sans-serif', fontWeight: 500 }}>
                Tout marquer lu
              </button>
            )}
          </div>

          {/* List */}
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
                Chargement…
              </div>
            ) : notifs.length === 0 ? (
              <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
                <Icon name="bell" size={32} color="var(--ink4)" />
                <p style={{ marginTop: 8 }}>Aucune notification</p>
              </div>
            ) : (
              notifs.map(n => (
                <div
                  key={n.id}
                  onClick={() => !n.lue && handleMarquerLue(n.id)}
                  style={{
                    display: 'flex', gap: 12, padding: '12px 16px',
                    borderBottom: '1px solid var(--line)',
                    background: n.lue ? 'transparent' : 'var(--blue-bg)',
                    cursor: n.lue ? 'default' : 'pointer',
                    transition: 'background .15s',
                  }}
                  onMouseEnter={e => { if (!n.lue) e.currentTarget.style.background = 'var(--bg2)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = n.lue ? 'transparent' : 'var(--blue-bg)'; }}
                >
                  <NotifIcon type={n.type_notification} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '.8125rem', fontWeight: 600, color: 'var(--ink)', fontFamily: 'Jost,sans-serif', marginBottom: 2 }}>
                      {n.titre}
                    </div>
                    <div style={{ fontSize: '.75rem', color: 'var(--ink3)', lineHeight: 1.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {n.message}
                    </div>
                    <div style={{ fontSize: '.6875rem', color: 'var(--ink4)', marginTop: 4, fontFamily: 'Jost,sans-serif' }}>
                      {timeAgo(n.date_creation)}
                    </div>
                  </div>
                  {!n.lue && <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--blue)', flexShrink: 0, marginTop: 6 }} />}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
