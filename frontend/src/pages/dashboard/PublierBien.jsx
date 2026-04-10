import { useState, useRef } from 'react';
import { Icon, toast } from '../../components/ui';
import { createBien, uploadPhoto } from '../../services/api';

const TYPE_BIEN_OPTIONS = [
  ['MAISON', 'Maison'],
  ['APPARTEMENT', 'Appartement'],
  ['TERRAIN', 'Terrain'],
];
const TYPE_MAISON_OPTIONS = [
  ['INDIVIDUELLE','Individuelle'],['MITOYENNE','Mitoyenne'],
  ['VILLA','Villa'],['CHALET','Chalet'],['MANOIR','Manoir'],
];
const TYPE_APPART_OPTIONS = [
  ['STUDIO','Studio'],['T1','T1'],['T2','T2'],['T3','T3'],
  ['T4','T4'],['T5_PLUS','T5+'],['DUPLEX','Duplex'],['LOFT','Loft'],
];
const TYPE_TERRAIN_OPTIONS = [
  ['URBAIN','Urbain'],['AGRICOLE','Agricole'],
  ['A_BATIR','À bâtir'],['COMMERCIAL','Commercial'],
];

function Label({ children, required }) {
  return (
    <label className="form-label">
      {required && <span style={{ color: 'var(--red)', marginRight: 3 }}>*</span>}
      {children}
    </label>
  );
}

