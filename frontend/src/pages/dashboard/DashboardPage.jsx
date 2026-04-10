import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import PublierBien from './PublierBien';
import MonProfilPage from './MonProfilPage';
import { AdminDashboard, ProprietaireDashboard, ClientDashboard } from '../../components/dashboard/Charts';
import NotificationBell from '../../components/ui/NotificationBell';
import { useAuth } from '../../context/AuthContext';
import Sidebar from '../../components/layout/Sidebar';
import { Icon, Av, Bdg, Modal, Stars, ThemeToggle, toast } from '../../components/ui';
import { fmtDate, fmtPrix, ROLE_LBL, ST_COLOR, TYPE_LBL } from '../../utils/helpers';
import {
  getBiens, getMesBiens, getBien, getVisites, getContrats,
  getFavoris, mesAvis, getPaiements, getUtilisateurs,
  getEscrow, getLitiges, getReversements, getCommissions,
  preleverCommission, executerReversement,
  getSignalements, createVisite, createBien,
  updateBien, deleteBien, demoPaiementPhotos,
  statutUtilisateur,
} from '../../services/api';

/* ── Nav configs per role ───────────────────────────────────────────────── */
const ADMIN_NAV = [
  { id: 'overview',     icon: 'chart',    label: 'Vue d\'ensemble' },
  { id: 'biens',        icon: 'home',     label: 'Biens' },
  { id: 'users',        icon: 'users',    label: 'Utilisateurs' },
  { id: 'transactions', icon: 'credit',   label: 'Transactions' },
  { id: 'escrow',       icon: 'wallet',   label: 'Escrow' },
  { id: 'reservations', icon: 'calendar', label: 'Réservations' },
  { id: 'profil',       icon: 'settings', label: 'Mon profil' },
];
const PROP_NAV = [
  { id: 'overview', icon: 'chart',    label: 'Tableau de bord' },
  { id: 'biens',    icon: 'home',     label: 'Mes biens' },
  { id: 'new',      icon: 'plus',     label: 'Publier un bien' },
  { id: 'visites',  icon: 'calendar', label: 'Visites' },
  { id: 'avis',     icon: 'star',     label: 'Avis reçus' },
  { id: 'revenus',  icon: 'trending', label: 'Revenus' },
  { id: 'reservations', icon: 'calendar', label: 'Réservations' },
  { id: 'profil',   icon: 'settings', label: 'Mon profil' },
];
const CLIENT_NAV = [
  { id: 'overview',  icon: 'chart',    label: 'Tableau de bord' },
  { id: 'favoris',   icon: 'heart',    label: 'Mes favoris' },
  { id: 'visites',   icon: 'calendar', label: 'Mes visites' },
  { id: 'avis',      icon: 'star',     label: 'Mes avis' },
  { id: 'paiements', icon: 'credit',   label: 'Paiements' },
  { id: 'reservations', icon: 'calendar', label: 'Mes réservations' },
  { id: 'profil',    icon: 'settings', label: 'Mon profil' },
];

/* ── Atoms ──────────────────────────────────────────────────────────────── */
function StatCard({ icon, cls, label, value, sub }) {
  return (
    <div className="stat-card">
      <div className={`si ${cls}`}><Icon name={icon} size={20} color="currentColor" /></div>
      <div>
        <div className="stat-lbl">{label}</div>
        <div className="stat-val">{value ?? '—'}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

function TblWrap({ cols, heads, children }) {
  return (
    <div className="tbl-wrap">
      <div className="tbl-head" style={{ gridTemplateColumns: cols }}>
        {heads.map(h => <span key={h}>{h}</span>)}
      </div>
      {children}
    </div>
  );
}

function TblRow({ cols, children }) {
  return <div className="tbl-row" style={{ gridTemplateColumns: cols }}>{children}</div>;
}

function EmptyState({ icon = 'alert', msg }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '1rem', padding: '3rem', textAlign: 'center', color: 'var(--ink3)', fontFamily: 'Jost,sans-serif' }}>
      <Icon name={icon} size={40} color="var(--gold)" />
      <p style={{ marginTop: '1rem', fontSize: '.9375rem' }}>{msg}</p>
    </div>
  );
}

function Loader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
      Chargement…
    </div>
  );
}

