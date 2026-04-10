import { useState, useEffect, useRef } from 'react';
import { Icon } from '../ui';

// URL de la collection Kuula officielle GKAT Immobilier
const GKAT_KUULA_URL = 'https://kuula.co/share/collection/7YykL?fs=1&vr=1&zoom=1&sd=1&initload=0&thumbs=1&info=0&logo=1&logosize=162';

const KUULA_ROOMS = [
  { id: 'gkat',    label: 'Visite GKAT', icon: 'home',     kuulaUrl: GKAT_KUULA_URL },
  { id: 'salon',   label: 'Salon',       icon: 'sofa',     kuulaUrl: GKAT_KUULA_URL },
  { id: 'chambre', label: 'Chambre',     icon: 'bed',      kuulaUrl: GKAT_KUULA_URL },
  { id: 'ext',     label: 'Extérieur',   icon: 'exterior', kuulaUrl: GKAT_KUULA_URL },
];

/**
 * KuulaViewer
 * - Sans props : affiche le sélecteur de pièces (mode complet)
 * - Avec prop `url` : affiche directement cette URL (mode simple, page d'accueil)
 */
export default function KuulaViewer({ url }) {
  const [room, setRoom]       = useState(KUULA_ROOMS[0].id);
  const [loaded, setLoaded]   = useState(false);
  const [errored, setErrored] = useState(false);
  const iframeRef             = useRef(null);

  // Mode simple : une seule URL fournie en prop
  const simpleMode = Boolean(url);
  const activeUrl  = simpleMode ? url : (KUULA_ROOMS.find(r => r.id === room)?.kuulaUrl || GKAT_KUULA_URL);
  const activeKey  = simpleMode ? 'simple' : room;

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [activeKey]);

  useEffect(() => {
    if (loaded || errored) return;
    const t = setTimeout(() => { if (!loaded) setErrored(true); }, 10000);
    return () => clearTimeout(t);
  }, [activeKey, loaded, errored]);

  return (
    <div className="kuula-wrap">
      <div className="kuula-iframe-row">
        {/* Spinner */}
        {!loaded && !errored && (
          <div className="kuula-loading">
            <div className="kuula-spinner" />
            <span style={{
              color: 'rgba(255,255,255,.65)', fontFamily: 'Jost,sans-serif',
              fontSize: '.8rem', fontWeight: 500, letterSpacing: '.05em',
              textTransform: 'uppercase', marginTop: 8,
            }}>
              Chargement de la visite…
            </span>
          </div>
        )}

        {/* Erreur de chargement */}
        {errored && (
          <div className="kuula-loading" style={{ background: 'rgba(26,23,20,.95)' }}>
            <div style={{ textAlign: 'center', padding: '1.5rem', maxWidth: 380 }}>
              <Icon name="camera" size={36} color="rgba(255,255,255,.5)" />
              <p style={{ color: '#fff', fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', marginBottom: '.75rem', marginTop: '1rem' }}>
                Visite 360° indisponible
              </p>
              <p style={{ color: 'rgba(255,255,255,.5)', fontSize: '.8125rem', lineHeight: 1.6, fontFamily: 'Jost,sans-serif' }}>
                Vérifiez votre connexion ou réessayez plus tard.
              </p>
              <a href="https://kuula.co/share/collection/7YykL" target="_blank" rel="noreferrer"
                style={{ display: 'inline-block', marginTop: '1rem', padding: '.5rem 1.25rem', background: '#A8834A', color: '#fff', borderRadius: '.625rem', textDecoration: 'none', fontFamily: 'Jost,sans-serif', fontSize: '.875rem', fontWeight: 500 }}>
                Ouvrir sur Kuula.co →
              </a>
            </div>
          </div>
        )}

        {/* Iframe Kuula */}
        <iframe
          ref={iframeRef}
          key={activeKey}
          className="kuula-iframe"
          src={activeUrl}
          title="Visite 360° GKAT Immobilier"
          allowFullScreen
          allow="xr-spatial-tracking; gyroscope; accelerometer"
          scrolling="no"
          onLoad={() => { setLoaded(true); setErrored(false); }}
          onError={() => setErrored(true)}
          style={{ opacity: loaded ? 1 : 0, transition: 'opacity .4s', pointerEvents: loaded ? 'auto' : 'none' }}
        />
      </div>

      {/* Sélecteur de pièces (masqué en mode simple) */}
      {!simpleMode && (
        <div className="kuula-rooms">
          {KUULA_ROOMS.map(r => (
            <button
              key={r.id}
              className={`kuula-room-btn${room === r.id ? ' on' : ''}`}
              onClick={() => setRoom(r.id)}
            >
              <Icon name={r.icon} size={14} color="currentColor" /> {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
