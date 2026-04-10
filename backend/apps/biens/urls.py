from django.urls import path
from .views import (
    BienListCreateView, BienDetailView, MesBiensView,
    PhotoListCreateView, PhotoDeleteView,
    FavoriListView, ToggleFavoriView,
    RechercheListView, RechercheDeleteView,
)

app_name = 'biens'

urlpatterns = [
    # ── Biens ────────────────────────────────────────────────────────────
    path('',                       BienListCreateView.as_view(),  name='list_create'),
    path('<int:pk>/',              BienDetailView.as_view(),       name='detail'),
    path('mes-biens/',             MesBiensView.as_view(),         name='mes_biens'),
    path('<int:pk>/favori/',       ToggleFavoriView.as_view(),     name='toggle_favori'),

    # ── Photos ────────────────────────────────────────────────────────────
    path('<int:bien_pk>/photos/',         PhotoListCreateView.as_view(), name='photos'),
    path('<int:bien_pk>/photos/<int:pk>/',PhotoDeleteView.as_view(),     name='photo_delete'),

    # ── Favoris ───────────────────────────────────────────────────────────
    path('favoris/',               FavoriListView.as_view(),       name='favoris'),

    # ── Recherches sauvegardées ───────────────────────────────────────────
    path('recherches/',            RechercheListView.as_view(),    name='recherches'),
    path('recherches/<int:pk>/',   RechercheDeleteView.as_view(),  name='recherche_delete'),
]
