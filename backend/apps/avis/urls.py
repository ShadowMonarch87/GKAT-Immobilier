from django.urls import path
from .views import (
    AvisBienListCreateView, AvisDetailView, StatistiquesAvisView,
    EligibiliteAvisView,
    ToggleUtileView, ReponseProprietaireView, SignalerAvisView,
    ModerationAvisView, SignalementsListView, MesAvisView,
)

app_name = 'avis'

urlpatterns = [
    # ── Avis d'un bien ──────────────────────────────────────────────────────
    path('biens/<int:bien_pk>/',           AvisBienListCreateView.as_view(), name='list_create'),
    path('biens/<int:bien_pk>/<int:pk>/',  AvisDetailView.as_view(),         name='detail'),
    path('biens/<int:bien_pk>/stats/',     StatistiquesAvisView.as_view(),   name='stats'),
    # Vérifier si l'utilisateur peut laisser un avis (frontend l'appelle avant d'afficher le formulaire)
    path('biens/<int:bien_pk>/eligibilite/', EligibiliteAvisView.as_view(),  name='eligibilite'),

    # ── Actions sur un avis ─────────────────────────────────────────────────
    path('<int:avis_pk>/utile/',           ToggleUtileView.as_view(),         name='toggle_utile'),
    path('<int:avis_pk>/repondre/',        ReponseProprietaireView.as_view(), name='repondre'),
    path('<int:avis_pk>/signaler/',        SignalerAvisView.as_view(),        name='signaler'),

    # ── Mes avis ────────────────────────────────────────────────────────────
    path('mes-avis/',                      MesAvisView.as_view(),             name='mes_avis'),

    # ── Modération Admin ────────────────────────────────────────────────────
    path('<int:avis_pk>/moderer/',         ModerationAvisView.as_view(),      name='moderer'),
    path('signalements/',                  SignalementsListView.as_view(),     name='signalements'),
]
