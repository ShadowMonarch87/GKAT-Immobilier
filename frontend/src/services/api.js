/* ═══════════════════════════════════════════════════
   GKAT Immobilier — Service API centralisé
   Toutes les requêtes utilisent des URLs relatives
   pour passer par le proxy Vite (/api, /media)
═══════════════════════════════════════════════════ */

const getToken   = () => localStorage.getItem('gkat_access');
const getRefresh = () => localStorage.getItem('gkat_refresh');

async function refreshAccessToken() {
  const res = await fetch('/api/auth/token/refresh/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: getRefresh() }),
  });
  if (!res.ok) throw new Error('Session expirée');
  const data = await res.json();
  localStorage.setItem('gkat_access', data.access);
  return data.access;
}

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  let res = await fetch(path, { ...options, headers });
  if (res.status === 401 && getRefresh()) {
    try {
      const newToken = await refreshAccessToken();
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(path, { ...options, headers });
    } catch {
      localStorage.removeItem('gkat_access'); localStorage.removeItem('gkat_refresh');
      window.location.href = '/login'; return;
    }
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err.detail || Object.entries(err).map(([k,v])=>`${k}: ${Array.isArray(v)?v.join(', '):v}`).join(' · ') || `Erreur ${res.status}`;
    throw Object.assign(new Error(msg), { status: res.status, data: err });
  }
  return res.status === 204 ? null : res.json();
}
export const GET    = p      => api(p);
export const POST   = (p,b)  => api(p, { method:'POST',   body: JSON.stringify(b) });
export const PATCH  = (p,b)  => api(p, { method:'PATCH',  body: JSON.stringify(b) });
export const DELETE = p      => api(p, { method:'DELETE' });

export async function upload(path, formData) {
  const headers = {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  // Ne pas définir Content-Type — le navigateur le fait automatiquement avec le boundary multipart
  const res = await fetch(path, { method: 'POST', headers, body: formData });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Object.assign(new Error(err.detail || 'Erreur upload'), { status: res.status, data: err });
  }
  return res.json();
}

/* ── AUTH ── */
export const registerApi = async (payload) => {
  const data = await POST('/api/auth/register/', payload);
  if (data?.access) { localStorage.setItem('gkat_access', data.access); localStorage.setItem('gkat_refresh', data.refresh); }
  return data;
};
export const loginApi = async (username, password) => {
  const data = await POST('/api/auth/login/', { username, password });
  if (data?.access) { localStorage.setItem('gkat_access', data.access); localStorage.setItem('gkat_refresh', data.refresh); }
  return data;
};
export const logoutApi = async () => {
  const refresh = getRefresh();
  if (refresh) { try { await POST('/api/auth/logout/', { refresh }); } catch {} }
  localStorage.removeItem('gkat_access'); localStorage.removeItem('gkat_refresh');
};
export const getMe                 = ()      => GET('/api/auth/me/');
export const changerMotDePasse     = (d)     => POST('/api/auth/me/password/', d);
export const demanderResetPassword = (email) => POST('/api/auth/password/reset/', { email });
export const confirmerResetPassword = (token, password, password2) => POST('/api/auth/password/reset/confirm/', { token, password, password2 });

