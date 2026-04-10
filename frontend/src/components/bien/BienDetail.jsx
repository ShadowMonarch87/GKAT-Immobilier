import { useState, useEffect } from 'react';
import { Modal, Icon, Bdg, Stars, toast } from '../ui';
import { fmtPrix } from '../../utils/helpers';
import KuulaViewer from '../viewer/KuulaViewer';
import PropertyMap from '../map/PropertyMap';
import ReservationCalendar from './ReservationCalendar';
import { useAuth } from '../../context/AuthContext';
import { getBien, createVisite, createReservation, getAvis, postAvis, eligibilite, creerPaiement } from '../../services/api';

function resolvePhotoUrl(url) {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return url;
}

const TYPE_LBL = { MAISON: 'Maison', APPARTEMENT: 'Appartement', TERRAIN: 'Terrain' };

export default function BienDetail({ bien: bienLight, onClose }) {
  const { user } = useAuth();
  const [bien, setBien]     = useState(bienLight);
  const [tab, setTab]       = useState('info');
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showVisiteForm, setShowVisiteForm] = useState(false);
  const [visiteForm, setVisiteForm] = useState({ date_visite: '', duree: 60, commentaires: '' });
  const [sending, setSending] = useState(false);
  const [reservationMessage, setReservationMessage] = useState('');
  const [avis, setAvis] = useState([]);
  const [avisForm, setAvisForm] = useState({ note: 5, commentaire: '' });
  const [peutNoter, setPeutNoter] = useState(false);
  const [avisEnvoi, setAvisEnvoi] = useState(false);
  const [showAchatModal, setShowAchatModal] = useState(false);
  const [achatForm, setAchatForm] = useState({ type_paiement: 'ACOMPTE_VENTE', mode_paiement: 'VIREMENT', montant: '' });
  const [achatEnvoi, setAchatEnvoi] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);

  // Charger le détail complet si on a la version légère
  useEffect(() => {
    if (!bienLight?.description && bienLight?.id) {
      setLoadingDetail(true);
      getBien(bienLight.id)
        .then(setBien)
        .catch(() => {})
        .finally(() => setLoadingDetail(false));
    }
  }, [bienLight?.id]);

  // Charger les avis et l'éligibilité
  useEffect(() => {
    if (!bienLight?.id) return;
    getAvis(bienLight.id).then(d => setAvis(d.results || d)).catch(() => {});
    if (user) {
      eligibilite(bienLight.id).then(d => setPeutNoter(d?.peut_laisser_avis === true)).catch(() => {});
    }
  }, [bienLight?.id, user]);

  const tx     = bien.type_transaction || 'VENTE';
  const photos = bien.photos_gratuites || [];
  const photo  = resolvePhotoUrl(photos[photoIdx]?.image_url)
    || resolvePhotoUrl(bien.photo_principale)
    || 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=700&q=60';

  // Bloquer les actions si l'utilisateur est le propriétaire du bien
  const estProprietaire = user && bien.proprietaire && (
    user.id === bien.proprietaire.id ||
    user.username === bien.proprietaire.username
  );

  const handleVisite = async (e) => {
    e.preventDefault();
    if (!user) { toast.e('Connectez-vous pour réserver une visite'); return; }
    setSending(true);
    try {
      await createVisite({ bien_id: bien.id, ...visiteForm, duree: Number(visiteForm.duree) });
      toast.s('Visite demandée ! L\'agent vous contacte sous 24h.');
      setShowVisiteForm(false);
    } catch (err) {
      toast.e(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleReservation = async ({ dateDebut, dateFin, nbNuits, prixNuit, montantTotal }) => {
    if (!user) { toast.e('Connectez-vous pour réserver'); return; }
    setSending(true);
    try {
      await createReservation({
        bien: bien.id,
        date_debut: dateDebut,
        date_fin: dateFin,
        prix_nuit: prixNuit || Math.round(Number(bien.prix) / 30),
        message: reservationMessage,
      });
      toast.s(`Réservation envoyée ! ${nbNuits} nuit(s) du ${dateDebut} au ${dateFin}. Le propriétaire confirme sous 24h.`);
      setTab('info');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleAvis = async (e) => {
    e.preventDefault();
    if (!user) { toast.e('Connectez-vous pour laisser un avis'); return; }
    setAvisEnvoi(true);
    try {
      const nouvelAvis = await postAvis(bien.id, avisForm);
      setAvis(prev => [nouvelAvis, ...prev]);
      setPeutNoter(false);
      setAvisForm({ note: 5, commentaire: '' });
      toast.s('Avis publié avec succès !');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setAvisEnvoi(false);
    }
  };

  const handleAchat = async (e) => {
    e.preventDefault();
    if (!user) { toast.e('Connectez-vous pour acheter'); return; }

    const prixBien = Number(bien.prix);
    const montantSaisi = Number(achatForm.montant);

    // Validation stricte : le montant doit être exactement le prix du bien
    if (!achatForm.montant || montantSaisi !== prixBien) {
      toast.e(`Le montant doit être exactement ${prixBien.toLocaleString('fr-FR')} FCFA pour valider l'achat.`);
      return;
    }

    setAchatEnvoi(true);
    try {
      await creerPaiement({
        bien: bien.id,
        type_paiement: 'SOLDE_VENTE',
        mode_paiement: achatForm.mode_paiement,
        montant: prixBien,
      });
      toast.s('Achat confirmé ! L\'équipe GKAT vous contacte sous 24h pour finaliser.');
      setShowAchatModal(false);
    } catch (err) {
      toast.e(err.message);
    } finally {
      setAchatEnvoi(false);
    }
  };

  const hasCoords = bien.latitude && bien.longitude;
  const mapBien = {
    ...bien,
    lat: parseFloat(bien.latitude  || 6.1375),
    lng: parseFloat(bien.longitude || 1.2123),
  };

  return (
    <Modal open={true} onClose={onClose} title={bien.titre} maxW="1080px">
      {loadingDetail && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
          Chargement du détail…
        </div>
      )}

      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
        {/* ── LEFT ── */}
        <div style={{ flex: '1 1 420px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Tab selector */}
          <div className="tabs-bar">
            {[
              ['info', 'Photos'],
              ['360',  bien.kuula_url ? '⭕ Visite 360°' : 'Visite 360°'],
              ['map',  'Carte'],
              ['avis', `Avis (${avis.length})`],
              ...(tx === 'LOCATION' && !estProprietaire ? [['reservation', 'Réserver']] : []),
            ].map(([v, l]) => (
              <button type="button" key={v} className={`tab${tab === v ? ' on' : ''}`} onClick={() => setTab(v)}>
                {v === '360' && <Icon name="vr" size={13} />}{v === 'avis' && <Icon name="star" size={13} />}{l}
              </button>
            ))}
          </div>

          {/* Photo gallery */}
          {tab === 'info' && (
            <div style={{ borderRadius: '.875rem', overflow: 'hidden', border: '1px solid var(--line)' }}>
              {/* Image principale + flèches */}
              <div style={{ position: 'relative' }}>
                <img
                  src={photo} alt={bien.titre}
                  style={{ width: '100%', height: 300, objectFit: 'cover', display: 'block' }}
                  onError={e => { e.target.src = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=700&q=60'; }}
                />
                {photos.length > 1 && (
                  <>
                    {/* Flèche gauche */}
                    <button
                      type="button"
                      onClick={() => setPhotoIdx(i => (i - 1 + photos.length) % photos.length)}
                      aria-label="Photo précédente"
                      style={{
                        position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,.45)', border: 'none', borderRadius: '50%',
                        width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', backdropFilter: 'blur(4px)', transition: 'background .15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,.7)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,.45)'}
                    >
                      <Icon name="arrowleft" size={16} color="#fff" />
                    </button>
                    {/* Flèche droite */}
                    <button
                      type="button"
                      onClick={() => setPhotoIdx(i => (i + 1) % photos.length)}
                      aria-label="Photo suivante"
                      style={{
                        position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,.45)', border: 'none', borderRadius: '50%',
                        width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', backdropFilter: 'blur(4px)', transition: 'background .15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,.7)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,.45)'}
                    >
                      <Icon name="arrowright" size={16} color="#fff" />
                    </button>
                    {/* Compteur */}
                    <div style={{
                      position: 'absolute', bottom: 8, right: 10,
                      background: 'rgba(0,0,0,.5)', color: '#fff', fontSize: '.7rem',
                      padding: '2px 8px', borderRadius: 99, backdropFilter: 'blur(4px)',
                      fontFamily: 'Jost,sans-serif', letterSpacing: '.04em',
                    }}>
                      {photoIdx + 1} / {photos.length}
                    </div>
                  </>
                )}
              </div>

              {/* Miniatures scrollables */}
              {photos.length > 1 && (
                <div style={{ display: 'flex', gap: 6, padding: 8, background: 'var(--bg2)', overflowX: 'auto', scrollbarWidth: 'thin' }}>
                  {photos.map((p, i) => (
                    <img key={i} src={resolvePhotoUrl(p.image_url)} alt={`Photo ${i+1}`}
                      onClick={() => setPhotoIdx(i)}
                      style={{
                        width: 72, height: 52, objectFit: 'cover', borderRadius: 6, flexShrink: 0, cursor: 'pointer',
                        border: i === photoIdx ? '2px solid var(--gold)' : '1px solid var(--line)',
                        opacity: i === photoIdx ? 1 : 0.65,
                        transition: 'border .15s, opacity .15s',
                      }}
                      onError={e => e.target.style.display = 'none'}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Kuula 360 */}
          {tab === '360' && (
            <div style={{ height: 380, borderRadius: '.875rem', overflow: 'hidden', border: '1px solid var(--line)' }}>
              {bien.kuula_url ? (
                <div style={{ width: '100%', height: '100%', background: '#0a0a0a', display: 'flex', flexDirection: 'column' }}>
                  <iframe
                    src={bien.kuula_url}
                    title="Visite 360°"
                    style={{ width: '100%', flex: 1, border: 'none' }}
                    allowFullScreen
                    allow="xr-spatial-tracking; gyroscope; accelerometer"
                  />
                </div>
              ) : (
                <div style={{ width: '100%', height: '100%', background: '#111', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                  <Icon name="home" size={40} color="rgba(255,255,255,.3)" />
                  <p style={{ color: 'rgba(255,255,255,.5)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem', textAlign: 'center', lineHeight: 1.6, padding: '0 2rem' }}>
                    Aucune visite 360° disponible pour ce bien.<br />
                    <span style={{ color: 'rgba(255,255,255,.3)', fontSize: '.8125rem' }}>
                      Le propriétaire peut en ajouter une depuis son tableau de bord.
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Map */}
          {tab === 'map' && (
            <div style={{ height: 300, borderRadius: '.875rem', overflow: 'hidden', border: '1px solid var(--line)' }}>
              {hasCoords ? (
                <PropertyMap biens={[mapBien]} height="300px" center={[mapBien.lat, mapBien.lng]} />
              ) : (
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg2)', gap: 8 }}>
                  <Icon name="pin" size={32} color="var(--ink4)" />
                  <p style={{ color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem', textAlign: 'center' }}>
                    Localisation GPS non renseignée pour ce bien.<br/>
                    <span style={{ fontSize: '.8125rem' }}>Le propriétaire peut l'ajouter depuis son tableau de bord.</span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Avis */}
          {tab === 'avis' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Formulaire si éligible */}
              {user && peutNoter && (
                <form onSubmit={handleAvis} style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.875rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ fontFamily: 'Cormorant Garamond,serif', color: 'var(--ink)', fontSize: '1rem', fontWeight: 500 }}>
                    Laisser un avis
                  </div>
                  {/* Sélecteur de note */}
                  <div>
                    <label className="form-label">Note</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {[1,2,3,4,5].map(n => (
                        <button key={n} type="button"
                          onClick={() => setAvisForm(p => ({ ...p, note: n }))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
                          aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                        >
                          <svg width="24" height="24" viewBox="0 0 24 24" fill={n <= avisForm.note ? 'var(--gold)' : 'none'} stroke="var(--gold)" strokeWidth="1.5">
                            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                          </svg>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="form-label">Commentaire</label>
                    <textarea
                      className="form-input" rows={3} required
                      placeholder="Partagez votre expérience de visite…"
                      value={avisForm.commentaire}
                      onChange={e => setAvisForm(p => ({ ...p, commentaire: e.target.value }))}
                    />
                  </div>
                  <button type="submit" className="btn btn-dark" disabled={avisEnvoi}
                    style={{ alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="send" size={13} color="var(--bg)" />
                    {avisEnvoi ? 'Publication…' : 'Publier l\'avis'}
                  </button>
                </form>
              )}

              {/* Message si connecté mais pas éligible */}
              {user && !peutNoter && (
                <div style={{ background: 'var(--blue-bg)', border: '1px solid var(--blue-bd)', borderRadius: '.875rem', padding: '1rem', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <Icon name="info" size={16} color="var(--blue)" />
                  <p style={{ color: 'var(--blue)', fontFamily: 'Jost,sans-serif', fontSize: '.8125rem', lineHeight: 1.6, margin: 0 }}>
                    Pour laisser un avis, vous devez avoir effectué une visite physique vérifiée ou réalisé un paiement validé pour ce bien.
                  </p>
                </div>
              )}

              {/* Message si non connecté */}
              {!user && (
                <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.875rem', padding: '1rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Icon name="lock" size={16} color="var(--ink4)" />
                  <p style={{ color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.8125rem', margin: 0 }}>
                    Connectez-vous et effectuez une visite pour laisser un avis.
                  </p>
                </div>
              )}

              {/* Liste des avis */}
              {avis.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', background: 'var(--bg2)', borderRadius: '.875rem', border: '1px solid var(--line)', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
                  <Icon name="star" size={32} color="var(--ink4)" />
                  <p style={{ marginTop: 8 }}>Aucun avis pour ce bien pour l'instant.</p>
                </div>
              ) : (
                avis.map(a => (
                  <div key={a.id} style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.875rem', padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--gold)', fontSize: '.75rem' }}>
                          {(a.auteur?.full_name?.[0] || a.auteur?.username?.[0] || '?').toUpperCase()}
                        </div>
                        <div>
                          <div style={{ color: 'var(--ink)', fontWeight: 600, fontSize: '.875rem' }}>
                            {a.auteur?.full_name || a.auteur?.username || 'Anonyme'}
                          </div>
                          <div style={{ color: 'var(--ink4)', fontSize: '.7rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Icon name="check" size={10} color="var(--green)" />
                            {a.auteur?.username && a.auteur.username !== a.auteur?.full_name && (
                              <span style={{ color: 'var(--ink4)' }}>@{a.auteur.username} · </span>
                            )}
                            Visite vérifiée{a.visite_date ? ` · ${a.visite_date}` : ''}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <Stars note={a.note} />
                        <span style={{ fontSize: '.7rem', color: 'var(--ink4)' }}>
                          {a.date_creation ? new Date(a.date_creation).toLocaleDateString('fr-FR') : ''}
                        </span>
                      </div>
                    </div>
                    {a.titre && (
                      <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '.875rem', marginBottom: 4 }}>{a.titre}</div>
                    )}
                    <p style={{ color: 'var(--ink3)', fontSize: '.875rem', lineHeight: 1.65, margin: 0 }}>{a.commentaire}</p>
                    {a.reponse_proprietaire && (
                      <div style={{ marginTop: 10, padding: '.75rem', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '.625rem' }}>
                        <div style={{ fontSize: '.7rem', color: 'var(--gold)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>
                          Réponse du propriétaire
                        </div>
                        <p style={{ color: 'var(--ink3)', fontSize: '.8125rem', lineHeight: 1.6, margin: 0 }}>{a.reponse_proprietaire}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Reservation calendar - LOCATION only */}
          {tab === 'reservation' && tx === 'LOCATION' && (
            <div style={{ borderRadius: '.875rem', border: '1px solid var(--line)', padding: '1.25rem', background: 'var(--surface)' }}>
              {!user ? (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
                  <Icon name="lock" size={24} color="var(--ink4)" />
                  <p style={{ marginTop: 8 }}>Connectez-vous pour réserver ce bien.</p>
                </div>
              ) : (
                <>
                  <ReservationCalendar
                    bienId={bien.id}
                    prixNuit={bien.prix_nuit > 0 ? Number(bien.prix_nuit) : Math.round(Number(bien.prix) / 30)}
                    onConfirm={handleReservation}
                    disabled={sending}
                  />
                  <div style={{ marginTop: 10 }}>
                    <label className="form-label">Message au propriétaire (optionnel)</label>
                    <textarea
                      className="form-input" rows={2}
                      placeholder="Présentez-vous, posez vos questions…"
                      value={reservationMessage}
                      onChange={e => setReservationMessage(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Stats rapides */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
            {[
              { i: 'max',  v: `${bien.surface} m²`,          l: 'Surface' },
              { i: 'bed',  v: bien.nombre_pieces || '—',      l: 'Chambres' },
              { i: 'bath', v: bien.nombre_sdb || '—',         l: 'Sdb' },
              { i: 'map',  v: bien.quartier || bien.ville,    l: bien.quartier ? 'Quartier' : 'Ville' },
            ].map(s => (
              <div key={s.l} style={{ background: 'var(--bg2)', borderRadius: '.75rem', padding: '10px 8px', textAlign: 'center', border: '1px solid var(--line)' }}>
                <Icon name={s.i} size={17} color="var(--gold)" />
                <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.125rem', color: 'var(--ink)', margin: '4px 0 2px' }}>{s.v}</div>
                <div style={{ fontSize: '.625rem', color: 'var(--ink4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em' }}>{s.l}</div>
              </div>
            ))}
          </div>

          {/* Détails spécifiques */}
          {bien.detail_maison && (
            <div style={{ background: 'var(--bg2)', borderRadius: '.75rem', padding: '1rem', border: '1px solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Bdg v="bdg-neutral">{bien.detail_maison.type_maison}</Bdg>
              {bien.detail_maison.nombre_etages > 0 && <Bdg v="bdg-neutral">{bien.detail_maison.nombre_etages} étage{bien.detail_maison.nombre_etages > 1 ? 's' : ''}</Bdg>}
              {bien.detail_maison.presence_garage  && <Bdg v="bdg-neutral">Garage</Bdg>}
              {bien.detail_maison.presence_piscine && <Bdg v="bdg-neutral">Piscine</Bdg>}
              {bien.detail_maison.surface_jardin > 0 && <Bdg v="bdg-neutral">Jardin {bien.detail_maison.surface_jardin} m²</Bdg>}
            </div>
          )}
          {bien.detail_appartement && (
            <div style={{ background: 'var(--bg2)', borderRadius: '.75rem', padding: '1rem', border: '1px solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Bdg v="bdg-neutral">{bien.detail_appartement.type_appartement}</Bdg>
              <Bdg v="bdg-neutral">Étage {bien.detail_appartement.etage}</Bdg>
              {bien.detail_appartement.presence_ascenseur && <Bdg v="bdg-neutral">Ascenseur</Bdg>}
              {bien.detail_appartement.charges_copro > 0 && <Bdg v="bdg-neutral">Charges {Number(bien.detail_appartement.charges_copro).toLocaleString('fr-FR')} FCFA/mois</Bdg>}
            </div>
          )}
          {bien.detail_terrain && (
            <div style={{ background: 'var(--bg2)', borderRadius: '.75rem', padding: '1rem', border: '1px solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Bdg v="bdg-neutral">{bien.detail_terrain.type_terrain}</Bdg>
              {bien.detail_terrain.constructible && <Bdg v="bdg-green">Constructible</Bdg>}
              {bien.detail_terrain.viabilise && <Bdg v="bdg-green">Viabilisé</Bdg>}
              {bien.detail_terrain.superficie > 0 && <Bdg v="bdg-neutral">{bien.detail_terrain.superficie} m² terrain</Bdg>}
            </div>
          )}
        </div>

        {/* ── RIGHT ── */}
        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Prix CTA */}
          <div style={{ background: 'var(--gold-bg)', border: '1.5px solid var(--gold-bd)', borderRadius: '.875rem', padding: '1.25rem' }}>
            <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '2.25rem', color: 'var(--ink)', fontWeight: 500, lineHeight: 1 }}>
              {fmtPrix(bien.prix, tx)}
            </div>
            {bien.surface && (
              <div style={{ color: 'var(--ink3)', fontSize: '.8125rem', marginTop: 4 }}>
                {Math.round(Number(bien.prix) / bien.surface).toLocaleString('fr-FR')} FCFA/m²
              </div>
            )}

            {!showVisiteForm ? (
              <>
                {estProprietaire ? (
                  <div style={{ marginTop: '1rem', padding: '.875rem 1rem', background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.75rem', fontSize: '.8125rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', textAlign: 'center', lineHeight: 1.6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    <Icon name="home" size={14} color="var(--ink4)" /> Vous êtes le propriétaire de ce bien
                  </div>
                ) : (
                  <>
                    <button
                      className="btn btn-dark"
                      style={{ width: '100%', justifyContent: 'center', marginTop: '1rem', marginBottom: 8 }}
                      onClick={() => user ? setShowVisiteForm(true) : toast.e('Connectez-vous pour planifier une visite')}
                    >
                      <Icon name="calendar" size={14} color="var(--bg)" /> Planifier une visite
                    </button>
                    {tx === 'LOCATION' && (
                      <button
                        className="btn btn-outline"
                        style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }}
                        onClick={() => user ? setTab('reservation') : toast.e('Connectez-vous pour réserver')}
                      >
                        <Icon name="calendar" size={14} /> Réserver ce bien
                      </button>
                    )}
                    {tx === 'VENTE' && (
                      <button
                        className="btn btn-outline"
                        style={{ width: '100%', justifyContent: 'center', marginBottom: 8, borderColor: 'var(--gold)', color: 'var(--gold)' }}
                        onClick={() => user ? setShowAchatModal(true) : toast.e('Connectez-vous pour acheter')}
                      >
                        <Icon name="key" size={14} color="var(--gold)" /> Acheter ce bien
                      </button>
                    )}
                  </>                )}
                <button
                  className="btn btn-outline"
                  style={{ width: '100%', justifyContent: 'center', marginTop: estProprietaire ? 8 : 0 }}
                  onClick={() => setTab('360')}
                >
                  <Icon name="vr" size={14} /> Visite 360° Kuula
                </button>
              </>
            ) : (
              <form onSubmit={handleVisite} style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label className="form-label">Date et heure souhaitées</label>
                  <input
                    className="form-input" type="datetime-local" required
                    min={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                    value={visiteForm.date_visite}
                    onChange={e => setVisiteForm(p => ({ ...p, date_visite: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label">Message (optionnel)</label>
                  <textarea
                    className="form-input" rows={2} placeholder="Questions ou remarques…"
                    value={visiteForm.commentaires}
                    onChange={e => setVisiteForm(p => ({ ...p, commentaires: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-dark" disabled={sending}
                    style={{ flex: 1, justifyContent: 'center' }}>
                    {sending ? 'Envoi…' : 'Confirmer'}
                  </button>
                  <button type="button" className="btn btn-ghost"
                    onClick={() => setShowVisiteForm(false)}>
                    Annuler
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Badges */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <Bdg v={tx === 'VENTE' ? 'bdg-gold' : 'bdg-blue'}>{tx}</Bdg>
            <Bdg v="bdg-neutral">{TYPE_LBL[bien.type_bien] || bien.type_bien}</Bdg>
            <Bdg v={bien.statut === 'DISPONIBLE' ? 'bdg-green' : 'bdg-neutral'}>{bien.statut}</Bdg>
            {bien.visite_virtuelle_disponible && <Bdg v="bdg-blue"><Icon name="vr" size={9} /> 360°</Bdg>}
          </div>

          {/* Description */}
          <div>
            <div className="form-label" style={{ marginBottom: '.5rem' }}>Description</div>
            <p style={{ color: 'var(--ink2)', fontSize: '.875rem', lineHeight: 1.75, fontWeight: 300, background: 'var(--bg2)', borderRadius: '.75rem', padding: '1rem', border: '1px solid var(--line)' }}>
              {bien.description || 'Aucune description disponible.'}
            </p>
          </div>

          {/* Note */}
          <div>
            <div className="form-label" style={{ marginBottom: '.5rem' }}>Avis vérifiés</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg2)', borderRadius: '.75rem', padding: '1rem', border: '1px solid var(--line)' }}>
              <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '2.5rem', color: 'var(--gold)', lineHeight: 1 }}>
                {bien.note_moyenne ? Number(bien.note_moyenne).toFixed(1) : '—'}
              </div>
              <div>
                <Stars note={bien.note_moyenne || 0} />
                <div style={{ color: 'var(--ink4)', fontSize: '.75rem', marginTop: 4 }}>
                  {bien.nb_avis || 0} avis · Visites vérifiées
                </div>
              </div>
            </div>
          </div>

          {/* Propriétaire */}
          {bien.proprietaire && (
            <div>
              <div className="form-label" style={{ marginBottom: '.5rem' }}>Propriétaire</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg2)', borderRadius: '.75rem', padding: '.875rem', border: '1px solid var(--line)' }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: 'var(--gold)', fontSize: '.8rem' }}>
                  {(bien.proprietaire.first_name?.[0] || '') + (bien.proprietaire.last_name?.[0] || '')}
                </div>
                <div>
                  <div style={{ color: 'var(--ink)', fontWeight: 600, fontSize: '.875rem' }}>
                    {bien.proprietaire.first_name} {bien.proprietaire.last_name}
                  </div>
                  <div style={{ color: 'var(--ink4)', fontSize: '.75rem' }}>Propriétaire vérifié</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal Achat ── */}
      {showAchatModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: 'var(--surface)', borderRadius: '1rem', padding: '2rem', width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,.3)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.375rem', color: 'var(--ink)', fontWeight: 500 }}>
                Acheter ce bien
              </div>
              <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={() => setShowAchatModal(false)}>
                <Icon name="x" size={16} />
              </button>
            </div>

            <div style={{ background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', borderRadius: '.75rem', padding: '.875rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--ink3)', fontSize: '.8125rem', fontFamily: 'Jost,sans-serif' }}>{bien.titre}</span>
              <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--ink)', fontWeight: 500 }}>{fmtPrix(bien.prix, 'VENTE')}</span>
            </div>

            <form onSubmit={handleAchat} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Type fixe — solde vente total */}
              <div style={{ background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', borderRadius: '.75rem', padding: '.875rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                <Icon name="key" size={16} color="var(--gold)" />
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--gold)', fontSize: '.875rem' }}>Paiement total — Solde vente</div>
                  <div style={{ color: 'var(--ink4)', fontSize: '.75rem' }}>Le montant intégral est requis pour valider l'achat</div>
                </div>
              </div>

              {/* Montant obligatoire avec validation visuelle */}
              <div>
                <label className="form-label">
                  Montant total à saisir (FCFA) <span style={{ color: 'var(--red)' }}>*</span>
                </label>
                <input
                  className="form-input"
                  type="number"
                  min="1"
                  required
                  placeholder={`Saisir exactement ${Number(bien.prix).toLocaleString('fr-FR')}`}
                  value={achatForm.montant}
                  onChange={e => setAchatForm(p => ({ ...p, montant: e.target.value }))}
                  style={{
                    borderColor: achatForm.montant
                      ? Number(achatForm.montant) === Number(bien.prix) ? 'var(--green)' : 'var(--red)'
                      : undefined,
                  }}
                />
                {achatForm.montant && Number(achatForm.montant) !== Number(bien.prix) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5, color: 'var(--red)', fontSize: '.8125rem' }}>
                    <Icon name="alert" size={13} color="var(--red)" />
                    Montant incorrect. Le prix exact est {Number(bien.prix).toLocaleString('fr-FR')} FCFA.
                  </div>
                )}
                {achatForm.montant && Number(achatForm.montant) === Number(bien.prix) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5, color: 'var(--green)', fontSize: '.8125rem' }}>
                    <Icon name="check" size={13} color="var(--green)" />
                    Montant correct.
                  </div>
                )}
              </div>

              {/* Mode de paiement */}
              <div>
                <label className="form-label">Mode de paiement</label>
                <select className="form-input" value={achatForm.mode_paiement}
                  onChange={e => setAchatForm(p => ({ ...p, mode_paiement: e.target.value }))}>
                  <option value="VIREMENT">Virement bancaire</option>
                  <option value="CB">Carte bancaire</option>
                  <option value="CHEQUE">Chèque</option>
                  <option value="ESPECES">Espèces</option>
                </select>
              </div>

              <div style={{ background: 'var(--red-bg)', border: '1px solid var(--red-bd)', borderRadius: '.75rem', padding: '.875rem', fontSize: '.8125rem', color: 'var(--red)', lineHeight: 1.6 }}>
                <Icon name="alert" size={13} color="var(--red)" /> Vous devez saisir le montant exact du bien. Toute valeur différente sera automatiquement refusée.
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="submit"
                  className="btn btn-dark"
                  disabled={achatEnvoi || !achatForm.montant || Number(achatForm.montant) !== Number(bien.prix)}
                  style={{ flex: 1, justifyContent: 'center', opacity: (!achatForm.montant || Number(achatForm.montant) !== Number(bien.prix)) ? 0.5 : 1 }}
                >
                  <Icon name="key" size={14} color="var(--bg)" />
                  {achatEnvoi ? 'Traitement…' : 'Confirmer l\'achat'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAchatModal(false)}>
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Modal>
  );
}
