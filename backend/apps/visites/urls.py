from django.urls import path
from .api import VisiteListCreateView, VisiteDetailView
from .reservation_api import (
    ReservationListCreateView, ReservationDetailView,
    DisponibiliteBienView, MesReservationsBienView,
)

app_name = 'visites'

urlpatterns = [
    # ── Visites physiques ───────────────────────────────────────────────────
    path('',                                 VisiteListCreateView.as_view(),     name='list_create'),
    path('<int:pk>/',                         VisiteDetailView.as_view(),         name='detail'),

    # ── Réservations Airbnb-style ────────────────────────────────────────
    path('reservations/',                    ReservationListCreateView.as_view(), name='reservations'),
    path('reservations/<int:pk>/',           ReservationDetailView.as_view(),     name='reservation_detail'),

    # ── Disponibilités d'un bien ─────────────────────────────────────────
    path('biens/<int:bien_pk>/disponibilites/', DisponibiliteBienView.as_view(), name='disponibilites'),

    # ── Réservations d'un bien (pour le calendrier) ───────────────────────
    path('biens/<int:bien_pk>/reservations/',   MesReservationsBienView.as_view(), name='bien_reservations'),
]
