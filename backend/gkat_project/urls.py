from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView, SpectacularRedocView
from apps.visites.reservation_api import (
    ReservationListCreateView, ReservationDetailView,
    DisponibiliteBienView, MesReservationsBienView,
)
from apps.users.notifications_views import (
    NotificationListView, MarquerLueView, NotificationCountView,
    ProprietaireAnalyticsView, ClientAnalyticsView, AdminAnalyticsView,
)

urlpatterns = [
    # ── Admin Django ──────────────────────────────────────────────────────────
    path('admin/', admin.site.urls),

    # ── Documentation OpenAPI / Swagger ───────────────────────────────────────
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/',   SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/',  SpectacularRedocView.as_view(url_name='schema'), name='redoc'),

    # ── API endpoints ─────────────────────────────────────────────────────────
    path('api/auth/',         include('apps.users.urls',         namespace='auth')),
    path('api/profils/',      include('apps.users.profil_urls',  namespace='profils')),
    path('api/biens/',        include('apps.biens.urls',          namespace='biens')),
    path('api/avis/',         include('apps.avis.urls',           namespace='avis')),
    path('api/contrats/',     include('apps.contrats.urls',       namespace='contrats')),
    path('api/transactions/', include('apps.transactions.urls',   namespace='transactions')),
    path('api/visites/',      include('apps.visites.urls',        namespace='visites')),
    path('api/documents/',    include('apps.documents.urls',      namespace='documents')),
    path('api/litiges/',      include('apps.litiges.urls',        namespace='litiges')),

    # ── Réservations (Airbnb-style) ───────────────────────────────────────────
    path('api/reservations/',                     ReservationListCreateView.as_view(),  name='reservations'),
    path('api/reservations/<int:pk>/',            ReservationDetailView.as_view(),      name='reservation_detail'),
    path('api/reservations/mes-biens/',           MesReservationsBienView.as_view(),    name='mes_reservations_biens'),
    path('api/reservations/biens/<int:pk>/disponibilite/', DisponibiliteBienView.as_view(), name='disponibilite'),

    # ── Notifications ─────────────────────────────────────────────────────────
    path('api/notifications/',            NotificationListView.as_view(),    name='notifications'),
    path('api/notifications/count/',      NotificationCountView.as_view(),   name='notif_count'),
    path('api/notifications/lire-tout/',  MarquerLueView.as_view(),          name='notif_lire_tout'),
    path('api/notifications/<int:pk>/lire/', MarquerLueView.as_view(),       name='notif_lire'),

    # ── Analytics ─────────────────────────────────────────────────────────────
    path('api/analytics/proprietaire/', ProprietaireAnalyticsView.as_view(), name='analytics_prop'),
    path('api/analytics/client/',       ClientAnalyticsView.as_view(),        name='analytics_client'),
    path('api/analytics/admin/',        AdminAnalyticsView.as_view(),         name='analytics_admin'),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Serve static files in all environments (development)
if not settings.DEBUG:
    from django.views.static import serve
    import re as _re
    urlpatterns += [
        re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
    ]