/* ── 2FA ── */
export const get2FAStatut    = ()       => GET('/api/auth/2fa/');
export const setup2FA        = ()       => POST('/api/auth/2fa/setup/', {});
export const confirm2FA      = (code)   => POST('/api/auth/2fa/confirm/', { code_totp: code });
export const verify2FA       = (temp_token, code) => {
  // Appel avec le temp_token comme Bearer
  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${temp_token}` };
  return fetch('/api/auth/2fa/verify/', { method: 'POST', headers, body: JSON.stringify({ code }) })
    .then(async res => {
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw Object.assign(new Error(e.detail || e.code?.[0] || 'Code invalide'), { data: e }); }
      return res.json();
    });
};
export const disable2FA      = (data)   => POST('/api/auth/2fa/disable/', data);
export const getCodes2FA     = ()       => GET('/api/auth/2fa/codes/');
export const regenCodes2FA   = (code)   => POST('/api/auth/2fa/codes/', { code_totp: code });

/* ── ANALYTICS ── */
export const getAnalyticsAdmin  = () => GET('/api/analytics/admin/');
export const getAnalyticsProp   = () => GET('/api/analytics/proprietaire/');
export const getAnalyticsClient = () => GET('/api/analytics/client/');

/* ── NOTIFICATIONS ── */
export const getNotifications     = (nonLues=false) => GET(`/api/notifications/${nonLues?'?non_lues=1':''}`);
export const getNotifCount        = ()               => GET('/api/notifications/count/');
export const marquerLue           = (pk)             => POST(`/api/notifications/${pk}/lire/`, {});
export const marquerToutesLues    = ()               => POST('/api/notifications/lire-tout/', {});

/* ── BIENS ── */
export const getBiens     = (params='') => GET(`/api/biens/${params}`);
export const getBien      = (id)        => GET(`/api/biens/${id}/`);
export const createBien   = (data)      => POST('/api/biens/', data);
export const updateBien   = (id, data)  => PATCH(`/api/biens/${id}/`, data);
export const deleteBien   = (id)        => DELETE(`/api/biens/${id}/`);
export const getMesBiens  = ()          => GET('/api/biens/mes-biens/');
export const uploadPhoto  = (bienId, fd)         => upload(`/api/biens/${bienId}/photos/`, fd);
export const deletePhoto  = (bienId, photoId)    => DELETE(`/api/biens/${bienId}/photos/${photoId}/`);
export const toggleFavori = (id)        => POST(`/api/biens/${id}/favori/`);
export const getFavoris   = ()          => GET('/api/biens/favoris/');

/* ── RÉSERVATIONS ── */
export const getReservations        = ()            => GET('/api/reservations/');
export const createReservation      = (data)        => POST('/api/reservations/', data);
export const getReservation         = (id)          => GET(`/api/reservations/${id}/`);
export const actionReservation      = (id, action)  => PATCH(`/api/reservations/${id}/`, { action });
export const annulerReservation     = (id)          => PATCH(`/api/reservations/${id}/`, { action: 'annuler' });
export const getMesReservationsBien = ()            => GET('/api/reservations/mes-biens/');
export const getDisponibilite       = (bienId)      => GET(`/api/reservations/biens/${bienId}/disponibilite/`);
export const getFactureUrl          = (paiementId)  => `/api/transactions/paiements/${paiementId}/facture/`;

/* ── AVIS ── */
export const getAvis      = (id)         => GET(`/api/avis/biens/${id}/`);
export const postAvis     = (id, data)   => POST(`/api/avis/biens/${id}/`, data);
export const mesAvis      = ()           => GET('/api/avis/mes-avis/');
export const eligibilite  = (id)         => GET(`/api/avis/biens/${id}/eligibilite/`);
export const signalerAvis = (pk)         => POST(`/api/avis/${pk}/signaler/`);
export const modererAvis  = (pk, data)   => POST(`/api/avis/${pk}/moderer/`, data);
export const getSignalements = ()        => GET('/api/avis/signalements/');

/* ── VISITES ── */
export const getVisites    = ()          => GET('/api/visites/');
export const createVisite  = (data)      => POST('/api/visites/', data);
export const actionVisite  = (id, action, extra={}) => PATCH(`/api/visites/${id}/`, { action, ...extra });

/* ── TRANSACTIONS ── */
export const getPaiements              = ()       => GET('/api/transactions/paiements/');
export const creerPaiement             = (data)   => POST('/api/transactions/paiements/', data);
export const getCommissions            = ()       => GET('/api/transactions/commissions/');
export const getReversements           = ()       => GET('/api/transactions/reversements/');
export const getEscrow                 = ()       => GET('/api/transactions/escrow/');
export const preleverCommission        = (pk)     => POST(`/api/transactions/commissions/${pk}/prelever/`, {});
export const executerReversement       = (pk)     => POST(`/api/transactions/reversements/${pk}/executer/`, {});
export const achatPhotos               = (data)   => POST('/api/transactions/photos/', data);
export const demoPaiementPhotos        = (data)   => POST('/api/transactions/demo/photos/', data);
export const demoPaiementVisiteVirt    = (data)   => POST('/api/transactions/demo/visite-virtuelle/', data);

/* ── CONTRATS ── */
export const getContrats    = ()          => GET('/api/contrats/');
export const updateContrat  = (id, data)  => PATCH(`/api/contrats/${id}/`, data);

/* ── PROFILS ── */
export const getMonProfil       = ()     => GET('/api/profils/moi/');
export const updateInfosBase    = (data) => PATCH('/api/profils/moi/infos/', data);
export const updateProfilEtendu = (data) => PATCH('/api/profils/moi/editer/', data);

/* ── DOCUMENTS ── */
export const getDocuments    = ()         => GET('/api/documents/');
export const uploadDocument  = (fd)       => upload('/api/documents/', fd);

/* ── LITIGES ── */
export const getLitiges   = ()         => GET('/api/litiges/');
export const createLitige = (data)     => POST('/api/litiges/', data);

/* ── ADMIN ── */
export const getUtilisateurs   = (params='') => GET(`/api/auth/utilisateurs/${params}`);
export const statutUtilisateur = (id, action) => POST(`/api/auth/utilisateurs/${id}/statut/`, { action });
