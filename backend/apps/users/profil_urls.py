from django.urls import path
from .profil_views import (
    ProfilPublicView, MonProfilCompletView,
    ModifierInfosBaseView, ModifierProfilEtenduView,
    AvatarView, StatsProfilView,
)

app_name = 'profils'

urlpatterns = [
    # ── Mon profil (utilisateur connecté) ──────────────────────────────────
    path('moi/',               MonProfilCompletView.as_view(),    name='mon_profil_complet'),
    path('moi/infos/',         ModifierInfosBaseView.as_view(),   name='modifier_infos_base'),
    path('moi/editer/',        ModifierProfilEtenduView.as_view(), name='modifier_profil'),
    path('moi/avatar/',        AvatarView.as_view(),              name='avatar'),

    # ── Profils publics ────────────────────────────────────────────────────
    path('<int:user_pk>/',     ProfilPublicView.as_view(),        name='profil_public'),
    path('<int:user_pk>/stats/', StatsProfilView.as_view(),       name='stats_profil'),
]
