from django.urls import path
from .views import (
    PaiementListCreateView, PaiementDetailView,
    CommissionListView, PreleveCommissionView,
    ReversementListView, ExecuterReversementView,
    AchatPhotoView, AbonnementView,
    FactureHTMLView,
)
from .paiements_demo import (
    DemoPaiementPhotosView,
    DemoPaiementVisiteVirtuelleView,
    EscrowSoldeView,
    VisiteVirtuelleAdminView,
)

app_name = 'transactions'

urlpatterns = [
    # ── Paiements classiques ─────────────────────────────────────────────────
    path('paiements/',                          PaiementListCreateView.as_view(),       name='paiements'),
    path('paiements/<int:pk>/',                 PaiementDetailView.as_view(),           name='paiement_detail'),
    path('paiements/<int:pk>/facture/',         FactureHTMLView.as_view(),              name='facture_html'),

    # ── Commissions (Admin) ───────────────────────────────────────────────────
    path('commissions/',                        CommissionListView.as_view(),           name='commissions'),
    path('commissions/<int:pk>/prelever/',      PreleveCommissionView.as_view(),        name='prelever_commission'),

    # ── Reversements (Admin) ──────────────────────────────────────────────────
    path('reversements/',                       ReversementListView.as_view(),          name='reversements'),
    path('reversements/<int:pk>/executer/',     ExecuterReversementView.as_view(),      name='executer_reversement'),

    # ── Escrow Admin ──────────────────────────────────────────────────────────
    path('escrow/',                             EscrowSoldeView.as_view(),              name='escrow_solde'),

    # ── Achat photos ─────────────────────────────────────────────────────────
    path('photos/',                             AchatPhotoView.as_view(),               name='achat_photos'),

    # ── Abonnement ────────────────────────────────────────────────────────────
    path('abonnement/',                         AbonnementView.as_view(),               name='abonnement'),

    # ══ PAIEMENTS DÉMO ════════════════════════════════════════════════════════
    # Déblocage photos premium (simulation + Stripe)
    path('demo/photos/',                        DemoPaiementPhotosView.as_view(),       name='demo_photos'),
    # Accès visite virtuelle (simulation + Stripe)
    path('demo/visite-virtuelle/',              DemoPaiementVisiteVirtuelleView.as_view(), name='demo_visite_virtuelle'),

    # ── Visite virtuelle (gestion proprio/admin) ──────────────────────────────
    path('biens/<int:bien_pk>/visite-virtuelle/', VisiteVirtuelleAdminView.as_view(),   name='visite_virtuelle_admin'),
]
