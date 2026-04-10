import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/ui';
import BienCard from '../../components/bien/BienCard';
import BienDetail from '../../components/bien/BienDetail';
import PropertyMap from '../../components/map/PropertyMap';
import { getBiens } from '../../services/api';

// Exact field names from BienFilter
const TYPE_BIEN_OPTIONS = [
  ['', 'Tout type'],
  ['MAISON', 'Maison'],
  ['APPARTEMENT', 'Appartement'],
  ['TERRAIN', 'Terrain'],
];

export default function BiensPage() {
  const [searchParams] = useSearchParams();

  const [biens, setBiens]     = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail]   = useState(null);
  const [view, setView]       = useState('grid');
  const [activeId, setActiveId] = useState(null);

  // Filters — use exact backend param names
  const [q,   setQ]   = useState(searchParams.get('q')  || '');
  const [tx,  setTx]  = useState(searchParams.get('tx') || '');
  const [tb,  setTb]  = useState('');
  const [pMin, setPMin] = useState('');
  const [pMax, setPMax] = useState('');
  const [surf, setSurf] = useState('');

  const fetchBiens = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q)    params.append('search', q);
    if (tx)   params.append('type_transaction', tx);
    if (tb)   params.append('type_bien', tb);
    if (pMin) params.append('prix_min', pMin);
    if (pMax) params.append('prix_max', pMax);
    if (surf) params.append('surface_min', surf);
    params.append('statut', 'DISPONIBLE');
    params.append('page', page);
    params.append('ordering', '-date_publication');

    getBiens('?' + params.toString())
      .then(d => {
        // DRF paginated: { count, results } or plain array
        if (d && typeof d === 'object' && 'results' in d) {
          setBiens(d.results);
          setTotal(d.count);
        } else {
          setBiens(Array.isArray(d) ? d : []);
          setTotal(Array.isArray(d) ? d.length : 0);
        }
      })
      .catch(() => setBiens([]))
      .finally(() => setLoading(false));
  }, [q, tx, tb, pMin, pMax, surf, page]);

  useEffect(() => { fetchBiens(); }, [fetchBiens]);

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [q, tx, tb, pMin, pMax, surf]);

  const totalPages = Math.ceil(total / 12);

  return (
    <div style={{ paddingTop: 68, minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Filter bar */}
      <div className="filter-bar">
        {/* Search */}
        <div style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface)', border: '1px solid var(--line2)', borderRadius: '.75rem', padding: '0 12px' }}>
          <Icon name="search" size={15} color="var(--ink4)" />
          <input
            value={q} onChange={e => setQ(e.target.value)}
            placeholder="Ville, titre, quartier…"
            style={{ background: 'none', border: 'none', outline: 'none', color: 'var(--ink)', fontSize: '.875rem', padding: '10px 0', width: '100%' }}
          />
          {q && (
            <button type="button" onClick={() => setQ('')} style={{ background: 'none', border: 'none', color: 'var(--ink4)', cursor: 'pointer', fontSize: '1.1rem', lineHeight: 1 }}>×</button>
          )}
        </div>

        {/* Transaction tabs */}
        <div className="tabs-bar" style={{ flexShrink: 0 }}>
          {[['', 'Tout'], ['VENTE', 'Vente'], ['LOCATION', 'Location']].map(([v, l]) => (
            <button type="button" key={v} className={`tab${tx === v ? ' on' : ''}`} onClick={() => setTx(v)}>{l}</button>
          ))}
        </div>

        {/* Type bien */}
        <select
          value={tb} onChange={e => setTb(e.target.value)}
          style={{ background: 'var(--surface)', border: '1px solid var(--line2)', borderRadius: '.75rem', padding: '8px 12px', color: 'var(--ink3)', fontSize: '.8125rem', cursor: 'pointer', outline: 'none', fontFamily: 'Jost,sans-serif' }}
        >
          {TYPE_BIEN_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>

        {/* Prix max */}
        <input
          value={pMax} onChange={e => setPMax(e.target.value)}
          type="number" placeholder="Prix max FCFA"
          style={{ background: 'var(--surface)', border: '1px solid var(--line2)', borderRadius: '.75rem', padding: '8px 12px', color: 'var(--ink3)', fontSize: '.8125rem', width: 160, outline: 'none', fontFamily: 'Jost,sans-serif' }}
        />

        {/* Surface min */}
        <input
          value={surf} onChange={e => setSurf(e.target.value)}
          type="number" placeholder="Surface min m²"
          style={{ background: 'var(--surface)', border: '1px solid var(--line2)', borderRadius: '.75rem', padding: '8px 12px', color: 'var(--ink3)', fontSize: '.8125rem', width: 140, outline: 'none', fontFamily: 'Jost,sans-serif' }}
        />

        {/* View toggle */}
        <div style={{ display: 'flex', gap: 4 }}>
          {[['grid', 'grid', 'Grille'], ['split', 'layout', 'Carte']].map(([v, i, l]) => (
            <button
              key={v} className="btn btn-ghost btn-sm" onClick={() => setView(v)}
              title={l}
              style={{ border: `1px solid ${view === v ? 'var(--gold)' : 'transparent'}`, background: view === v ? 'var(--gold-bg)' : 'transparent', color: view === v ? 'var(--gold)' : 'var(--ink3)' }}
            >
              <Icon name={i} size={14} />
            </button>
          ))}
        </div>

        <span style={{ color: 'var(--ink4)', fontSize: '.8125rem', fontWeight: 500, marginLeft: 'auto', flexShrink: 0 }}>
          {loading ? '…' : `${total} résultat${total > 1 ? 's' : ''}`}
        </span>
      </div>

      {/* Loading */}
      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', gap: 12 }}>
          <div style={{ width: 20, height: 20, border: '2px solid var(--line2)', borderTop: '2px solid var(--gold)', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
          Chargement…
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      )}

      {/* Split: map + list */}
      {!loading && view === 'split' && (
        <div className="split-view">
          <div className="split-list">
            {biens.length === 0
              ? <p style={{ color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', textAlign: 'center', padding: '2rem' }}>Aucun bien trouvé.</p>
              : biens.map(b => (
                  <div
                    key={b.id}
                    onClick={() => setActiveId(b.id)}
                    style={{ borderRadius: '.875rem', outline: activeId === b.id ? '2px solid var(--gold)' : '2px solid transparent', outlineOffset: 2, transition: 'outline .15s' }}
                  >
                    <BienCard bien={b} onOpen={setDetail} />
                  </div>
                ))
            }
          </div>
          <div className="split-map-wrap">
            <PropertyMap
              biens={biens}
              height="100%"
              activeId={activeId}
              onMarkerClick={id => { setActiveId(id); setDetail(biens.find(b => b.id === id)); }}
            />
          </div>
        </div>
      )}

      {/* Grid */}
      {!loading && view === 'grid' && (
        <div style={{ maxWidth: 1400, margin: '0 auto', padding: '1.75rem' }}>
          {biens.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '5rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</div>
              <p style={{ fontSize: '1.125rem', marginBottom: '.5rem', color: 'var(--ink)' }}>Aucun bien trouvé</p>
              <p>Essayez de modifier vos filtres de recherche.</p>
            </div>
          ) : (
            <>
              <div className="prop-grid">
                {biens.map(b => <BienCard key={b.id} bien={b} onOpen={setDetail} />)}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: '2.5rem', flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-outline btn-sm" disabled={page === 1}
                    onClick={() => setPage(p => p - 1)}
                  >
                    ← Précédent
                  </button>
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                    const p = i + 1;
                    return (
                      <button
                        key={p}
                        className="btn btn-sm"
                        onClick={() => setPage(p)}
                        style={{
                          background: page === p ? 'var(--ink)' : 'var(--surface)',
                          color: page === p ? 'var(--bg)' : 'var(--ink3)',
                          border: `1px solid ${page === p ? 'var(--ink)' : 'var(--line2)'}`,
                          borderRadius: '.625rem',
                        }}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    className="btn btn-outline btn-sm" disabled={page === totalPages}
                    onClick={() => setPage(p => p + 1)}
                  >
                    Suivant →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {detail && <BienDetail bien={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