/* ── VIEWS ──────────────────────────────────────────────────────────────── */
function ListeBiens({ user }) {
  const [biens, setBiens]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [editBien, setEditBien] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving]     = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [search, setSearch]     = useState('');
  const isAdmin = user.role === 'ADMIN' || user.is_staff;

  const charger = () => {
    setLoading(true);
    const fn = isAdmin ? getBiens : getMesBiens;
    fn()
      .then(d => setBiens(d.results || d))
      .catch(() => toast.e('Impossible de charger les biens'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { charger(); }, []);

  const ouvrirEdit = async (b) => {
    // Charger le détail complet pour avoir description, adresse, etc.
    let detail = b;
    try { detail = await getBien(b.id); } catch {}
    setEditBien(detail);
    setEditForm({
      titre:            detail.titre || '',
      prix:             detail.prix || '',
      surface:          detail.surface || '',
      ville:            detail.ville || '',
      quartier:         detail.quartier || '',
      adresse:          detail.adresse || '',
      description:      detail.description || '',
      statut:           detail.statut || 'DISPONIBLE',
      type_transaction: detail.type_transaction || 'VENTE',
      kuula_url:        detail.kuula_url || '',
      latitude:         detail.latitude || '',
      longitude:        detail.longitude || '',
    });
  };

  const sauvegarder = async () => {
    setSaving(true);
    try {
      await updateBien(editBien.id, {
        titre:            editForm.titre,
        prix:             Number(editForm.prix),
        surface:          Number(editForm.surface),
        ville:            editForm.ville,
        quartier:         editForm.quartier,
        adresse:          editForm.adresse,
        description:      editForm.description,
        statut:           editForm.statut,
        type_transaction: editForm.type_transaction,
        kuula_url:        editForm.kuula_url || '',
        latitude:         editForm.latitude  ? parseFloat(editForm.latitude)  : null,
        longitude:        editForm.longitude ? parseFloat(editForm.longitude) : null,
      });
      toast.s('Bien modifié avec succès');
      setEditBien(null);
      charger();
    } catch (err) {
      toast.e(err.message);
    } finally {
      setSaving(false);
    }
  };

  const supprimer = async (id) => {
    try {
      await deleteBien(id);
      toast.s('Bien archivé');
      setConfirmDel(null);
      charger();
    } catch (err) {
      toast.e(err.message);
    }
  };

  const toggleStatut = async (b) => {
    const nouveauStatut = b.statut === 'ARCHIVE' ? 'DISPONIBLE' : 'ARCHIVE';
    const label = nouveauStatut === 'ARCHIVE' ? 'suspendu' : 'réactivé';
    try {
      await updateBien(b.id, { statut: nouveauStatut });
      toast.s(`Bien ${label}`);
      charger();
    } catch (err) {
      toast.e(err.message);
    }
  };

  const upF = k => e => setEditForm(p => ({ ...p, [k]: e.target.value }));

  if (loading) return <Loader />;

  const filtered = biens.filter(b =>
    !search || b.titre?.toLowerCase().includes(search.toLowerCase()) ||
    b.ville?.toLowerCase().includes(search.toLowerCase())
  );

  // Statistiques statut pour le graphe
  const nbDispo  = biens.filter(b => b.statut === 'DISPONIBLE').length;
  const nbIndispo = biens.filter(b => b.statut !== 'DISPONIBLE').length;
  const total = biens.length || 1;

  if (!biens.length) return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>
        {isAdmin ? 'Gestion des biens' : 'Mes biens'}
      </h2>
      <EmptyState icon="home" msg="Aucun bien trouvé. Utilisez le bouton « Publier un bien » pour créer votre première annonce." />
    </div>
  );

  const cols = '2.5fr 1fr 1fr 1fr 1fr auto';
  const heads = ['Bien', 'Type', 'Prix', 'Localisation', 'Statut', 'Actions'];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', letterSpacing: '-.02em' }}>
          {isAdmin ? `Gestion des biens (${biens.length})` : `Mes biens (${biens.length})`}
        </h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            className="form-input"
            placeholder="Rechercher un bien…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 220, padding: '6px 12px', fontSize: '.8125rem' }}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={charger} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Icon name="refresh" size={13} /> Actualiser
          </button>
        </div>
      </div>

      {/* Graphe statut disponible / indisponible */}
      <div style={{ display: 'flex', gap: 12, marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, background: 'var(--green-bg)', border: '1px solid var(--green-bd)', borderRadius: '.875rem', padding: '1rem', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon name="check" size={20} color="#fff" />
          </div>
          <div>
            <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.75rem', color: 'var(--ink)', lineHeight: 1 }}>{nbDispo}</div>
            <div style={{ fontSize: '.75rem', color: 'var(--green)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em' }}>Disponibles</div>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: '1.125rem', color: 'var(--green)', fontWeight: 700 }}>{Math.round(nbDispo / total * 100)}%</div>
        </div>
        <div style={{ flex: 1, minWidth: 200, background: 'var(--red-bg)', border: '1px solid var(--red-bd)', borderRadius: '.875rem', padding: '1rem', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--red)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon name="lock" size={20} color="#fff" />
          </div>
          <div>
            <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.75rem', color: 'var(--ink)', lineHeight: 1 }}>{nbIndispo}</div>
            <div style={{ fontSize: '.75rem', color: 'var(--red)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em' }}>Indisponibles</div>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: '1.125rem', color: 'var(--red)', fontWeight: 700 }}>{Math.round(nbIndispo / total * 100)}%</div>
        </div>
        {/* Barre de progression */}
        <div style={{ width: '100%', height: 8, borderRadius: 99, background: 'var(--red-bg)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${Math.round(nbDispo / total * 100)}%`, background: 'var(--green)', borderRadius: 99, transition: 'width .4s' }} />
        </div>
      </div>

      <TblWrap cols={cols} heads={heads}>
        {filtered.map(b => {
          const photoUrl = b.photos_gratuites?.[0]?.image_url || b.photo_principale || null;
          return (
            <TblRow key={b.id} cols={cols}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
                {photoUrl ? (
                  <img src={photoUrl} alt={b.titre}
                    style={{ width: 48, height: 36, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid var(--line)' }}
                    onError={e => e.target.style.display = 'none'}
                  />
                ) : (
                  <div style={{ width: 48, height: 36, borderRadius: 6, background: 'var(--bg2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon name="home" size={16} color="var(--ink4)" />
                  </div>
                )}
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ color: 'var(--ink)', fontWeight: 600, fontSize: '.875rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.titre}</div>
                  <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                    {b.kuula_url && <span style={{ fontSize: '.6rem', color: 'var(--gold)', fontWeight: 700, background: 'var(--gold-bg)', padding: '1px 5px', borderRadius: 999 }}>360°</span>}
                    {b.latitude  && <span style={{ fontSize: '.6rem', color: 'var(--green)', fontWeight: 700, background: 'var(--green-bg)', padding: '1px 5px', borderRadius: 999 }}>GPS</span>}
                  </div>
                </div>
              </div>
              <Bdg v="bdg-neutral">{TYPE_LBL[b.type_bien] || b.type_bien}</Bdg>
              <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '.875rem', whiteSpace: 'nowrap' }}>
                {Number(b.prix || 0).toLocaleString('fr-FR')} FCFA
              </span>
              <span style={{ color: 'var(--ink3)', fontSize: '.8125rem' }}>
                {b.ville}{b.quartier ? ` · ${b.quartier}` : ''}
              </span>
              <Bdg v={ST_COLOR[b.statut] || 'bdg-neutral'}>{b.statut}</Bdg>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm" title="Modifier" onClick={() => ouvrirEdit(b)}
                  style={{ padding: '4px 10px', fontSize: '.75rem', display:'flex', alignItems:'center', gap:4 }}>
                  <Icon name="edit" size={13} /> Modifier
                </button>
                <button type="button" className="btn btn-sm"
                  title={b.statut === 'ARCHIVE' ? 'Réactiver' : 'Suspendre'}
                  onClick={() => toggleStatut(b)}
                  style={{ padding: '4px 10px', fontSize: '.75rem', display:'flex', alignItems:'center', gap:4,
                    background: b.statut === 'ARCHIVE' ? 'var(--green-bg)' : 'var(--gold-bg)',
                    color: b.statut === 'ARCHIVE' ? 'var(--green)' : 'var(--gold)',
                    border: `1px solid ${b.statut === 'ARCHIVE' ? 'var(--green-bd)' : 'var(--gold-bd)'}`,
                  }}>
                  <Icon name={b.statut === 'ARCHIVE' ? 'check' : 'lock'} size={13} color={b.statut === 'ARCHIVE' ? 'var(--green)' : 'var(--gold)'} />
                  {b.statut === 'ARCHIVE' ? 'Réactiver' : 'Suspendre'}
                </button>
                <button type="button" className="btn btn-sm" title="Supprimer" onClick={() => setConfirmDel(b.id)}
                  style={{ padding: '4px 10px', fontSize: '.75rem', background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-bd)', display:'flex', alignItems:'center', gap:4 }}>
                  <Icon name="trash" size={13} color="var(--red)"/> Supprimer
                </button>
              </div>
            </TblRow>
          );
        })}
      </TblWrap>
      {filtered.length === 0 && search && (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
          Aucun bien ne correspond à « {search} »
        </div>
      )}

      {/* ── Modal confirmation suppression ── */}
      {confirmDel && (
        <Modal open title="Confirmer la suppression" onClose={() => setConfirmDel(null)} maxW="420px">
          <p style={{ color: 'var(--ink3)', fontFamily: 'Jost,sans-serif', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            Ce bien sera archivé et ne sera plus visible sur la plateforme. Cette action est réversible depuis l'administration.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setConfirmDel(null)}>Annuler</button>
            <button
              className="btn"
              style={{ background: 'var(--red)', color: '#fff', border: 'none' }}
              onClick={() => supprimer(confirmDel)}
            >
              Confirmer la suppression
            </button>
          </div>
        </Modal>
      )}

      {/* ── Modal édition ── */}
      {editBien && (
        <Modal open title={`Modifier — ${editBien.titre}`} onClose={() => setEditBien(null)} maxW="640px">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

            <div>
              <label className="form-label">Titre</label>
              <input className="form-input" value={editForm.titre} onChange={upF('titre')} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label">Prix (FCFA)</label>
                <input className="form-input" type="number" value={editForm.prix} onChange={upF('prix')} />
              </div>
              <div>
                <label className="form-label">Surface (m²)</label>
                <input className="form-input" type="number" value={editForm.surface} onChange={upF('surface')} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label">Type de transaction</label>
                <select className="form-input" value={editForm.type_transaction} onChange={upF('type_transaction')}>
                  <option value="VENTE">Vente</option>
                  <option value="LOCATION">Location</option>
                </select>
              </div>
              <div>
                <label className="form-label">Statut</label>
                <select className="form-input" value={editForm.statut} onChange={upF('statut')}>
                  <option value="DISPONIBLE">Disponible</option>
                  <option value="SOUS_OFFRE">Sous offre</option>
                  <option value="VENDU">Vendu</option>
                  <option value="LOUE">Loué</option>
                  <option value="RESERVE">Réservé</option>
                  <option value="ARCHIVE">Archivé</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label">Ville</label>
                <input className="form-input" value={editForm.ville} onChange={upF('ville')} />
              </div>
              <div>
                <label className="form-label">Quartier</label>
                <input className="form-input" value={editForm.quartier} onChange={upF('quartier')} />
              </div>
            </div>

            <div>
              <label className="form-label">Adresse</label>
              <input className="form-input" value={editForm.adresse} onChange={upF('adresse')} />
            </div>

            <div>
              <label className="form-label">Description</label>
              <textarea className="form-input" rows={3} value={editForm.description} onChange={upF('description')} />
            </div>

            <div>
              <label className="form-label">URL Kuula 360° (optionnel)</label>
              <input className="form-input" value={editForm.kuula_url} onChange={upF('kuula_url')} placeholder="https://kuula.co/share/..." />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label">Latitude GPS</label>
                <input className="form-input" type="text" inputMode="decimal" placeholder="ex: 6.137500000000000" value={editForm.latitude} onChange={upF('latitude')} />
              </div>
              <div>
                <label className="form-label">Longitude GPS</label>
                <input className="form-input" type="text" inputMode="decimal" placeholder="ex: 1.212300000000000" value={editForm.longitude} onChange={upF('longitude')} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: '.5rem' }}>
              <button className="btn btn-ghost" onClick={() => setEditBien(null)}>Annuler</button>
              <button className="btn btn-dark" disabled={saving} onClick={sauvegarder} style={{ display:'flex', alignItems:'center', gap:6 }}>
                {saving ? 'Enregistrement…' : <><Icon name="save" size={14} color="var(--bg)"/> Enregistrer</>}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ListeVisites({ user }) {
  const [visites, setVisites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showM, setM]         = useState(false);
  const [search, setSearch]   = useState('');
  const [form, setForm]       = useState({ bien_id: '', date_visite: '', duree: 60, commentaires: '' });

  useEffect(() => {
    getVisites()
      .then(d => setVisites(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const v = await createVisite({ ...form, bien_id: Number(form.bien_id) });
      setVisites(prev => [v, ...prev]);
      setM(false);
      toast.s('Visite demandée ! Confirmation sous 24h.');
    } catch (err) {
      toast.e(err.message);
    }
  };

  if (loading) return <Loader />;

  const filteredVisites = visites.filter(v =>
    !search || (v.bien?.titre || '').toLowerCase().includes(search.toLowerCase())
  );

  const cols = '2fr 1.5fr 1fr 1fr 1fr';
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', letterSpacing: '-.02em' }}>Visites</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="form-input"
            placeholder="Rechercher un bien…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 200, padding: '6px 12px', fontSize: '.8125rem' }}
          />
          <button type="button" className="btn btn-dark btn-sm" onClick={() => setM(true)}>
            <Icon name="plus" size={14} color="var(--bg)" /> Demander
          </button>
        </div>
      </div>
      {filteredVisites.length === 0
        ? <EmptyState icon="calendar" msg={search ? `Aucune visite pour « ${search} »` : 'Aucune visite pour l\'instant.'} />
        : <TblWrap cols={cols} heads={['Bien', 'Date', 'Durée', 'Statut', 'Agent']}>
            {filteredVisites.map(v => (
              <TblRow key={v.id} cols={cols}>
                <span style={{ color: 'var(--ink)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {v.bien?.titre || `Bien #${v.bien}`}
                </span>
                <span>{fmtDate(v.date_visite)}</span>
                <span>{v.duree} min</span>
                <Bdg v={ST_COLOR[v.statut] || 'bdg-neutral'}>{v.statut}</Bdg>
                <span>{v.agent?.first_name || '—'}</span>
              </TblRow>
            ))}
          </TblWrap>
      }
      <Modal open={showM} onClose={() => setM(false)} title="Demander une visite">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div><label className="form-label">ID du bien *</label><input className="form-input" type="number" value={form.bien_id} onChange={e => setForm(p => ({ ...p, bien_id: e.target.value }))} placeholder="Ex: 3" required /></div>
          <div className="grid-2">
            <div><label className="form-label">Date et heure *</label><input className="form-input" type="datetime-local" value={form.date_visite} onChange={e => setForm(p => ({ ...p, date_visite: e.target.value }))} required /></div>
            <div><label className="form-label">Durée (min)</label><input className="form-input" type="number" value={form.duree} onChange={e => setForm(p => ({ ...p, duree: e.target.value }))} min={15} /></div>
          </div>
          <div><label className="form-label">Message</label><textarea className="form-input" value={form.commentaires} onChange={e => setForm(p => ({ ...p, commentaires: e.target.value }))} rows={3} placeholder="Questions ou remarques…" /></div>
          <button type="submit" className="btn btn-dark" style={{ width: '100%', justifyContent: 'center' }}>
            <Icon name="calendar" size={14} color="var(--bg)" /> Confirmer la demande
          </button>
        </form>
      </Modal>
    </div>
  );
}

function ListeAvis({ user }) {
  const [avis, setAvis]       = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mesAvis()
      .then(d => setAvis(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!avis.length) return <EmptyState icon="star" msg="Aucun avis pour l'instant." />;

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Mes avis</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {avis.map(a => (
          <div key={a.id} className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1rem', color: 'var(--ink)', fontWeight: 500 }}>
                {a.bien?.titre || `Bien #${a.bien}`}
              </span>
              <Stars note={a.note} />
            </div>
            <p style={{ color: 'var(--ink3)', fontSize: '.875rem', lineHeight: 1.65 }}>{a.commentaire}</p>
            <div style={{ marginTop: 8, fontSize: '.75rem', color: 'var(--ink4)' }}>{fmtDate(a.date_publication || a.created_at)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ListeFavoris() {
  const [favoris, setFavoris] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFavoris()
      .then(d => setFavoris(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!favoris.length) return <EmptyState icon="heart" msg="Aucun favori enregistré." />;

  const cols = '2.5fr 1fr 1fr 1fr 1fr';
  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Mes favoris</h2>
      <TblWrap cols={cols} heads={['Bien', 'Type', 'Prix', 'Ville', 'Statut']}>
        {favoris.map(f => {
          const b = f.bien || f;
          const photoUrl = b.photos_gratuites?.[0]?.image_url || b.photo_principale || null;
          return (
            <TblRow key={f.id} cols={cols}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
                {photoUrl ? (
                  <img src={photoUrl} alt={b.titre}
                    style={{ width: 48, height: 36, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid var(--line)' }}
                    onError={e => e.target.style.display = 'none'}
                  />
                ) : (
                  <div style={{ width: 48, height: 36, borderRadius: 6, background: 'var(--bg2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon name="home" size={16} color="var(--ink4)" />
                  </div>
                )}
                <span style={{ color: 'var(--ink)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.titre}</span>
              </div>
              <Bdg v="bdg-neutral">{TYPE_LBL[b.type_bien] || b.type_bien}</Bdg>
              <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{Number(b.prix || 0).toLocaleString('fr-FR')} FCFA</span>
              <span>{b.ville}</span>
              <Bdg v={ST_COLOR[b.statut] || 'bdg-green'}>{b.statut || 'DISPONIBLE'}</Bdg>
            </TblRow>
          );
        })}
      </TblWrap>
    </div>
  );
}

function ListePaiements({ user }) {
  const [paiements, setPaiements]       = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [showModal, setShowModal]       = useState(false);
  const [selectedRes, setSelectedRes]   = useState(null);
  const [form, setForm]                 = useState({ mode_paiement: 'CB', type_paiement: '' });
  const [paying, setPaying]             = useState(false);
  const [resultat, setResultat]         = useState(null);
  const [annulant, setAnnulant]         = useState(null);
  const [confirmAnnul, setConfirmAnnul] = useState(null);

  const charger = () => {
    setLoading(true);
    Promise.all([
      getPaiements(),
      import('../../services/api').then(m => m.getReservations()),
    ])
      .then(([p, r]) => {
        setPaiements(p.results || p);
        setReservations((r.results || r).filter(res => res.statut !== 'ANNULEE'));
      })
      .catch(() => toast.e('Impossible de charger les données'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { charger(); }, []);

  // Type de paiement unique selon location ou vente
  const getTypePaiement = (reservation) => {
    if (!reservation) return 'LOYER';
    const tx = reservation.bien_type_transaction || reservation.type_transaction || '';
    return tx === 'VENTE' ? 'SOLDE_VENTE' : 'LOYER';
  };

  const ouvrirModal = (reservation) => {
    setSelectedRes(reservation);
    setForm({ mode_paiement: 'CB', type_paiement: getTypePaiement(reservation) });
    setResultat(null);
    setShowModal(true);
  };

  const handleAnnuler = async (res) => {
    setAnnulant(res.id);
    try {
      const { annulerReservation } = await import('../../services/api');
      const updated = await annulerReservation(res.id);
      const rembInfo = updated?.remboursement;
      toast.s(rembInfo
        ? `Réservation annulée. Remboursement de ${Number(rembInfo.montant).toLocaleString('fr-FR')} FCFA en cours de traitement.`
        : 'Réservation annulée avec succès.'
      );
      setConfirmAnnul(null);
      charger();
    } catch (err) {
      toast.e(err.message);
    } finally {
      setAnnulant(null);
    }
  };

  const handlePayer = async (e) => {
    e.preventDefault();
    if (!selectedRes || !form.type_paiement) return;
    setPaying(true);
    try {
      const { creerPaiement } = await import('../../services/api');

      // Calcul du montant réel : nb_nuits × prix_nuit
      // Si montant_total est déjà correct on l'utilise, sinon on recalcule
      const prixNuit = Number(selectedRes.prix_nuit || selectedRes.bien_prix_nuit || 0);
      const nbNuits  = Number(selectedRes.nb_nuits || 1);
      const montantCalcule = prixNuit > 0 ? prixNuit * nbNuits : Number(selectedRes.montant_total || 0);
      const montantFinal = montantCalcule > 0 ? montantCalcule : Number(selectedRes.montant_total || 0);

      const res = await creerPaiement({
        bien: selectedRes.bien,
        montant: montantFinal,
        mode_paiement: form.mode_paiement,
        type_paiement: form.type_paiement,
      });
      setResultat(res);
      toast.s(`Paiement de ${montantFinal.toLocaleString('fr-FR')} FCFA enregistré !`);
      charger();
    } catch (err) {
      toast.e(err.message);
    } finally {
      setPaying(false);
    }
  };

  const TYPE_LBL_PAY = {
    ACOMPTE_VENTE: 'Acompte vente', SOLDE_VENTE: 'Solde vente',
    LOYER: 'Loyer', CAUTION: 'Caution', FRAIS_AGENCE: "Frais d'agence",
    DEBLOCAGE_PHOTOS: 'Photos premium', VISITE_VIRTUELLE: 'Visite virtuelle',
  };
  const MODE_ICONS = { CB: 'credit', PAYPAL: 'globe', APPLE_PAY: 'phone', GOOGLE_PAY: 'globe', VIREMENT: 'bank', CHEQUE: 'file', ESPECES: 'coin' };
  const MODE_LBL   = { CB: 'Carte', PAYPAL: 'PayPal', APPLE_PAY: 'Apple Pay', GOOGLE_PAY: 'Google Pay', VIREMENT: 'Virement', CHEQUE: 'Chèque', ESPECES: 'Espèces' };

  if (loading) return <Loader />;

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', letterSpacing: '-.02em', marginBottom: '1.25rem' }}>Mes paiements</h2>

      {/* Stats */}
      <div className="stat-grid" style={{ marginBottom: '1.5rem' }}>
        <StatCard icon="credit"   cls="si-g"  label="Total paiements" value={paiements.length} />
        <StatCard icon="wallet"   cls="si-gr" label="Total payé"
          value={`${paiements.reduce((s, p) => s + Number(p.montant || 0), 0).toLocaleString('fr-FR')} FCFA`} />
        <StatCard icon="calendar" cls="si-b"  label="Réservations actives"
          value={reservations.filter(r => r.statut === 'CONFIRMEE' || r.statut === 'EN_ATTENTE').length} />
      </div>

      {/* Réservations — bouton payer */}
      {reservations.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.125rem', marginBottom: '1rem' }}>
            Mes réservations — effectuer un paiement
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            {reservations.map(r => {
              const isLocation = (r.bien_type_transaction || r.type_transaction || '') === 'LOCATION';
              const prixNuit = Number(r.prix_nuit || r.bien_prix_nuit || 0);
              const nbNuits  = Number(r.nb_nuits || 1);
              const montant  = prixNuit > 0 ? prixNuit * nbNuits : Number(r.montant_total || 0);
              return (
                <div key={r.id} className="card" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1rem', color: 'var(--ink)', fontWeight: 500 }}>
                      {r.bien_titre || `Bien #${r.bien}`}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Bdg v={isLocation ? 'bdg-blue' : 'bdg-gold'}>{isLocation ? 'Location' : 'Vente'}</Bdg>
                      <Bdg v={r.statut === 'CONFIRMEE' ? 'bdg-green' : r.statut === 'EN_ATTENTE' ? 'bdg-gold' : 'bdg-neutral'}>{r.statut}</Bdg>
                      {r.date_debut && (
                        <span style={{ fontSize: '.8125rem', color: 'var(--ink4)', display:'flex', alignItems:'center', gap:4 }}>
                          <Icon name="calendar" size={12} /> {fmtDate(r.date_debut)}{r.date_fin ? ` → ${fmtDate(r.date_fin)}` : ''}
                        </span>
                      )}
                      {prixNuit > 0 && nbNuits > 0 && (
                        <span style={{ fontSize: '.8125rem', color: 'var(--ink4)' }}>
                          {prixNuit.toLocaleString('fr-FR')} FCFA × {nbNuits} nuit{nbNuits > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--gold)', fontWeight: 700 }}>
                      {montant.toLocaleString('fr-FR')} FCFA
                    </span>
                    <button type="button" className="btn btn-dark btn-sm" onClick={() => ouvrirModal(r)} style={{ borderRadius: '.75rem', display:'flex', alignItems:'center', gap:5 }}>
                      <Icon name="credit" size={13} color="var(--bg)"/> Payer
                    </button>
                    <button type="button" className="btn btn-sm"
                      onClick={() => setConfirmAnnul(r)}
                      style={{ borderRadius: '.75rem', display:'flex', alignItems:'center', gap:5, background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-bd)', fontSize: '.75rem', padding: '5px 10px' }}>
                      <Icon name="x" size={12} color="var(--red)"/> Annuler
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Historique */}
      <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.125rem', marginBottom: '1rem' }}>
        Historique des paiements
      </h3>
      {paiements.length === 0 ? (
        <EmptyState icon="credit" msg="Aucun paiement effectué pour l'instant." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {paiements.map(p => (
            <div key={p.id} className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.0625rem', color: 'var(--ink)', fontWeight: 500, marginBottom: 4 }}>
                    {p.bien?.titre || `Bien #${p.bien}`}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Bdg v="bdg-neutral">Paiement total</Bdg>
                    <span style={{ fontSize: '.8125rem', color: 'var(--ink4)', display:'flex', alignItems:'center', gap:4 }}>
                      <Icon name={MODE_ICONS[p.mode_paiement] || 'credit'} size={13} /> {MODE_LBL[p.mode_paiement] || p.mode_paiement}
                    </span>
                    {p.reference && (
                      <span style={{ fontSize: '.75rem', color: 'var(--ink4)', fontFamily: 'DM Mono,monospace' }}>
                        Réf: <code style={{ color: 'var(--gold)' }}>{p.reference}</code>
                      </span>
                    )}
                  </div>
                  {p.facture && (
                    <div style={{ marginTop: 6, fontSize: '.75rem', color: 'var(--ink4)' }}>
                      Facture <span style={{ color: 'var(--blue)', fontWeight: 600 }}>{p.facture.numero}</span>
                      {' · '}HT: {Number(p.facture.montant_ht || 0).toLocaleString('fr-FR')} FCFA · TVA: {p.facture.tva}%
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.5rem', color: p.statut === 'REMBOURSEE' ? 'var(--red)' : 'var(--gold)', marginBottom: 6 }}>
                    {p.statut === 'REMBOURSEE' ? '−' : ''}{Number(p.montant || 0).toLocaleString('fr-FR')} FCFA
                  </div>
                  <Bdg v={p.statut === 'COMPLETEE' || p.statut === 'PAYEE' ? 'bdg-green' : p.statut === 'REMBOURSEE' ? 'bdg-red' : p.statut === 'EN_ATTENTE_PAIEMENT' ? 'bdg-gold' : 'bdg-neutral'}>
                    {p.statut === 'REMBOURSEE' ? 'Remboursé' : p.statut}
                  </Bdg>
                  <div style={{ fontSize: '.75rem', color: 'var(--ink4)', marginTop: 4 }}>{fmtDate(p.date_transaction || p.created_at)}</div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const token = localStorage.getItem('gkat_access');
                        const res = await fetch(`/api/transactions/paiements/${p.id}/facture/`, {
                          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
                        });
                        if (!res.ok) { toast.e('Impossible de télécharger la facture'); return; }
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = p.statut === 'REMBOURSEE'
                          ? `facture-remboursement-${p.reference}.pdf`
                          : `facture-${p.reference}.pdf`;
                        a.click();
                        URL.revokeObjectURL(url);
                      } catch { toast.e('Erreur lors du téléchargement'); }
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 8, fontSize: '.75rem', color: 'var(--blue)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'Jost,sans-serif' }}
                  >
                    <Icon name="file" size={12} color="var(--blue)" />
                    {p.statut === 'REMBOURSEE' ? 'Facture remboursement (PDF)' : 'Télécharger facture (PDF)'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal paiement */}
      <Modal open={showModal} onClose={() => { setShowModal(false); setResultat(null); }} title="Effectuer un paiement" maxW="480px">
        {resultat ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
              <span style={{ width:56, height:56, borderRadius:'50%', background:'var(--green-bg)', border:'1px solid var(--green-bd)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <Icon name="check" size={26} color="var(--green)" />
              </span>
            </div>
            <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.25rem', marginBottom: '.5rem' }}>
              Paiement enregistré
            </h3>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.75rem', padding: '1rem', textAlign: 'left', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: 'var(--ink4)', fontSize: '.8125rem' }}>Référence</span>
                <code style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '.8125rem' }}>{resultat.reference}</code>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: 'var(--ink4)', fontSize: '.8125rem' }}>Montant</span>
                <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{Number(resultat.montant || 0).toLocaleString('fr-FR')} FCFA</span>
              </div>
              {resultat.facture && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--ink4)', fontSize: '.8125rem' }}>Facture</span>
                  <span style={{ color: 'var(--blue)', fontWeight: 600 }}>{resultat.facture?.numero}</span>
                </div>
              )}
            </div>
            <p style={{ color: 'var(--ink4)', fontSize: '.8125rem', marginBottom: '1.25rem' }}>
              Le propriétaire et l'administration ont été notifiés automatiquement.
            </p>
            <button className="btn btn-dark" style={{ width: '100%', justifyContent: 'center', borderRadius: '.75rem' }}
              onClick={() => { setShowModal(false); setResultat(null); }}>
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={handlePayer} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Récap bien */}
            {selectedRes && (
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.75rem', padding: '1rem' }}>
                <div style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontWeight: 500, marginBottom: 8 }}>
                  {selectedRes.bien_titre || `Bien #${selectedRes.bien}`}
                </div>
                {(() => {
                  const prixNuit = Number(selectedRes.prix_nuit || selectedRes.bien_prix_nuit || 0);
                  const nbNuits  = Number(selectedRes.nb_nuits || 1);
                  const montant  = prixNuit > 0 ? prixNuit * nbNuits : Number(selectedRes.montant_total || 0);
                  return (
                    <>
                      {prixNuit > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8125rem', color: 'var(--ink4)', marginBottom: 4 }}>
                          <span>{prixNuit.toLocaleString('fr-FR')} FCFA × {nbNuits} nuit{nbNuits > 1 ? 's' : ''}</span>
                          <span style={{ color: 'var(--ink3)' }}>{montant.toLocaleString('fr-FR')} FCFA</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: prixNuit > 0 ? '1px solid var(--line)' : 'none', paddingTop: prixNuit > 0 ? 8 : 0 }}>
                        <span style={{ color: 'var(--ink4)', fontSize: '.8125rem' }}>Total à payer</span>
                        <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '1.125rem' }}>
                          {montant.toLocaleString('fr-FR')} FCFA
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Type de paiement — simplifié en paiement total */}
            <div style={{ background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', borderRadius: '.75rem', padding: '1rem', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Icon name="credit" size={18} color="var(--gold)" />
              <div>
                <div style={{ fontWeight: 700, color: 'var(--gold)', fontSize: '.875rem' }}>Paiement total</div>
                <div style={{ color: 'var(--ink4)', fontSize: '.75rem' }}>
                  {(selectedRes?.bien_type_transaction || selectedRes?.type_transaction) === 'VENTE' ? 'Solde vente' : 'Loyer'}
                </div>
              </div>
            </div>

            {/* Mode de paiement */}
            <div>
              <label className="form-label">Mode de paiement</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {[['CB','credit','Carte'], ['PAYPAL','globe','PayPal'], ['APPLE_PAY','phone','Apple Pay'], ['GOOGLE_PAY','globe','Google Pay'], ['VIREMENT','bank','Virement'], ['ESPECES','coin','Espèces']].map(([val, ico, lbl]) => (
                  <button key={val} type="button" onClick={() => setForm(p => ({ ...p, mode_paiement: val }))}
                    style={{
                      padding: '8px 4px', borderRadius: '.75rem', cursor: 'pointer', transition: 'all .2s',
                      border: `2px solid ${form.mode_paiement === val ? 'var(--gold)' : 'var(--line)'}`,
                      background: form.mode_paiement === val ? 'var(--gold-bg, #fdf6e3)' : 'var(--surface)',
                      color: form.mode_paiement === val ? 'var(--gold)' : 'var(--ink3)',
                      fontSize: '.75rem', fontWeight: form.mode_paiement === val ? 700 : 400,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    }}>
                    <Icon name={ico} size={16} color={form.mode_paiement === val ? 'var(--gold)' : 'var(--ink4)'} />
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ background: 'var(--blue-bg)', border: '1px solid var(--blue-bd)', borderRadius: '.75rem', padding: '.875rem', fontSize: '.8125rem', color: 'var(--blue)', display:'flex', alignItems:'flex-start', gap:8 }}>
              <Icon name="info" size={15} color="var(--blue)" />
              Le propriétaire et l'administration seront notifiés automatiquement. Une facture sera générée.
            </div>

            <button type="submit" className="btn btn-dark" disabled={paying || !form.type_paiement}
              style={{ width: '100%', justifyContent: 'center', borderRadius: '.75rem', display:'flex', alignItems:'center', gap:6 }}>
              <Icon name="credit" size={15} color="var(--bg)"/>
              {paying ? 'Traitement en cours…' : 'Confirmer le paiement'}
            </button>
          </form>
        )}
      </Modal>

      {/* Modal confirmation annulation */}
      {confirmAnnul && (
        <Modal open title="Annuler la réservation" onClose={() => setConfirmAnnul(null)} maxW="440px">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ background: 'var(--red-bg)', border: '1px solid var(--red-bd)', borderRadius: '.875rem', padding: '1rem', display: 'flex', gap: 10 }}>
              <Icon name="alert" size={18} color="var(--red)" />
              <div style={{ fontSize: '.875rem', color: 'var(--red)', lineHeight: 1.6 }}>
                Vous êtes sur le point d'annuler votre réservation pour
                <strong> {confirmAnnul.bien_titre || `Bien #${confirmAnnul.bien}`}</strong>
                {' '}du {fmtDate(confirmAnnul.date_debut)} au {fmtDate(confirmAnnul.date_fin)}.
              </div>
            </div>
            {/* Afficher l'info remboursement seulement si un paiement existe pour ce bien */}
            {paiements.some(p => p.bien === confirmAnnul.bien && ['PAYEE','COMPLETEE','VERIFIEE'].includes(p.statut)) ? (
              <div style={{ background: 'var(--green-bg)', border: '1px solid var(--green-bd)', borderRadius: '.875rem', padding: '1rem', fontSize: '.8125rem', color: 'var(--green)', lineHeight: 1.6 }}>
                <Icon name="check" size={13} color="var(--green)" /> Un paiement validé a été détecté pour ce bien. Si vous annulez au moins 3 jours avant la date de début, vous serez automatiquement remboursé.
              </div>
            ) : (
              <div style={{ background: 'var(--blue-bg)', border: '1px solid var(--blue-bd)', borderRadius: '.875rem', padding: '1rem', fontSize: '.8125rem', color: 'var(--blue)', lineHeight: 1.6 }}>
                <Icon name="info" size={13} color="var(--blue)" /> Aucun paiement enregistré pour cette réservation. L'annulation sera gratuite.
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setConfirmAnnul(null)}>Retour</button>
              <button
                className="btn"
                disabled={annulant === confirmAnnul.id}
                style={{ background: 'var(--red)', color: '#fff', border: 'none', borderRadius: '.75rem', display:'flex', alignItems:'center', gap:6 }}
                onClick={() => handleAnnuler(confirmAnnul)}
              >
                <Icon name="x" size={14} color="#fff" />
                {annulant === confirmAnnul.id ? 'Annulation…' : 'Confirmer l\'annulation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ListeContrats({ user }) {
  const [contrats, setContrats] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    getContrats()
      .then(d => setContrats(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!contrats.length) return <EmptyState icon="file" msg="Aucun contrat trouvé." />;

  const cols = '1fr 2fr 1fr 1fr 1fr';
  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Contrats</h2>
      <TblWrap cols={cols} heads={['Type', 'Bien', 'Montant', 'Statut', 'Date']}>
        {contrats.map(c => (
          <TblRow key={c.id} cols={cols}>
            <Bdg v={c.type_contrat === 'VENTE' ? 'bdg-gold' : 'bdg-blue'}>{c.type_contrat}</Bdg>
            <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{c.bien?.titre || `Bien #${c.bien}`}</span>
            <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{Number(c.montant || 0).toLocaleString('fr-FR')} FCFA</span>
            <Bdg v={ST_COLOR[c.statut] || 'bdg-neutral'}>{c.statut}</Bdg>
            <span>{fmtDate(c.date_signature || c.created_at)}</span>
          </TblRow>
        ))}
      </TblWrap>
    </div>
  );
}

function AdminUsers() {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getUtilisateurs()
      .then(d => {
        const all = d.results || d;
        // Exclure les admins de la liste
        setUsers(all.filter(u => u.role !== 'ADMIN' && !u.is_staff));
      })
      .catch(() => toast.e('Impossible de charger les utilisateurs'))
      .finally(() => setLoading(false));
  }, []);

  const handleStatut = async (id, action) => {
    try {
      await statutUtilisateur(id, action);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, statut_compte: action === 'activer' ? 'ACTIF' : action === 'suspendre' ? 'SUSPENDU' : 'BLOQUE' } : u));
      toast.s(`Compte ${action}.`);
    } catch (err) {
      toast.e(err.message);
    }
  };

  if (loading) return <Loader />;

  const cols = '2fr 2fr 1.5fr 1fr auto';
  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Utilisateurs</h2>
      <TblWrap cols={cols} heads={['Nom', 'Email', 'Rôle', 'Statut', 'Actions']}>
        {users.map(u => (
          <TblRow key={u.id} cols={cols}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Av name={`${u.first_name || ''} ${u.last_name || ''}`} size={28} />
              <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{u.first_name} {u.last_name}</span>
            </div>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '.8125rem' }}>{u.email}</span>
            <Bdg v={u.role === 'ADMIN' ? 'bdg-red' : u.role === 'PROPRIETAIRE' ? 'bdg-gold' : 'bdg-blue'}>{ROLE_LBL[u.role] || u.role}</Bdg>
            <Bdg v={u.statut_compte === 'ACTIF' ? 'bdg-green' : u.statut_compte === 'SUSPENDU' ? 'bdg-gold' : 'bdg-red'}>{u.statut_compte}</Bdg>
            <div style={{ display: 'flex', gap: 4 }}>
              {u.statut_compte !== 'ACTIF'    && <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleStatut(u.id, 'activer')}>Activer</button>}
              {u.statut_compte === 'ACTIF'    && <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => handleStatut(u.id, 'suspendre')}>Suspendre</button>}
            </div>
          </TblRow>
        ))}
      </TblWrap>
    </div>
  );
}

function AdminTransactions() {
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPaiements()
      .then(d => setItems(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!items.length) return <EmptyState icon="credit" msg="Aucune transaction." />;

  const cols = '2fr 1.5fr 1fr 1fr 1fr 1fr';
  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Transactions</h2>
      <TblWrap cols={cols} heads={['Client', 'Bien', 'Montant', 'Commission', 'Statut', 'Date']}>
        {items.map(p => (
          <TblRow key={p.id} cols={cols}>
            <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{p.client?.first_name || `Client #${p.client}`}</span>
            <span>{p.bien?.titre || `Bien #${p.bien}`}</span>
            <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{Number(p.montant || 0).toLocaleString('fr-FR')} FCFA</span>
            <span style={{ color: 'var(--red)' }}>{Number(p.commission_montant || p.montant * 0.1 || 0).toLocaleString('fr-FR')} FCFA</span>
            <Bdg v={ST_COLOR[p.statut] || 'bdg-neutral'}>{p.statut}</Bdg>
            <span>{fmtDate(p.date_paiement)}</span>
          </TblRow>
        ))}
      </TblWrap>
    </div>
  );
}

function AdminEscrow() {
  const [escrow, setEscrow]           = useState(null);
  const [commissions, setCommissions] = useState([]);
  const [reversements, setReversements] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [actioning, setActioning]     = useState(null);

  const charger = () => {
    setLoading(true);
    Promise.all([getEscrow(), getCommissions(), getReversements()])
      .then(([e, c, r]) => {
        setEscrow(e);
        setCommissions(c.results || c);
        setReversements(r.results || r);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { charger(); }, []);

  const handlePrelever = async (pk) => {
    setActioning(pk);
    try {
      await preleverCommission(pk);
      toast.s('Commission prélevée');
      charger();
    } catch (err) { toast.e(err.message); }
    finally { setActioning(null); }
  };

  const handleReverser = async (pk) => {
    setActioning(pk);
    try {
      await executerReversement(pk);
      toast.s('Reversement effectué');
      charger();
    } catch (err) { toast.e(err.message); }
    finally { setActioning(null); }
  };

  if (loading) return <Loader />;

  const commCalc = commissions.filter(c => c.statut === 'CALCULEE');
  const revProg  = reversements.filter(r => r.statut === 'PROGRAMME');

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Escrow & Fonds</h2>

      <div className="stat-grid" style={{ marginBottom: '1.5rem' }}>
        <StatCard icon="wallet"   cls="si-g"  label="Solde total"
          value={escrow ? `${Number(escrow.solde_total || 0).toLocaleString('fr-FR')} FCFA` : '—'} />
        <StatCard icon="shield"   cls="si-gr" label="Disponible (plateforme)"
          value={escrow ? `${Number(escrow.solde_disponible || 0).toLocaleString('fr-FR')} FCFA` : '—'} />
        <StatCard icon="trending" cls="si-b"  label="En attente"
          value={escrow ? `${Number(escrow.solde_en_attente || 0).toLocaleString('fr-FR')} FCFA` : '—'} />
        <StatCard icon="alert"    cls="si-r"  label="Actions requises"
          value={commCalc.length + revProg.length} sub="commissions + reversements" />
      </div>

      {/* Commissions à prélever */}
      {commCalc.length > 0 && (
        <div className="card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.125rem', marginBottom: '1rem' }}>
            Commissions à prélever ({commCalc.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {commCalc.map(c => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{Number(c.montant || 0).toLocaleString('fr-FR')} FCFA</span>
                  <span style={{ color: 'var(--ink4)', fontSize: '.8125rem', marginLeft: 8 }}>Taux: {(c.taux * 100).toFixed(0)}%</span>
                </div>
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  disabled={actioning === c.id}
                  onClick={() => handlePrelever(c.id)}
                  style={{ borderRadius: '.75rem' }}
                >
                  {actioning === c.id ? '…' : <span style={{display:'flex',alignItems:'center',gap:4}}><Icon name="check" size={13} color="var(--bg)"/>Prélever</span>}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reversements à effectuer */}
      {revProg.length > 0 && (
        <div className="card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.125rem', marginBottom: '1rem' }}>
            Reversements programmés ({revProg.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {revProg.map(r => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <div style={{ color: 'var(--ink)', fontWeight: 600 }}>
                    {r.proprietaire?.first_name} {r.proprietaire?.last_name}
                  </div>
                  <div style={{ color: 'var(--ink4)', fontSize: '.8125rem' }}>
                    Net: <span style={{ color: 'var(--green)', fontWeight: 600 }}>{Number(r.montant_net || 0).toLocaleString('fr-FR')} FCFA</span>
                    {r.rib_destinataire && <span style={{ marginLeft: 8 }}>RIB: {r.rib_destinataire}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  disabled={actioning === r.id}
                  onClick={() => handleReverser(r.id)}
                  style={{ borderRadius: '.75rem' }}
                >
                  {actioning === r.id ? '…' : <span style={{display:'flex',alignItems:'center',gap:4}}><Icon name="send" size={13} color="var(--bg)"/>Reverser</span>}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Derniers mouvements */}
      {escrow?.derniers_mouvements?.length > 0 && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.125rem', marginBottom: '1rem' }}>
            Derniers mouvements
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {escrow.derniers_mouvements.map((m, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: '.8125rem' }}>
                <div>
                  <Bdg v={m.type === 'CREDIT_CLIENT' ? 'bdg-green' : 'bdg-red'}>
                    <span style={{display:'flex',alignItems:'center',gap:4}}>
                      <Icon name={m.type === 'CREDIT_CLIENT' ? 'arrowup' : 'arrowdown'} size={11} color={m.type === 'CREDIT_CLIENT' ? 'var(--green)' : 'var(--red)'} />
                      {m.type === 'CREDIT_CLIENT' ? 'Crédit' : m.type === 'DEBIT_COMMISSION' ? 'Commission' : 'Reversement'}
                    </span>
                  </Bdg>
                  <span style={{ color: 'var(--ink4)', marginLeft: 8 }}>{m.note}</span>
                </div>
                <span style={{ color: m.type === 'CREDIT_CLIENT' ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
                  {m.type === 'CREDIT_CLIENT' ? '+' : '-'}{Number(m.montant || 0).toLocaleString('fr-FR')} FCFA
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!escrow && <EmptyState icon="wallet" msg="Configurez le compte escrow dans l'admin Django." />}
    </div>
  );
}

function AdminModerationAvis() {
  const [avis, setAvis]       = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSignalements()
      .then(d => setAvis(d.results || d))
      .catch(() => mesAvis().then(d => setAvis(d.results || d)).catch(() => {}))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!avis.length) return <EmptyState icon="star" msg="Aucun avis signalé à modérer." />;

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Modération des avis</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {avis.map(a => (
          <div key={a.id} className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div>
                <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{a.auteur?.first_name || `Auteur #${a.auteur}`}</span>
                <span style={{ color: 'var(--ink3)', fontSize: '.8125rem', marginLeft: 8 }}>re: {a.bien?.titre || `Bien #${a.bien}`}</span>
              </div>
              <Stars note={a.note} />
            </div>
            <p style={{ color: 'var(--ink3)', fontSize: '.875rem', lineHeight: 1.6 }}>{a.commentaire}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => toast.s('Avis approuvé')}>Approuver</button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => toast.i('Avis masqué')}>Masquer</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminLitiges() {
  const [litiges, setLitiges] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLitiges()
      .then(d => setLitiges(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!litiges.length) return <EmptyState icon="shield" msg="Aucun litige actif — tout est en ordre" />;

  const cols = '2fr 2fr 1fr 1fr';
  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Litiges</h2>
      <TblWrap cols={cols} heads={['Motif', 'Ouvert par', 'Statut', 'Date']}>
        {litiges.map(l => (
          <TblRow key={l.id} cols={cols}>
            <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{l.motif}</span>
            <span>{l.ouvert_par?.first_name || `User #${l.ouvert_par}`}</span>
            <Bdg v={l.statut === 'RESOLU' ? 'bdg-green' : l.statut === 'OUVERT' ? 'bdg-red' : 'bdg-neutral'}>{l.statut}</Bdg>
            <span>{fmtDate(l.date_ouverture)}</span>
          </TblRow>
        ))}
      </TblWrap>
    </div>
  );
}

function Revenus() {
  const [reversements, setReversements] = useState([]);
  const [loading, setLoading]           = useState(true);
  const months = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];

  useEffect(() => {
    getReversements()
      .then(d => setReversements(d.results || d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;

  // Agréger les reversements par mois
  const byMonth = Array(12).fill(0);
  reversements.forEach(r => {
    const d = new Date(r.date_reversement || r.created_at);
    if (!isNaN(d)) byMonth[d.getMonth()] += Number(r.montant_net || 0);
  });
  const max = Math.max(...byMonth, 1);
  const totalNet = reversements.reduce((s, r) => s + Number(r.montant_net || 0), 0);

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>Revenus & Reversements</h2>
      <div className="stat-grid">
        <StatCard icon="trending" cls="si-gr" label="Reversements reçus" value={reversements.length} sub="Total" />
        <StatCard icon="wallet"   cls="si-g"  label="Net total"
          value={`${totalNet.toLocaleString('fr-FR')} FCFA`} sub="Après commission 10%" />
      </div>
      <div className="card" style={{ padding: '1.5rem', marginTop: '1rem' }}>
        <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', marginBottom: '1.5rem', fontSize: '1.125rem' }}>
          Revenus nets par mois (FCFA)
        </h3>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 160 }}>
          {byMonth.map((v, i) => (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div
                title={`${months[i]}: ${v.toLocaleString('fr-FR')} FCFA`}
                style={{
                  width: '100%',
                  height: `${Math.max((v / max) * 130, v > 0 ? 8 : 4)}px`,
                  background: v > 0 ? 'var(--gold)' : 'var(--bg3)',
                  border: `1px solid ${v > 0 ? 'var(--gold-bd, #c9a96e)' : 'var(--line2)'}`,
                  borderRadius: '4px 4px 0 0',
                  minHeight: 4,
                  transition: 'all .3s',
                  cursor: v > 0 ? 'pointer' : 'default',
                }}
              />
              <span style={{ fontSize: '.55rem', color: 'var(--ink4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>{months[i]}</span>
            </div>
          ))}
        </div>
        {reversements.length === 0 && (
          <p style={{ fontSize: '.75rem', color: 'var(--ink4)', marginTop: '1rem', textAlign: 'center' }}>
            Aucun reversement enregistré pour l'instant.
          </p>
        )}
      </div>

      {/* Liste des reversements */}
      {reversements.length > 0 && (
        <div className="card" style={{ padding: '1.25rem', marginTop: '1rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1.125rem', marginBottom: '1rem' }}>
            Historique des reversements
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {reversements.map(r => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)', fontSize: '.875rem' }}>
                <div>
                  <div style={{ color: 'var(--ink)', fontWeight: 500 }}>
                    {r.date_reversement ? new Date(r.date_reversement).toLocaleDateString('fr-FR') : '—'}
                  </div>
                  {r.rib_destinataire && (
                    <div style={{ color: 'var(--ink4)', fontSize: '.75rem' }}>RIB: {r.rib_destinataire}</div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: 'var(--green)', fontWeight: 700, fontFamily: 'Cormorant Garamond,serif', fontSize: '1.0625rem' }}>
                    +{Number(r.montant_net || 0).toLocaleString('fr-FR')} FCFA
                  </div>
                  <span style={{ fontSize: '.65rem', fontWeight: 700, background: r.statut === 'EFFECTUE' ? 'var(--green-bg)' : 'var(--gold-bg)', color: r.statut === 'EFFECTUE' ? 'var(--green)' : 'var(--gold)', border: `1px solid ${r.statut === 'EFFECTUE' ? 'var(--green-bd)' : 'var(--gold-bd)'}`, borderRadius: 999, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                    {r.statut}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── MAIN DASHBOARD ─────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate         = useNavigate();
  const location         = useLocation();
  const [active, setActive] = useState('overview');
  const [col, setCol]       = useState(false);

  // Lire le paramètre ?tab= dans l'URL pour naviguer directement
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    if (tab) setActive(tab);
  }, [location.search]);

  if (!user) { navigate('/login'); return null; }

  const isAdmin = user.role === 'ADMIN' || user.is_staff;
  const isProp  = user.role === 'PROPRIETAIRE';
  const nav     = isAdmin ? ADMIN_NAV : isProp ? PROP_NAV : CLIENT_NAV;
  const name    = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;

  const renderContent = () => {
    if (active === 'overview') {
      if (isAdmin) return <AdminDashboard />;
      if (isProp)  return <ProprietaireDashboard user={user} />;
      return <ClientDashboard user={user} />;
    }
    if (active === 'biens')        return <ListeBiens user={user} />;
    if (active === 'new')          return <PublierBien onPublished={() => setActive('biens')} />;
    if (active === 'reservations')  return <ReservationsView user={user} />;
    if (active === 'profil')       return <MonProfilPage />;
    if (active === 'visites')      return <ListeVisites user={user} />;
    if (active === 'avis')         return isAdmin ? <AdminModerationAvis /> : <ListeAvis user={user} />;
    if (active === 'favoris')      return <ListeFavoris />;
    if (active === 'paiements')    return <ListePaiements user={user} />;
    if (active === 'contrats')     return <ListeContrats user={user} />;
    if (active === 'revenus')      return <Revenus />;
    if (active === 'users')        return <AdminUsers />;
    if (active === 'transactions') return <AdminTransactions />;
    if (active === 'escrow')       return <AdminEscrow />;
    if (active === 'litiges')      return <AdminLitiges />;
    return null;
  };

  return (
    <div className="dash">
      <Sidebar user={user} navItems={nav} active={active} onNav={setActive} collapsed={col} onCollapse={() => setCol(!col)} />
      <div className="dash-main">
        <div className="dash-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* ← Retour au site — toujours visible */}
            <button
              className="btn btn-outline btn-sm"
              onClick={() => navigate('/')}
              style={{ gap: 6, flexShrink: 0 }}
            >
              <Icon name="chevl" size={14} />
              Retour au site
            </button>
            <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.125rem', color: 'var(--ink)' }}>
              {isAdmin ? 'Administration' : isProp ? 'Propriétaire' : 'Client'}
              <span style={{ color: 'var(--gold)' }}> · </span>GKAT Immobilier
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ThemeToggle />
            <NotificationBell />
            <Av name={name} size={34} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await logout(); navigate('/'); }}
              style={{ color: 'var(--red)' }}>
              <Icon name="logout" size={14} />Déconnexion
            </button>
          </div>
        </div>
        <div className="dash-body">{renderContent()}</div>
      </div>
    </div>
  );
}

// ── Reservations View ────────────────────────────────────────────────────────
function ReservationsView({ user }) {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const isClient = user.role === 'CLIENT' || user.role === 'CLIENT_ACHETEUR' || user.role === 'CLIENT_LOCATAIRE';

  useEffect(() => {
    import('../../services/api').then(({ getReservations, getMesReservationsBien }) => {
      const fn = isClient ? getReservations : getMesReservationsBien;
      fn()
        .then(d => setReservations(d.results || d))
        .catch(() => {})
        .finally(() => setLoading(false));
    });
  }, []);

  const fmtDate = d => d ? new Date(d).toLocaleDateString('fr-FR') : '—';

  const handleAction = async (id, action) => {
    try {
      const { actionReservation } = await import('../../services/api');
      const updated = await actionReservation(id, action);
      setReservations(prev => prev.map(r => r.id === id ? updated : r));
      toast.s(`Réservation ${action === 'confirmer' ? 'confirmée' : 'annulée'} !`);
    } catch (err) {
      toast.e(err.message);
    }
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>Chargement…</div>;

  const STATUT_COLOR = { EN_ATTENTE: 'bdg-gold', CONFIRMEE: 'bdg-green', ANNULEE: 'bdg-red', TERMINEE: 'bdg-neutral' };

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.25rem', letterSpacing: '-.02em' }}>
        {isClient ? 'Mes réservations' : 'Réservations reçues'}
      </h2>

      {reservations.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--bg2)', borderRadius: '1rem', border: '1px solid var(--line)', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
          <Icon name="calendar" size={36} color="var(--ink4)" />
          <p style={{ marginTop: 12 }}>Aucune réservation pour l'instant.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reservations.map(r => (
            <div key={r.id} className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.0625rem', color: 'var(--ink)', fontWeight: 500, marginBottom: 4 }}>
                    {r.bien_titre || `Bien #${r.bien}`}
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem', color: 'var(--ink4)', fontSize: '.8125rem', fontFamily: 'Jost,sans-serif', flexWrap: 'wrap' }}>
                    <span style={{display:'flex',alignItems:'center',gap:4}}><Icon name="arrowright" size={12}/> Arrivée: <strong style={{ color: 'var(--ink)' }}>{fmtDate(r.date_debut)}</strong></span>
                    <span style={{display:'flex',alignItems:'center',gap:4}}><Icon name="arrowright" size={12}/> Départ: <strong style={{ color: 'var(--ink)' }}>{fmtDate(r.date_fin)}</strong></span>
                    <span style={{display:'flex',alignItems:'center',gap:4}}><Icon name="calendar" size={12}/> {r.nb_nuits} nuit{r.nb_nuits > 1 ? 's' : ''}</span>
                    {!isClient && r.client_nom && <span style={{display:'flex',alignItems:'center',gap:4}}><Icon name="user" size={12}/> {r.client_nom}</span>}
                  </div>
                  {r.reference_paiement && (
                    <div style={{ marginTop: 6, fontSize: '.75rem', color: 'var(--ink4)', fontFamily: 'DM Mono,monospace,Jost' }}>
                      Réf. paiement test: <code style={{ color: 'var(--gold)', fontWeight: 600 }}>{r.reference_paiement}</code>
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.5rem', color: 'var(--gold)', marginBottom: 6 }}>
                    {Number(r.montant_total || 0).toLocaleString('fr-FR')} FCFA
                  </div>
                  <span className={`badge ${STATUT_COLOR[r.statut] || 'bdg-neutral'}`}>{r.statut}</span>
                </div>
              </div>

              {/* Actions (propriétaire) */}
              {!isClient && r.statut === 'EN_ATTENTE' && (
                <div style={{ display: 'flex', gap: 8, marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--line)' }}>
                  <button type="button" className="btn btn-dark btn-sm" onClick={() => handleAction(r.id, 'confirmer')} style={{display:'flex',alignItems:'center',gap:5}}>
                    <Icon name="check" size={13} color="var(--bg)"/> Confirmer
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--red)', display:'flex', alignItems:'center', gap:5 }} onClick={() => handleAction(r.id, 'annuler')}>
                    <Icon name="x" size={13} color="var(--red)"/> Refuser
                  </button>
                </div>
              )}
              {isClient && r.statut === 'EN_ATTENTE' && (
                <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--line)' }}>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => handleAction(r.id, 'annuler')}>
                    Annuler la réservation
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
