import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../../components/ui';
import BienCard from '../../components/bien/BienCard';
import BienDetail from '../../components/bien/BienDetail';
import PropertyMap from '../../components/map/PropertyMap';
import KuulaViewer from '../../components/viewer/KuulaViewer';
import { getBiens } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

// Coordonnées de démo pour les biens (Lomé et environs)
const DEMO_COORDS = [
  { lat: 6.1375, lng: 1.2123 },
  { lat: 6.1499, lng: 1.2310 },
  { lat: 6.1200, lng: 1.1950 },
  { lat: 6.1650, lng: 1.2450 },
  { lat: 6.0900, lng: 1.2700 },
  { lat: 6.2100, lng: 1.1800 },
];

const KUULA_URL = 'https://kuula.co/share/collection/7YykL?fs=1&vr=1&zoom=1&sd=1&initload=0&thumbs=1&info=0&logo=1&logosize=162';

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab]           = useState('VENTE');
  const [q, setQ]               = useState('');
  const [detail, setDetail]     = useState(null);
  const [biens, setBiens]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [kuulaModal, setKuulaModal] = useState(false);

  useEffect(() => {
    getBiens('?statut=DISPONIBLE&ordering=-date_publication&page=1')
      .then(d => {
        const list = (d?.results || d || []).slice(0, 6);
        // Utiliser les vraies coords GPS, sinon coordonnées de démo (Lomé)
        const withCoords = list.map((b, i) => ({
          ...b,
          lat: b.latitude  ? parseFloat(b.latitude)  : DEMO_COORDS[i % DEMO_COORDS.length].lat,
          lng: b.longitude ? parseFloat(b.longitude) : DEMO_COORDS[i % DEMO_COORDS.length].lng,
        }));
        setBiens(withCoords);
      })
      .catch(() => setBiens([]))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (q)   params.append('q', q);
    if (tab) params.append('tx', tab);
    navigate('/biens?' + params.toString());
  };

  return (
    <div>
      {/* ── HERO ── */}
      <section className="hero" style={{ paddingTop: 68 }}>
        <div className="hero-bg-img">
          <img
            src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1600&q=50"
            alt="" loading="lazy"
          />
          <div className="hero-grid" />
        </div>

        <div className="hero-content container fu">
          <div className="hero-eyebrow">
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', display: 'inline-block' }} />
            GKAT Immobilier — Votre partenaire au Togo
          </div>
          <h1 className="hero-title">
            Trouvez le bien<br /><em>de vos </em><strong>rêves</strong>
          </h1>
          <p className="hero-sub">
            Des centaines de propriétés vérifiées au Togo. Visites 360° Kuula. Transactions sécurisées.
          </p>

          <div className="search-bar fu d2">
            <div className="search-tabs">
              {[['VENTE', 'Acheter'], ['LOCATION', 'Louer'], ['', 'Tout']].map(([v, l]) => (
                <button
                  key={v}
                  className={`search-tab${tab === v ? ' active' : ''}`}
                  onClick={() => setTab(v)}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="search-input-inner">
              <Icon name="map" size={16} color="var(--ink4)" />
              <input
                placeholder="Ville, quartier…" value={q}
                onChange={e => setQ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
              />
              {q && <button type="button" onClick={() => setQ('')} style={{ background: 'none', border: 'none', color: 'var(--ink4)', cursor: 'pointer', fontSize: '1.1rem' }}>×</button>}
            </div>
            <button type="button" className="btn btn-dark" onClick={handleSearch}>
              <Icon name="search" size={15} color="var(--bg)" />Rechercher
            </button>
          </div>

          <div className="hero-stats fu d4">
            {[['500+', 'Propriétés'], ['98%', 'Satisfaction'], ['1Md FCFA', 'Transactions'], ['10 ans', 'Expertise']].map(([v, l]) => (
              <div key={l}>
                <div className="hero-stat-val">{v}</div>
                <div className="hero-stat-lbl">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── VISITE 360° ── */}
      <section className="section sec-alt">
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4rem', alignItems: 'center' }}>
            <div>
              <div className="sec-eyebrow">Innovation</div>
              <h2 className="sec-title" style={{ marginBottom: '1rem' }}>Visitez en 360° avec Kuula</h2>
              <p style={{ color: 'var(--ink3)', lineHeight: 1.8, fontSize: '.9375rem', fontWeight: 300, marginBottom: '1.5rem' }}>
                Notre intégration Kuula vous permet d'explorer chaque pièce de la propriété en panorama 360° haute résolution. Naviguez entre les pièces sans quitter votre écran.
              </p>
              {['Panoramas haute résolution', 'Navigation de pièce en pièce', 'Compatible mobile et VR', 'Intégré sur tous les biens'].map(f => (
                <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--green-bg)', border: '1px solid var(--green-bd)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon name="check" size={10} color="var(--green)" />
                  </div>
                  <span style={{ color: 'var(--ink3)', fontSize: '.875rem', fontWeight: 300 }}>{f}</span>
                </div>
              ))}
              <button type="button" className="btn btn-dark btn-lg" style={{ marginTop: '1rem' }} onClick={() => setKuulaModal(true)}>
                <Icon name="vr" size={16} color="var(--bg)" /> Essayer en 360° avec Kuula
              </button>
            </div>
            <div style={{ borderRadius: '1.25rem', overflow: 'hidden', height: 420, border: '1px solid var(--line)', boxShadow: 'var(--hover-shadow)' }}>
              <KuulaViewer url={KUULA_URL} />
            </div>
          </div>
        </div>
      </section>

      {/* ── BIENS EN VEDETTE ── */}
      <section className="section">
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div className="sec-eyebrow">Sélection</div>
              <h2 className="sec-title">Propriétés en vedette</h2>
            </div>
            <button type="button" className="btn btn-outline" onClick={() => navigate('/biens')}>Voir tout →</button>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
              Chargement des propriétés…
            </div>
          ) : biens.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--bg2)', borderRadius: '1rem', border: '1px solid var(--line)', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
              <p style={{ fontSize: '1.125rem', color: 'var(--ink)', marginBottom: '.5rem' }}>Aucune propriété disponible</p>
              <p>Publiez le premier bien ou vérifiez que le backend est démarré.</p>
            </div>
          ) : (
            <div className="prop-grid">
              {biens.map(b => <BienCard key={b.id} bien={b} onOpen={setDetail} />)}
            </div>
          )}
        </div>
      </section>

      {/* ── CARTE ── */}
      {biens.length > 0 && (
        <section className="section sec-alt">
          <div className="container">
            <div style={{ marginBottom: '2rem' }}>
              <div className="sec-eyebrow">Géolocalisation</div>
              <h2 className="sec-title">Explorer sur la carte</h2>
            </div>
            <div style={{ height: 460, borderRadius: '1.25rem', overflow: 'hidden', border: '1px solid var(--line)', boxShadow: 'var(--card-shadow)' }}>
              <PropertyMap
                biens={biens}
                height="460px"
                onMarkerClick={id => setDetail(biens.find(b => b.id === id))}
              />
            </div>
          </div>
        </section>
      )}

      {/* ── SERVICES ── */}
      <section className="section">
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <div className="sec-eyebrow">Services</div>
            <h2 className="sec-title">Pourquoi GKAT Immobilier ?</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: '1.5rem' }}>
            {[
              { i: 'shield', c: 'var(--green)', l: 'Transactions sécurisées',  d: "Système d'escrow protégé. Votre argent est sécurisé à chaque étape de la transaction." },
              { i: 'vr',     c: 'var(--gold)',  l: 'Visites 360° Kuula',        d: "Panoramas immersifs haute résolution. Naviguez de pièce en pièce depuis chez vous." },
              { i: 'star',   c: 'var(--blue)',  l: 'Avis certifiés',            d: "Seuls les visiteurs ayant effectué une visite physique vérifiée peuvent noter un bien." },
            ].map(f => (
              <div key={f.l} className="card card-hover" style={{ padding: '2rem' }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: `${f.c}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
                  <Icon name={f.i} size={24} color={f.c} />
                </div>
                <h3 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--ink)', marginBottom: 8, fontWeight: 500 }}>{f.l}</h3>
                <p style={{ color: 'var(--ink3)', fontSize: '.875rem', lineHeight: 1.7, fontWeight: 300 }}>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="section sec-alt">
        <div className="container" style={{ maxWidth: 820 }}>
          <div style={{ textAlign: 'center', padding: '3rem 2rem', background: '#1A1714', borderRadius: '1.5rem', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px)', backgroundSize: '60px 60px' }} />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <Icon name="building" size={40} color="var(--gold)" />
              <h2 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '2.5rem', color: '#F0EBE0', margin: '1rem 0 .75rem', fontWeight: 400 }}>
                Vous êtes propriétaire ?
              </h2>
              <p style={{ color: 'rgba(255,255,255,.5)', maxWidth: 460, margin: '0 auto 2rem', fontSize: '.9375rem', fontWeight: 300, lineHeight: 1.75 }}>
                Publiez votre bien et accédez à notre réseau de clients qualifiés.
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-gold btn-xl" onClick={() => navigate(user ? '/dashboard?tab=new' : '/register')}>
                  Publier mon bien
                </button>
                <button
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '.5rem', background: 'rgba(255,255,255,.1)', color: '#F0EBE0', border: '1px solid rgba(255,255,255,.2)', borderRadius: '.875rem', padding: '1.125rem 2.75rem', fontSize: '1.0625rem', fontFamily: 'Jost,sans-serif', fontWeight: 500, cursor: 'pointer' }}
                  onClick={() => navigate('/biens')}
                >
                  Explorer les biens
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ background: '#1A1714', borderTop: '1px solid rgba(255,255,255,.1)', padding: '3rem 0' }}>
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '2rem', marginBottom: '2rem' }}>
            {/* Brand */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
                <div className="nav-logo-mark"><span style={{ fontFamily: 'Georgia,serif', fontSize: 14, fontWeight: 600, color: '#fff' }}>G</span></div>
                <span style={{ fontFamily: 'Cormorant Garamond,serif', color: 'rgba(255,255,255,.9)', fontSize: '1.125rem' }}>GKAT Immobilier</span>
              </div>
              <p style={{ color: 'rgba(255,255,255,.45)', fontSize: '.8125rem', lineHeight: 1.65, fontFamily: 'Jost,sans-serif' }}>
                Plateforme immobilière de prestige au Togo. Acheter, louer, vendre en toute sécurité.
              </p>
            </div>
            {/* Navigation */}
            <div>
              <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.65rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: '.875rem', fontFamily: 'Jost,sans-serif' }}>Navigation</div>
              {[['/', 'Accueil'], ['/biens', 'Propriétés'], ['/carte', 'Carte interactive'], ['/register', 'Créer un compte']].map(([p, l]) => (
                <div key={p} style={{ marginBottom: 8 }}>
                  <a href={p} style={{ color: 'rgba(255,255,255,.65)', fontSize: '.875rem', textDecoration: 'none', fontFamily: 'Jost,sans-serif', transition: 'color .15s' }}
                    onMouseEnter={e => e.target.style.color = '#fff'}
                    onMouseLeave={e => e.target.style.color = 'rgba(255,255,255,.65)'}>{l}</a>
                </div>
              ))}
            </div>
            {/* Infos */}
            <div>
              <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.65rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: '.875rem', fontFamily: 'Jost,sans-serif' }}>Informations</div>
              {[['/paiements-info', 'Mode de paiement'], ['#', 'Contact'], ['#', 'CGU']].map(([p, l]) => (
                <div key={l} style={{ marginBottom: 8 }}>
                  <a href={p} style={{ color: 'rgba(255,255,255,.65)', fontSize: '.875rem', textDecoration: 'none', fontFamily: 'Jost,sans-serif' }}
                    onMouseEnter={e => e.target.style.color = '#fff'}
                    onMouseLeave={e => e.target.style.color = 'rgba(255,255,255,.65)'}>{l}</a>
                </div>
              ))}
            </div>
            {/* Tech */}
            <div>
              <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.65rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: '.875rem', fontFamily: 'Jost,sans-serif' }}>Technologies</div>
              {['Django REST Framework', 'React 18 + Vite', 'Leaflet + OpenStreetMap', 'Kuula 360°', 'ECharts Analytics', 'Paiements simulés'].map(t => (
                <div key={t} style={{ color: 'rgba(255,255,255,.4)', fontSize: '.8125rem', marginBottom: 6, fontFamily: 'Jost,sans-serif' }}>{t}</div>
              ))}
            </div>
          </div>
          <div style={{ borderTop: '1px solid rgba(255,255,255,.08)', paddingTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <p style={{ color: 'rgba(255,255,255,.35)', fontSize: '.8125rem', fontFamily: 'Jost,sans-serif' }}>
              © 2025 GKAT Immobilier — Lomé, Togo
            </p>
            <p style={{ color: 'rgba(255,255,255,.25)', fontSize: '.75rem', fontFamily: 'Jost,sans-serif' }}>
              Paiements en mode test — Aucune vraie transaction
            </p>
          </div>
        </div>
      </footer>

      {detail && <BienDetail bien={detail} onClose={() => setDetail(null)} />}

      {/* ── MODAL KUULA 360° ── */}
      {kuulaModal && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setKuulaModal(false)}
        >
          <div
            style={{ position: 'relative', width: '100%', maxWidth: 1000, height: '80vh', borderRadius: '1.25rem', overflow: 'hidden', background: '#111' }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setKuulaModal(false)}
              style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, background: 'rgba(0,0,0,.6)', border: 'none', color: '#fff', borderRadius: '50%', width: 36, height: 36, fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              aria-label="Fermer"
            >
              ×
            </button>
            <iframe
              src={KUULA_URL}
              title="Visite 360° GKAT Immobilier"
              style={{ width: '100%', height: '100%', border: 'none' }}
              allowFullScreen
              allow="xr-spatial-tracking; gyroscope; accelerometer"
            />
          </div>
        </div>
      )}
    </div>
  );
}
