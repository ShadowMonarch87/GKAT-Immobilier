import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Icon, toast, Av } from '../../components/ui';
import { getMe, updateInfosBase, updateProfilEtendu, changerMotDePasse,
         get2FAStatut, setup2FA, confirm2FA, disable2FA, getCodes2FA, regenCodes2FA } from '../../services/api';

export default function MonProfilPage() {
  const { user, setUser } = useAuth();
  const [loading, setLoading]   = useState(false);
  const [tab, setTab]           = useState('infos');

  // Infos de base
  const [infos, setInfos] = useState({
    first_name: user?.first_name || '',
    last_name:  user?.last_name  || '',
    email:      user?.email      || '',
    telephone:  user?.telephone  || '',
  });

  // Profil étendu
  const [profil, setProfil] = useState({
    biographie: '', ville: 'Lomé', pays: 'Togo',
    site_web: '', linkedin: '', instagram: '', facebook: '',
    visibilite_profil: 'PUBLIC',
    afficher_email: true, afficher_telephone: false,
  });

  // Mot de passe
  const [mdp, setMdp] = useState({
    ancien_mot_de_passe: '',
    nouveau_mot_de_passe: '',
    nouveau_mot_de_passe2: '',
  });

  useEffect(() => {
    getMe().then(data => {
      const u = data.user || data;
      setInfos({
        first_name: u.first_name || '',
        last_name:  u.last_name  || '',
        email:      u.email      || '',
        telephone:  u.telephone  || '',
      });
    }).catch(() => {});
  }, []);

  const handleInfos = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const updated = await updateInfosBase(infos);
      setUser(prev => ({ ...prev, ...updated }));
      toast.s('Informations mises à jour !');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleProfil = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfilEtendu(profil);
      toast.s('Profil étendu mis à jour !');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMdp = async (e) => {
    e.preventDefault();
    if (mdp.nouveau_mot_de_passe !== mdp.nouveau_mot_de_passe2) {
      toast.e('Les mots de passe ne correspondent pas');
      return;
    }
    setLoading(true);
    try {
      await changerMotDePasse(mdp);
      toast.s('Mot de passe changé !');
      setMdp({ ancien_mot_de_passe: '', nouveau_mot_de_passe: '', nouveau_mot_de_passe2: '' });
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const name = `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.username;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginBottom: '1.75rem' }}>
        <Av name={name} size={60} />
        <div>
          <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', letterSpacing: '-.02em' }}>{name}</h2>
          <p style={{ color: 'var(--ink4)', fontSize: '.875rem', marginTop: 4 }}>
            @{user?.username} · {user?.email}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs-bar" style={{ marginBottom: '1.5rem' }}>
        {[['infos','Informations'],['profil','Profil public'],['mdp','Mot de passe'],['securite','Sécurité']].map(([v, l]) => (
          <button type="button" key={v} className={`tab${tab === v ? ' on' : ''}`} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>

      {/* ── Infos de base ── */}
      {tab === 'infos' && (
        <form onSubmit={handleInfos}>
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '.8125rem', color: 'var(--ink4)', background: 'var(--blue-bg)', border: '1px solid var(--blue-bd)', borderRadius: '.75rem', padding: '.75rem 1rem', display:'flex', alignItems:'flex-start', gap:8 }}>
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="var(--blue)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><path d="M12 22a10 10 0 100-20 10 10 0 000 20z"/><path d="M12 8h.01"/><path d="M12 12v4"/></svg>
              Le nom d'utilisateur (<strong>@{user?.username}</strong>) ne peut pas être modifié après inscription. Vous pouvez changer votre prénom, nom, email et téléphone.
            </p>
            <div className="grid-2">
              <div><label className="form-label">Prénom</label>
                <input className="form-input" value={infos.first_name}
                  onChange={e => setInfos(p => ({ ...p, first_name: e.target.value }))} />
              </div>
              <div><label className="form-label">Nom</label>
                <input className="form-input" value={infos.last_name}
                  onChange={e => setInfos(p => ({ ...p, last_name: e.target.value }))} />
              </div>
            </div>
            <div><label className="form-label">Email</label>
              <input className="form-input" type="email" value={infos.email}
                onChange={e => setInfos(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div><label className="form-label">Téléphone</label>
              <input className="form-input" value={infos.telephone} placeholder="+228 90 00 00 00"
                onChange={e => setInfos(p => ({ ...p, telephone: e.target.value }))} />
            </div>
            <button type="submit" className="btn btn-dark" disabled={loading}
              style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name="check" size={14} color="var(--bg)" />
              {loading ? 'Sauvegarde…' : 'Sauvegarder'}
            </button>
          </div>
        </form>
      )}

      {/* ── Profil public ── */}
      {tab === 'profil' && (
        <form onSubmit={handleProfil}>
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div><label className="form-label">Biographie <span style={{ color: 'var(--ink4)', fontWeight: 400 }}>(600 caractères max)</span></label>
              <textarea className="form-input" value={profil.biographie} rows={4} maxLength={600}
                onChange={e => setProfil(p => ({ ...p, biographie: e.target.value }))}
                placeholder="Décrivez-vous en quelques mots…" />
              <span style={{ fontSize: '.75rem', color: 'var(--ink4)' }}>{profil.biographie.length}/600</span>
            </div>
            <div className="grid-2">
              <div><label className="form-label">Ville</label>
                <input className="form-input" value={profil.ville}
                  onChange={e => setProfil(p => ({ ...p, ville: e.target.value }))} />
              </div>
              <div><label className="form-label">Pays</label>
                <input className="form-input" value={profil.pays}
                  onChange={e => setProfil(p => ({ ...p, pays: e.target.value }))} />
              </div>
            </div>
            <div><label className="form-label">Site web</label>
              <input className="form-input" value={profil.site_web} placeholder="https://…"
                onChange={e => setProfil(p => ({ ...p, site_web: e.target.value }))} />
            </div>
            <div className="grid-2">
              <div><label className="form-label">LinkedIn</label>
                <input className="form-input" value={profil.linkedin} placeholder="https://linkedin.com/in/…"
                  onChange={e => setProfil(p => ({ ...p, linkedin: e.target.value }))} />
              </div>
              <div><label className="form-label">Instagram</label>
                <input className="form-input" value={profil.instagram} placeholder="@identifiant"
                  onChange={e => setProfil(p => ({ ...p, instagram: e.target.value }))} />
              </div>
            </div>
            <div><label className="form-label">Visibilité du profil</label>
              <select className="form-input" value={profil.visibilite_profil}
                onChange={e => setProfil(p => ({ ...p, visibilite_profil: e.target.value }))}>
                <option value="PUBLIC">Public (visible par tous)</option>
                <option value="MEMBRES">Membres (connectés seulement)</option>
                <option value="PRIVE">Privé (moi seulement)</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              {[['afficher_email','Afficher mon email'],['afficher_telephone','Afficher mon téléphone']].map(([k, l]) => (
                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '.875rem', color: 'var(--ink3)' }}>
                  <input type="checkbox" checked={profil[k]}
                    onChange={() => setProfil(p => ({ ...p, [k]: !p[k] }))}
                    style={{ width: 15, height: 15, accentColor: 'var(--gold)' }} />{l}
                </label>
              ))}
            </div>
            <button type="submit" className="btn btn-dark" disabled={loading}
              style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name="check" size={14} color="var(--bg)" />
              {loading ? 'Sauvegarde…' : 'Sauvegarder le profil'}
            </button>
          </div>
        </form>
      )}

      {/* ── Mot de passe ── */}
      {tab === 'mdp' && (
        <form onSubmit={handleMdp}>
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div><label className="form-label">Mot de passe actuel</label>
              <input className="form-input" type="password" value={mdp.ancien_mot_de_passe}
                onChange={e => setMdp(p => ({ ...p, ancien_mot_de_passe: e.target.value }))} required />
            </div>
            <div><label className="form-label">Nouveau mot de passe <span style={{ color: 'var(--ink4)', fontWeight: 400 }}>(8 car. min)</span></label>
              <input className="form-input" type="password" value={mdp.nouveau_mot_de_passe}
                onChange={e => setMdp(p => ({ ...p, nouveau_mot_de_passe: e.target.value }))} required minLength={8} />
            </div>
            <div><label className="form-label">Confirmer le nouveau mot de passe</label>
              <input className="form-input" type="password" value={mdp.nouveau_mot_de_passe2}
                onChange={e => setMdp(p => ({ ...p, nouveau_mot_de_passe2: e.target.value }))} required minLength={8} />
            </div>
            <button type="submit" className="btn btn-dark" disabled={loading}
              style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name="check" size={14} color="var(--bg)" />
              {loading ? 'Modification…' : 'Changer le mot de passe'}
            </button>
          </div>
        </form>
      )}

      {/* ── Sécurité 2FA ── */}
      {tab === 'securite' && <Securite2FA />}
    </div>
  );
}

function Securite2FA() {
  const [statut, setStatut]     = useState(null);   // { deux_facteurs_actif, totp_confirmed, nb_codes_secours_restants }
  const [etape, setEtape]       = useState('idle'); // idle | setup | confirm | disable | codes
  const [qrData, setQrData]     = useState(null);   // { qr_code, secret, codes_secours }
  const [codeInput, setCodeInput] = useState('');
  const [mdpInput, setMdpInput]   = useState('');
  const [codesSecours, setCodesSecours] = useState([]);
  const [loading, setLoading]   = useState(false);

  const chargerStatut = () => {
    get2FAStatut()
      .then(setStatut)
      .catch(() => {});
  };

  useEffect(() => { chargerStatut(); }, []);

  const lancerSetup = async () => {
    setLoading(true);
    try {
      const data = await setup2FA();
      setQrData(data);
      setCodesSecours(data.codes_secours || []);
      setEtape('setup');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const confirmerSetup = async () => {
    if (codeInput.length !== 6) { toast.e('Entrez le code à 6 chiffres'); return; }
    setLoading(true);
    try {
      await confirm2FA(codeInput);
      toast.s('2FA activée avec succès !');
      setEtape('idle');
      setCodeInput('');
      setQrData(null);
      chargerStatut();
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const desactiver = async () => {
    if (codeInput.length !== 6) { toast.e('Entrez le code TOTP'); return; }
    if (!mdpInput) { toast.e('Entrez votre mot de passe'); return; }
    setLoading(true);
    try {
      await disable2FA({ code_totp: codeInput, mot_de_passe: mdpInput });
      toast.s('2FA désactivée');
      setEtape('idle');
      setCodeInput('');
      setMdpInput('');
      chargerStatut();
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const voirCodes = async () => {
    setLoading(true);
    try {
      const data = await getCodes2FA();
      setStatut(data);
      setEtape('codes');
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  const regenCodes = async () => {
    if (codeInput.length !== 6) { toast.e('Entrez le code TOTP pour confirmer'); return; }
    setLoading(true);
    try {
      const data = await regenCodes2FA(codeInput);
      setCodesSecours(data.codes_secours || []);
      toast.s('Codes régénérés — sauvegardez-les !');
      setCodeInput('');
      chargerStatut();
    } catch (err) {
      toast.e(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!statut) return <div style={{ color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', padding: '2rem', textAlign: 'center' }}>Chargement…</div>;

  const actif = statut.deux_facteurs_actif;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* Statut actuel */}
      <div className="card" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: actif ? 'var(--green-bg)' : 'var(--bg3)', border: `1px solid ${actif ? 'var(--green-bd)' : 'var(--line2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke={actif ? 'var(--green)' : 'var(--ink4)'} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              {actif
                ? <><path d="M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2z"/><path d="M7 11V7a5 5 0 0110 0v4"/></>
                : <><path d="M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2z"/><path d="M7 11V7a5 5 0 019.9-1"/></>
              }
            </svg>
          </div>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '.9375rem' }}>
              Authentification à deux facteurs
            </div>
            <div style={{ fontSize: '.8125rem', color: actif ? 'var(--green)' : 'var(--ink4)', marginTop: 2 }}>
              {actif ? `Activée · ${statut.nb_codes_secours_restants} code(s) de secours restant(s)` : 'Désactivée — votre compte est moins sécurisé'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!actif && (
            <button className="btn btn-dark" onClick={lancerSetup} disabled={loading}>
              {loading ? '…' : 'Activer la 2FA'}
            </button>          )}
          {actif && (
            <>
              <button className="btn btn-ghost btn-sm" onClick={voirCodes} disabled={loading}>Codes de secours</button>
              <button
                className="btn btn-sm"
                style={{ background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-bd)', borderRadius: '.75rem' }}
                onClick={() => { setEtape('disable'); setCodeInput(''); setMdpInput(''); }}>
                Désactiver
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Étape setup : QR code ── */}
      {etape === 'setup' && qrData && (
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--ink)', fontWeight: 500 }}>
            Configurer l'application d'authentification
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            <div>
              <p style={{ fontSize: '.875rem', color: 'var(--ink3)', lineHeight: 1.7, marginBottom: '1rem' }}>
                1. Installez <strong>Google Authenticator</strong> ou <strong>Authy</strong><br />
                2. Scannez ce QR code avec l'application<br />
                3. Entrez le code à 6 chiffres affiché
              </p>
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: '.75rem', padding: '.75rem', marginBottom: '1rem' }}>
                <p style={{ fontSize: '.75rem', color: 'var(--ink4)', marginBottom: 4 }}>Ou entrez ce secret manuellement :</p>
                <code style={{ fontSize: '.8125rem', color: 'var(--gold)', letterSpacing: '.1em', wordBreak: 'break-all' }}>{qrData.secret}</code>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <img src={qrData.qr_code} alt="QR Code 2FA"
                style={{ width: 180, height: 180, borderRadius: '.75rem', border: '1px solid var(--line)', background: '#fff', padding: 8 }} />
            </div>
          </div>

          {/* Codes de secours */}
          {codesSecours.length > 0 && (
            <div style={{ background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', borderRadius: '.875rem', padding: '1rem' }}>
              <p style={{ fontSize: '.8125rem', fontWeight: 600, color: 'var(--ink)', marginBottom: '.75rem', display:'flex', alignItems:'center', gap:6 }}>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                Codes de secours — sauvegardez-les maintenant, ils ne seront plus affichés
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {codesSecours.map((c, i) => (
                  <code key={i} style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 6, padding: '4px 8px', fontSize: '.8125rem', textAlign: 'center', letterSpacing: '.08em', color: 'var(--ink)', fontFamily: 'monospace' }}>{c}</code>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="form-label">Code de vérification (6 chiffres)</label>
            <input
              className="form-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={codeInput}
              onChange={e => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              style={{ letterSpacing: '.2em', fontSize: '1.25rem', textAlign: 'center', maxWidth: 200 }}
            />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-dark" onClick={confirmerSetup} disabled={loading || codeInput.length !== 6} style={{display:'flex',alignItems:'center',gap:6}}>
              {loading ? '…' : <><svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="var(--bg)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>Activer la 2FA</>}
            </button>
            <button className="btn btn-ghost" onClick={() => { setEtape('idle'); setQrData(null); setCodeInput(''); }}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* ── Étape désactivation ── */}
      {etape === 'disable' && (
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--ink)', fontWeight: 500 }}>
            Désactiver la 2FA
          </h3>
          <p style={{ fontSize: '.875rem', color: 'var(--ink3)', lineHeight: 1.6 }}>
            Pour confirmer la désactivation, entrez votre mot de passe et le code TOTP actuel.
          </p>
          <div>
            <label className="form-label">Mot de passe</label>
            <input className="form-input" type="password" value={mdpInput}
              onChange={e => setMdpInput(e.target.value)} placeholder="••••••••" />
          </div>
          <div>
            <label className="form-label">Code TOTP (6 chiffres)</label>
            <input className="form-input" type="text" inputMode="numeric" maxLength={6}
              value={codeInput} placeholder="000000"
              onChange={e => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              style={{ letterSpacing: '.2em', fontSize: '1.25rem', textAlign: 'center', maxWidth: 200 }} />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" style={{ background: 'var(--red)', color: '#fff', border: 'none', borderRadius: '.75rem' }}
              onClick={desactiver} disabled={loading}>
              {loading ? '…' : 'Confirmer la désactivation'}
            </button>
            <button className="btn btn-ghost" onClick={() => setEtape('idle')}>Annuler</button>
          </div>
        </div>
      )}

      {/* ── Codes de secours ── */}
      {etape === 'codes' && (
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--ink)', fontWeight: 500 }}>
            Codes de secours
          </h3>
          <p style={{ fontSize: '.875rem', color: 'var(--ink3)' }}>
            Il vous reste <strong>{statut.nb_codes_secours_restants}</strong> code(s) de secours.
            Chaque code ne peut être utilisé qu'une seule fois.
          </p>

          {codesSecours.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {codesSecours.map((c, i) => (
                <code key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: 6, padding: '4px 8px', fontSize: '.8125rem', textAlign: 'center', letterSpacing: '.08em', color: 'var(--ink)', fontFamily: 'monospace' }}>{c}</code>
              ))}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
            <p style={{ fontSize: '.8125rem', color: 'var(--ink4)', marginBottom: '.75rem' }}>
              Régénérer les codes (invalide les anciens) — code TOTP requis :
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="form-input" type="text" inputMode="numeric" maxLength={6}
                value={codeInput} placeholder="000000"
                onChange={e => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ maxWidth: 140, letterSpacing: '.15em', textAlign: 'center' }} />
              <button className="btn btn-ghost" onClick={regenCodes} disabled={loading}>
                {loading ? '…' : 'Régénérer'}
              </button>
            </div>
          </div>

          <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setEtape('idle')}>
            ← Retour
          </button>
        </div>
      )}

      {/* Info générale */}
      <div style={{ padding: '1rem', background: 'var(--blue-bg)', border: '1px solid var(--blue-bd)', borderRadius: '.875rem', fontSize: '.8125rem', color: 'var(--ink3)', lineHeight: 1.7 }}>
        <strong style={{ color: 'var(--ink)' }}>Qu'est-ce que la 2FA ?</strong><br />
        L'authentification à deux facteurs ajoute une couche de sécurité supplémentaire. En plus de votre mot de passe, vous devrez entrer un code temporaire généré par une application comme <strong>Google Authenticator</strong> ou <strong>Authy</strong>.
      </div>
    </div>
  );
}
