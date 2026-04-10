export const fmtPrix = (p, tx) => {
  const f = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(p) + ' FCFA';
  return tx === 'LOCATION' ? f + '/mois' : f;
};

export const fmtDate = d =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const initials = n =>
  n ? n.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase() : '?';

export const ROLE_LBL = {
  ADMIN: 'Admin', PROPRIETAIRE: 'Propriétaire',
  CLIENT: 'Client',
  CLIENT_ACHETEUR: 'Client', CLIENT_LOCATAIRE: 'Client', // rétrocompat
  AGENT_IMMOBILIER: 'Agent', COMPTABLE: 'Comptable',
};

export const TYPE_LBL = {
  APPARTEMENT: 'Appartement', MAISON: 'Maison', VILLA: 'Villa',
  TERRAIN: 'Terrain', BUREAU: 'Bureau', COMMERCE: 'Commerce',
};

export const ST_COLOR = {
  DISPONIBLE: 'bdg-green', VENDU: 'bdg-gold', LOUE: 'bdg-blue',
  COMPLETE: 'bdg-green', EN_COURS: 'bdg-blue', EN_ATTENTE: 'bdg-neutral',
  CONFIRMEE: 'bdg-green', PLANIFIEE: 'bdg-blue', EFFECTUEE: 'bdg-neutral',
  SIGNE: 'bdg-green', ANNULEE: 'bdg-red',
};

/* Payment simulation documentation
   Tous les paiements sont simulés — aucune vraie transaction bancaire.
   Backend : paiement_simule=True + reference_paiement généré (UUID)
   Stripe : mode test uniquement (sk_test_...)
   Pour tester Stripe : utiliser carte 4242 4242 4242 4242, exp 12/34, CVV 123
*/

/* Kuula 360° room definitions — replace kuulaUrl with your own embed URLs */
export const KUULA_ROOMS = [
  { id: 'salon',   label: 'Salon',     emoji: '🛋',
    kuulaUrl: 'https://kuula.co/share/collection/7qfnK?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1' },
  { id: 'chambre', label: 'Chambre',   emoji: '🛏',
    kuulaUrl: 'https://kuula.co/share/collection/7Y5JY?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1' },
  { id: 'cuisine', label: 'Cuisine',   emoji: '🍳',
    kuulaUrl: 'https://kuula.co/share/collection/7XnJH?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1' },
  { id: 'ext',     label: 'Extérieur', emoji: '🌿',
    kuulaUrl: 'https://kuula.co/share/collection/7Pcwx?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1' },
  { id: 'garage',  label: 'Garage',    emoji: '🚗',
    kuulaUrl: 'https://kuula.co/share/collection/7qfnK?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1' },
];
