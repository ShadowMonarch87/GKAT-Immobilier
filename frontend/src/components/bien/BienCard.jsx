import { useState } from 'react';

// Résoudre l'URL d'une photo (relative /media/... ou absolue http://...)
function resolvePhotoUrl(url) {
  if (!url) return null;
  // Si c'est déjà une URL absolue avec un autre host, la retourner telle quelle
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // Si c'est une URL relative (/media/...), elle sera proxifiée par Vite
  return url;
}
import { Icon, Bdg, Stars, toast } from '../ui';
import { fmtPrix } from '../../utils/helpers';
import { toggleFavori } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const TYPE_LBL = { MAISON: 'Maison', APPARTEMENT: 'Appartement', TERRAIN: 'Terrain' };

export default function BienCard({ bien, onOpen }) {
  const { user }  = useAuth();
  const [fav, setFav] = useState(bien.est_favori || false);

  const tx     = bien.type_transaction || 'VENTE';
  const photo  = resolvePhotoUrl(bien.photo_principale)
    || 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=700&q=60';
  const pieces = bien.nombre_pieces || 0;
  const sdb    = bien.nombre_sdb    || 0;

  // Détails spécifiques
  const hasGarage   = bien.detail_maison?.presence_garage;
  const hasPiscine  = bien.detail_maison?.presence_piscine;
  const hasJardin   = bien.detail_maison?.surface_jardin > 0;
  const hasAscenseur= bien.detail_appartement?.presence_ascenseur;

  const handleFav = async (e) => {
    e.stopPropagation();
    if (!user) { toast.e('Connectez-vous pour ajouter aux favoris'); return; }
    try {
      const res = await toggleFavori(bien.id);
      setFav(res.est_favori);
      toast.s(res.est_favori ? 'Ajouté aux favoris ♥' : 'Retiré des favoris');
    } catch (err) {
      toast.e(err.message || 'Erreur favoris');
    }
  };

  // Localisation : ville + quartier (si disponible)
  const localisation = [bien.ville, bien.quartier].filter(Boolean).join(', ');

  return (
    <div className="prop-card" onClick={() => onOpen && onOpen(bien)}>
      {/* Image */}
      <div className="prop-img">
        <img src={photo} alt={bien.titre} loading="lazy"
          onError={e => { e.target.src = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=700&q=60'; }} />
        <div className="prop-img-fade" />
        <div className="prop-badges">
          <Bdg v={tx === 'VENTE' ? 'bdg-gold' : 'bdg-blue'}>
            {tx === 'VENTE' ? 'Vente' : 'Location'}
          </Bdg>
          <Bdg v="bdg-dark">{TYPE_LBL[bien.type_bien] || bien.type_bien}</Bdg>
        </div>
        <div className="prop-price-ov">{fmtPrix(bien.prix, tx)}</div>
        <button
          className={`prop-fav${fav ? ' on' : ''}`}
          onClick={handleFav}
          title={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          ♥
        </button>
      </div>

      {/* Body */}
      <div className="prop-body">
        <div className="prop-title">{bien.titre}</div>

        <div className="prop-loc">
          <Icon name="map" size={13} color="var(--gold)" />
          {localisation}
        </div>

        <hr className="prop-divider" />

        {/* Stats : chambres, sdb, surface, extras */}
        <div className="prop-stats-row">
          {/* Chambres */}
          {pieces > 0 && (
            <div className="psi" title={`${pieces} chambre${pieces > 1 ? 's' : ''}`}>
              <Icon name="bed" size={14} color="var(--gold)" />
              <span className="v">{pieces}</span>
              <span className="l">ch.</span>
            </div>
          )}

          {/* Salles de bain */}
          {sdb > 0 && (
            <div className="psi" title={`${sdb} salle${sdb > 1 ? 's' : ''} de bain`}>
              <Icon name="bath" size={14} color="var(--gold)" />
              <span className="v">{sdb}</span>
              <span className="l">sdb</span>
            </div>
          )}

          {/* Surface */}
          <div className="psi" title={`${bien.surface} m²`}>
            <Icon name="max" size={14} color="var(--gold)" />
            <span className="v">{bien.surface}</span>
            <span className="l">m²</span>
          </div>

          {/* Extras */}
          {hasGarage    && <div className="psi" title="Garage"><Icon name="car"  size={14} color="var(--gold)" /></div>}
          {hasPiscine   && <div className="psi" title="Piscine"><span style={{ fontSize: '.875rem' }}>🏊</span></div>}
          {hasJardin    && <div className="psi" title="Jardin"><Icon name="tree" size={14} color="var(--gold)" /></div>}
          {hasAscenseur && <div className="psi" title="Ascenseur"><span style={{ fontSize: '.875rem' }}>🛗</span></div>}
        </div>

        <div className="prop-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Stars note={bien.note_moyenne || 0} />
            <span style={{ color: 'var(--gold)', fontWeight: 600, fontSize: '.8125rem' }}>
              {bien.note_moyenne ? Number(bien.note_moyenne).toFixed(1) : '—'}
            </span>
            <span style={{ color: 'var(--ink4)', fontSize: '.75rem' }}>({bien.nb_avis || 0})</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', display: 'inline-block', flexShrink: 0 }} />
            <span style={{ color: 'var(--ink4)', fontSize: '.75rem', fontWeight: 500 }}>Disponible</span>
          </div>
        </div>
      </div>
    </div>
  );
}