export default function PublierBien({ onPublished }) {
  const [loading, setLoading]     = useState(false);
  const [bienCree, setBienCree]   = useState(null); // id du bien créé pour les photos
  const [photos, setPhotos]       = useState([]);   // fichiers locaux prévisualisés
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const [f, setF] = useState({
    titre: '', type_bien: 'MAISON', type_transaction: 'VENTE',
    prix: '', surface: '', adresse: '', ville: 'Lomé',
    quartier: '',
    nombre_pieces: '', nombre_sdb: '',
    description: '',
    // Maison
    nombre_etages: '1', surface_jardin: '0',
    presence_garage: false, presence_piscine: false,
    type_maison: 'INDIVIDUELLE',
    // Appartement
    etage: '0', presence_ascenseur: false,
    numero_porte: '', charges_copro: '0', type_appartement: 'T2',
    // Terrain
    constructible: false, type_terrain: 'URBAIN',
    superficie: '', viabilise: false,
    // Kuula
    kuula_url: '',
    // GPS (optionnel)
    latitude: '',
    longitude: '',
  });

  const up  = k => e => setF(p => ({ ...p, [k]: e.target.value }));
  const tog = k => () => setF(p => ({ ...p, [k]: !p[k] }));

  // Gestion photos locales (prévisualisation)
  const handlePhotoSelect = (e) => {
    const files = Array.from(e.target.files);
    const newPreviews = files.map(file => ({
      file,
      url: URL.createObjectURL(file),
      name: file.name,
    }));
    setPhotos(prev => [...prev, ...newPreviews].slice(0, 10)); // max 10
    e.target.value = ''; // reset input
  };

  const removePhoto = (index) => {
    setPhotos(prev => {
      URL.revokeObjectURL(prev[index].url);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Upload photos après création du bien
  const uploadPhotos = async (bienId) => {
    if (!photos.length) return;
    setUploading(true);
    let uploaded = 0;
    const errors = [];
    for (const p of photos) {
      try {
        const formData = new FormData();
        formData.append('image', p.file);
        formData.append('est_premium', 'false');
        await uploadPhoto(bienId, formData);
        uploaded++;
      } catch (err) {
        errors.push(p.name);
      }
    }
    setUploading(false);
    if (uploaded > 0) toast.s(`${uploaded} photo(s) uploadée(s)`);
    if (errors.length > 0) toast.e(`Échec upload : ${errors.join(', ')}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation quartier - max 30 mots
    const motsQuartier = f.quartier.trim().split(/\s+/).filter(Boolean);
    if (motsQuartier.length > 30) {
      toast.e(`Le quartier ne peut pas dépasser 30 mots (actuellement ${motsQuartier.length})`);
      return;
    }

    setLoading(true);
    const payload = {
      titre:          f.titre,
      type_bien:      f.type_bien,
      type_transaction: f.type_transaction,
      prix:           Number(f.prix),
      surface:        Number(f.surface),
      adresse:        f.adresse,
      ville:          f.ville,
      quartier:       f.quartier,
      nombre_pieces:  f.nombre_pieces ? Number(f.nombre_pieces) : 1,
      nombre_sdb:     f.nombre_sdb    ? Number(f.nombre_sdb)    : 1,
      description:    f.description,
      kuula_url:      f.kuula_url || '',
      latitude:       f.latitude  ? parseFloat(f.latitude)  : null,
      longitude:      f.longitude ? parseFloat(f.longitude) : null,
    };

    if (f.type_bien === 'MAISON') {
      payload.detail_maison = {
        nombre_etages:    Number(f.nombre_etages),
        surface_jardin:   Number(f.surface_jardin),
        presence_garage:  f.presence_garage,
        presence_piscine: f.presence_piscine,
        type_maison:      f.type_maison,
      };
    } else if (f.type_bien === 'APPARTEMENT') {
      payload.detail_appartement = {
        etage:               Number(f.etage),
        presence_ascenseur:  f.presence_ascenseur,
        numero_porte:        f.numero_porte,
        charges_copro:       Number(f.charges_copro),
        type_appartement:    f.type_appartement,
      };
    } else if (f.type_bien === 'TERRAIN') {
      payload.detail_terrain = {
        constructible: f.constructible,
        type_terrain:  f.type_terrain,
        superficie:    Number(f.superficie || f.surface),
        viabilise:     f.viabilise,
      };
    }

    try {
      const bien = await createBien(payload);
      setBienCree(bien.id);
      toast.s('Annonce créée ! Upload des photos en cours…');
      await uploadPhotos(bien.id);
      toast.s('Annonce publiée ! Votre bien est maintenant visible sur la plateforme.');
      // Reset form
      setF(p => ({ ...p, titre: '', prix: '', surface: '', adresse: '', quartier: '', description: '', nombre_pieces: '', nombre_sdb: '', kuula_url: '', latitude: '', longitude: '' }));
      setPhotos([]);
      setBienCree(null);
      // Aller vers l'onglet "Mes biens" pour voir le bien publié avec ses photos
      if (onPublished) setTimeout(() => onPublished(), 500);
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quartierMots = f.quartier.trim() ? f.quartier.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <div>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', marginBottom: '1.5rem', letterSpacing: '-.02em' }}>
        Publier un bien
      </h2>

      <form onSubmit={handleSubmit}>
        <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          {/* ── Infos principales ── */}
          <SectionHead>Informations principales</SectionHead>

          <div>
            <Label required>Titre de l'annonce</Label>
            <input className="form-input" value={f.titre} onChange={up('titre')}
              placeholder="Ex: Villa haut standing avec piscine à Lomé" required />
          </div>

          <div className="grid-2">
            <div>
              <Label required>Type de bien</Label>
              <select className="form-input" value={f.type_bien} onChange={up('type_bien')}>
                {TYPE_BIEN_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <Label required>Type de transaction</Label>
              <select className="form-input" value={f.type_transaction} onChange={up('type_transaction')}>
                <option value="VENTE">Vente</option>
                <option value="LOCATION">Location</option>
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <Label required>Prix (FCFA)</Label>
              <input className="form-input" type="number" value={f.prix} onChange={up('prix')}
                placeholder="85 000 000" required min={0} />
            </div>
            <div>
              <Label required>Surface (m²)</Label>
              <input className="form-input" type="number" value={f.surface} onChange={up('surface')}
                placeholder="150" required min={1} />
            </div>
          </div>

          {/* Chambres + SDB — toujours visibles */}
          {f.type_bien !== 'TERRAIN' && (
            <div className="grid-2">
              <div>
                <Label required>Nombre de chambres</Label>
                <input className="form-input" type="number" value={f.nombre_pieces} onChange={up('nombre_pieces')}
                  placeholder="Ex: 4" required min={0} />
              </div>
              <div>
                <Label required>Salles de bain</Label>
                <input className="form-input" type="number" value={f.nombre_sdb} onChange={up('nombre_sdb')}
                  placeholder="Ex: 2" required min={0} />
              </div>
            </div>
          )}

          {/* Localisation */}
          <SectionHead>Localisation</SectionHead>

          <div className="grid-2">
            <div>
              <Label required>Ville</Label>
              <input className="form-input" value={f.ville} onChange={up('ville')} required />
            </div>
            <div>
              <Label>Adresse</Label>
              <input className="form-input" value={f.adresse} onChange={up('adresse')}
                placeholder="Rue, avenue…" />
            </div>
          </div>

          <div>
            <Label>Quartier <span style={{ color: 'var(--ink4)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(max 30 mots)</span></Label>
            <input
              className="form-input"
              value={f.quartier}
              onChange={up('quartier')}
              placeholder="Ex: Bè Kpota, près du marché central"
              style={{ borderColor: quartierMots > 30 ? 'var(--red)' : undefined }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
              <span style={{ fontSize: '.75rem', color: quartierMots > 30 ? 'var(--red)' : 'var(--ink4)' }}>
                {quartierMots}/30 mots
              </span>
              {quartierMots > 30 && (
                <span style={{ fontSize: '.75rem', color: 'var(--red)', fontWeight: 600 }}>Trop long !</span>
              )}
            </div>
          </div>

          {/* Coordonnées GPS optionnelles */}
          <div className="grid-2">
            <div>
              <Label>Latitude GPS <span style={{ color: 'var(--ink4)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(ex: 6.137500000000000)</span></Label>
              <input className="form-input" type="text" inputMode="decimal"
                value={f.latitude} onChange={up('latitude')}
                placeholder="6.137500000000000" />
            </div>
            <div>
              <Label>Longitude GPS <span style={{ color: 'var(--ink4)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(ex: 1.212300000000000)</span></Label>
              <input className="form-input" type="text" inputMode="decimal"
                value={f.longitude} onChange={up('longitude')}
                placeholder="1.212300000000000" />
            </div>
          </div>
          <div style={{ padding: '8px 12px', background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.625rem', fontSize: '.75rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', display:'flex', alignItems:'flex-start', gap:6 }}>
            <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="var(--ink4)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><path d="M12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z"/></svg>
            Coordonnées GPS optionnelles — utilisées pour l'affichage sur la carte interactive.
            Trouvez-les sur <a href="https://www.google.com/maps" target="_blank" rel="noreferrer" style={{ color: 'var(--gold)' }}>Google Maps</a> (clic droit → "Plus d'infos sur cet endroit").
          </div>

          {/* Description */}
          <div>
            <Label required>Description</Label>
            <textarea
              className="form-input" value={f.description} onChange={up('description')}
              placeholder="Décrivez le bien : équipements, environnement, avantages, accès…"
              rows={4} required
            />
          </div>

          {/* ── Détails spécifiques selon type ── */}
          {f.type_bien === 'MAISON' && (
            <>
              <SectionHead>Détails de la maison</SectionHead>
              <div className="grid-2">
                <div>
                  <Label>Type de maison</Label>
                  <select className="form-input" value={f.type_maison} onChange={up('type_maison')}>
                    {TYPE_MAISON_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Nombre d'étages</Label>
                  <input className="form-input" type="number" value={f.nombre_etages} onChange={up('nombre_etages')} min={0} />
                </div>
              </div>
              <div>
                <Label>Surface du jardin (m²)</Label>
                <input className="form-input" type="number" value={f.surface_jardin} onChange={up('surface_jardin')} min={0} />
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                {[['presence_garage', 'Garage'], ['presence_piscine', 'Piscine']].map(([k, l]) => (
                  <CheckBox key={k} label={l} checked={f[k]} onChange={tog(k)} />
                ))}
              </div>
            </>
          )}

          {f.type_bien === 'APPARTEMENT' && (
            <>
              <SectionHead>Détails de l'appartement</SectionHead>
              <div className="grid-2">
                <div>
                  <Label>Type d'appartement</Label>
                  <select className="form-input" value={f.type_appartement} onChange={up('type_appartement')}>
                    {TYPE_APPART_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Étage</Label>
                  <input className="form-input" type="number" value={f.etage} onChange={up('etage')} min={0} />
                </div>
              </div>
              <div className="grid-2">
                <div>
                  <Label>Numéro de porte</Label>
                  <input className="form-input" value={f.numero_porte} onChange={up('numero_porte')} placeholder="Ex: A12" />
                </div>
                <div>
                  <Label>Charges copropriété (FCFA/mois)</Label>
                  <input className="form-input" type="number" value={f.charges_copro} onChange={up('charges_copro')} min={0} />
                </div>
              </div>
              <CheckBox label="Ascenseur" checked={f.presence_ascenseur} onChange={tog('presence_ascenseur')} />
            </>
          )}

          {f.type_bien === 'TERRAIN' && (
            <>
              <SectionHead>Détails du terrain</SectionHead>
              <div className="grid-2">
                <div>
                  <Label>Type de terrain</Label>
                  <select className="form-input" value={f.type_terrain} onChange={up('type_terrain')}>
                    {TYPE_TERRAIN_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Superficie (m²)</Label>
                  <input className="form-input" type="number" value={f.superficie} onChange={up('superficie')} min={1} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                {[['constructible', 'Constructible'], ['viabilise', 'Viabilisé']].map(([k, l]) => (
                  <CheckBox key={k} label={l} checked={f[k]} onChange={tog(k)} />
                ))}
              </div>
            </>
          )}

          {/* ── Visite virtuelle Kuula 360° ── */}
          <SectionHead>Visite virtuelle 360° <span style={{ color: 'var(--ink4)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optionnel)</span></SectionHead>
          <div>
            <Label>URL embed Kuula</Label>
            <input
              className="form-input"
              value={f.kuula_url}
              onChange={up('kuula_url')}
              placeholder="https://kuula.co/share/collection/XXXXX?logo=1&info=1&fs=1..."
            />
            <div style={{ marginTop: 6, padding: '10px 14px', background: 'var(--blue-bg)', border: '1px solid var(--blue-bd)', borderRadius: '.625rem' }}>
              <p style={{ fontSize: '.8125rem', color: 'var(--blue)', fontFamily: 'Jost,sans-serif', lineHeight: 1.6, margin: 0 }}>
                <strong>Comment obtenir votre URL Kuula :</strong><br />
                1. Uploadez vos photos 360° sur <a href="https://kuula.co" target="_blank" rel="noreferrer" style={{ color: 'var(--gold)' }}>kuula.co</a><br />
                2. Ouvrez votre tour virtuel → <strong>Share</strong> → <strong>Embed</strong><br />
                3. Copiez la valeur de <code style={{ background: 'var(--bg3)', padding: '1px 5px', borderRadius: 3 }}>src="..."</code> dans l'iframe
              </p>
            </div>
          </div>

          {/* ── Upload Photos ── */}
          <SectionHead>Photos <span style={{ color: 'var(--ink4)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(max 10, uploadées après création)</span></SectionHead>

          {/* Drop zone */}
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = 'var(--gold)'; }}
            onDragLeave={e => { e.currentTarget.style.borderColor = 'var(--line2)'; }}
            onDrop={e => {
              e.preventDefault();
              e.currentTarget.style.borderColor = 'var(--line2)';
              const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
              const newPreviews = files.map(file => ({ file, url: URL.createObjectURL(file), name: file.name }));
              setPhotos(prev => [...prev, ...newPreviews].slice(0, 10));
            }}
            style={{
              border: '2px dashed var(--line2)', borderRadius: '.875rem',
              padding: '2rem', textAlign: 'center', cursor: 'pointer',
              transition: 'all .2s', background: 'var(--bg2)',
            }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '.5rem' }}>📸</div>
            <p style={{ color: 'var(--ink3)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
              Cliquez ou glissez-déposez vos photos ici
            </p>
            <p style={{ color: 'var(--ink4)', fontSize: '.75rem', marginTop: 4 }}>
              PNG, JPG, WebP — max 10 images
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handlePhotoSelect}
            />
          </div>

          {/* Photo previews */}
          {photos.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
              {photos.map((p, i) => (
                <div key={i} style={{ position: 'relative', aspectRatio: '1', borderRadius: '.625rem', overflow: 'hidden', border: '1px solid var(--line2)' }}>
                  <img src={p.url} alt={p.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    style={{
                      position: 'absolute', top: 4, right: 4,
                      background: 'rgba(0,0,0,.65)', color: '#fff',
                      border: 'none', borderRadius: '50%',
                      width: 22, height: 22, cursor: 'pointer',
                      fontSize: '.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    ✕
                  </button>
                  {i === 0 && (
                    <span style={{ position: 'absolute', bottom: 4, left: 4, background: 'var(--gold)', color: '#fff', fontSize: '.6rem', fontWeight: 700, padding: '1px 6px', borderRadius: 999, fontFamily: 'Jost,sans-serif', letterSpacing: '.04em' }}>
                      COUV.
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            className="btn btn-dark btn-lg"
            disabled={loading || uploading || quartierMots > 30}
            style={{ width: '100%', justifyContent: 'center', marginTop: '.25rem' }}
          >
            <Icon name="check" size={15} color="var(--bg)" />
            {loading ? 'Création de l\'annonce…' : uploading ? 'Upload des photos…' : 'Publier l\'annonce'}
          </button>

          <p style={{ fontSize: '.8125rem', color: 'var(--ink4)', textAlign: 'center' }}>
            Votre annonce sera immédiatement visible sur la plateforme après publication.
          </p>
        </div>
      </form>
    </div>
  );
}

function SectionHead({ children }) {
  return (
    <h3 style={{
      fontFamily: 'Cormorant Garamond,serif', fontSize: '1.0625rem',
      color: 'var(--ink)', borderBottom: '1px solid var(--line)',
      paddingBottom: '.625rem', marginTop: '.25rem', fontWeight: 500,
    }}>
      {children}
    </h3>
  );
}

function CheckBox({ label, checked, onChange }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '.875rem', color: 'var(--ink3)', fontFamily: 'Jost,sans-serif', userSelect: 'none' }}>
      <input type="checkbox" checked={checked} onChange={onChange}
        style={{ width: 15, height: 15, accentColor: 'var(--gold)', cursor: 'pointer' }} />
      {label}
    </label>
  );
}
