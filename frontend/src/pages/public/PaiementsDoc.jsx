import { Icon } from '../../components/ui';

const SECTIONS = [
  {
    title: '1. Réservations (Airbnb-style)',
    icon: 'calendar', color: 'var(--blue)',
    steps: [
      'Le client sélectionne des dates sur le calendrier interactif du bien',
      "Le système vérifie la disponibilité en temps réel (pas de conflit avec d'autres réservations)",
      'Le client envoie sa demande — une référence simulée est générée automatiquement (ex: SIM-A3F7B2E1)',
      'Le propriétaire reçoit une notification et peut Confirmer ou Refuser',
      'Le client reçoit une notification de confirmation',
      'Aucun argent ne circule — simulation complète',
    ],
    code: `POST /api/reservations/\n{\n  "bien": 3,\n  "date_debut": "2025-12-01",\n  "date_fin": "2025-12-07",\n  "prix_nuit": 25000,\n  "message": "Bonjour, je souhaite réserver..."\n}\n\n→ Réponse:\n{\n  "id": 1,\n  "statut": "EN_ATTENTE",\n  "montant_total": 150000,\n  "paiement_simule": true,\n  "reference_paiement": "SIM-A3F7B2E1"\n}`,
  },
  {
    title: "2. Paiement d'achat / location",
    icon: 'wallet', color: 'var(--gold)',
    steps: [
      'Le client initie un paiement via POST /api/transactions/paiements/',
      'Le backend crée automatiquement : PaiementClient + Commission (10%) + ReversementProprietaire + Facture TTC',
      "Les fonds transitent par le compte Escrow (compte tampon sécurisé)",
      "L'admin peut voir et gérer l'escrow via GET /api/transactions/escrow/",
      'Le reversement net (90%) est versé au propriétaire après validation',
      'En mode test Stripe : utiliser la carte 4242 4242 4242 4242',
    ],
    code: `POST /api/transactions/paiements/\n{\n  "bien": 5,\n  "montant": 85000000,\n  "mode_paiement": "CB",\n  "type_paiement": "ACOMPTE_VENTE"\n}\n\n→ Crée automatiquement:\n• PaiementClient (85 000 000 FCFA)\n• Commission admin (8 500 000 FCFA = 10%)\n• ReversementProprietaire (76 500 000 FCFA = 90%)\n• Facture TTC\n• Notification propriétaire + admin`,
  },
  {
    title: '3. Intégration Stripe (test)',
    icon: 'lock', color: 'var(--green)',
    steps: [
      'Configurer STRIPE_SECRET_KEY=sk_test_... dans le fichier .env backend',
      'En mode test, utiliser les cartes de test Stripe (aucun vrai débit)',
      'Stripe retourne un Payment Intent — le frontend confirme avec la clé publishable',
      'En production : remplacer sk_test_ par sk_live_ et pk_test_ par pk_live_',
    ],
    code: `# .env backend\nSTRIPE_SECRET_KEY=sk_test_51ABC...\n\n# Cartes de test Stripe:\n[OK]  Succes  : 4242 4242 4242 4242 (exp: 12/34, CVV: 123)\n[KO]  Refusee : 4000 0000 0000 0002\n[3DS] 3D Sec  : 4000 0025 0000 3155\n\n# Tester dans Stripe Dashboard:\nhttps://dashboard.stripe.com/test/payments`,
  },
  {
    title: '4. Commission et Escrow',
    icon: 'bank', color: 'var(--red)',
    steps: [
      'Taux de commission : 10% (configurable via COMMISSION_TAUX dans .env)',
      "Chaque transaction alimente le compte Escrow de la plateforme",
      "L'admin voit le solde Escrow en temps réel : GET /api/transactions/escrow/",
      "Les reversements aux propriétaires sont déclenchés manuellement par l'admin ou automatiquement",
      'Historique complet : commissions, reversements, factures disponibles via l\'API',
    ],
    code: `# Architecture du flux financier:\nClient → Paiement\n  ↓\nCompte Escrow (100%)\n  ├── Commission Admin (10%) → prélevée\n  └── Reversement Propriétaire (90%) → virement\n\n# Endpoints escrow:\nGET  /api/transactions/escrow/\nGET  /api/transactions/commissions/\nGET  /api/transactions/reversements/\nPOST /api/transactions/reversements/<id>/executer/`,
  },
];

export default function PaiementsDoc() {
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '5rem 2rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '.5rem', padding: '.375rem 1rem', background: 'var(--gold-bg)', border: '1px solid var(--gold-bd)', borderRadius: 999, fontSize: '.75rem', fontWeight: 600, color: 'var(--gold)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: '1.5rem' }}>
          <Icon name="credit" size={13} color="var(--gold)" /> Documentation
        </div>
        <h1 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '3rem', color: 'var(--ink)', fontWeight: 400, marginBottom: '1rem' }}>
          Paiements — Mode Test
        </h1>
        <p style={{ color: 'var(--ink3)', fontSize: '1.0625rem', lineHeight: 1.75, maxWidth: 600, margin: '0 auto' }}>
          GKAT Immobilier utilise des paiements simulés. Aucune vraie transaction bancaire n'est effectuée.
        </p>
      </div>

      {SECTIONS.map(section => (
        <div key={section.title} className="card" style={{ padding: '2rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ width: 48, height: 48, borderRadius: '.75rem', background: `${section.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={section.icon} size={22} color={section.color} />
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.375rem', color: 'var(--ink)', fontWeight: 500 }}>
              {section.title}
            </h2>
          </div>
          <ol style={{ paddingLeft: '1.25rem', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {section.steps.map((s, i) => (
              <li key={i} style={{ color: 'var(--ink3)', fontSize: '.9375rem', lineHeight: 1.65, fontFamily: 'Jost,sans-serif' }}>{s}</li>
            ))}
          </ol>
          <div style={{ background: 'var(--ink)', borderRadius: '.75rem', padding: '1.25rem', overflowX: 'auto' }}>
            <pre style={{ color: '#C9A96E', fontFamily: 'DM Mono,Courier New,monospace', fontSize: '.8rem', lineHeight: 1.65, margin: 0, whiteSpace: 'pre-wrap' }}>
              {section.code}
            </pre>
          </div>
        </div>
      ))}

      <div style={{ background: 'var(--green-bg)', border: '1px solid var(--green-bd)', borderRadius: '1rem', padding: '1.5rem', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '.75rem' }}>
          <span style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--green-bg)', border: '1px solid var(--green-bd)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={22} color="var(--green)" />
          </span>
        </div>
        <h3 style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', color: 'var(--green)', marginBottom: '.5rem' }}>
          Aucune vraie transaction
        </h3>
        <p style={{ color: 'var(--ink3)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
          Tous les paiements sur cette plateforme sont en mode test. Vous pouvez explorer toutes les fonctionnalités sans risque financier.
        </p>
      </div>
    </div>
  );
}
