from django.urls import path
from .views import (
    LoginView, RefreshView, LogoutView,
    InscriptionView, MonProfilView, ChangerMotDePasseView,
    UtilisateurListView, UtilisateurDetailView, SuspendreUtilisateurView,
    DemandeResetPasswordView, ConfirmerResetPasswordView,
    DashboardStatsView,
)
from .two_factor import (
    Setup2FAView, Confirm2FAView, Verify2FAView,
    Disable2FAView, CodesSecoursView, Statut2FAView,
)
from .notifications_views import (
    NotificationListView, MarquerLueView, NotificationCountView,
)

app_name = 'auth'

urlpatterns = [
    # ── Inscription ──────────────────────────────────────────────────────────
    path('inscription/',            InscriptionView.as_view(),              name='inscription'),
    path('register/',               InscriptionView.as_view(),              name='register'),

    # ── Connexion / tokens ──────────────────────────────────────────────────
    path('login/',                  LoginView.as_view(),                    name='login'),
    path('token/refresh/',          RefreshView.as_view(),                  name='token_refresh'),
    path('logout/',                 LogoutView.as_view(),                   name='logout'),

    # ── Reset mot de passe ──────────────────────────────────────────────────
    path('password/reset/',         DemandeResetPasswordView.as_view(),     name='password_reset'),
    path('password/reset/confirm/', ConfirmerResetPasswordView.as_view(),   name='password_reset_confirm'),

    # ── Profil personnel ────────────────────────────────────────────────────
    path('me/',                     MonProfilView.as_view(),                name='mon_profil'),
    path('me/password/',            ChangerMotDePasseView.as_view(),        name='changer_mdp'),

    # ── Dashboard stats (simple) ────────────────────────────────────────────
    path('dashboard/stats/',        DashboardStatsView.as_view(),           name='dashboard_stats'),

    # ── Notifications ────────────────────────────────────────────────────────
    path('notifications/',          NotificationListView.as_view(),         name='notifications'),
    path('notifications/count/',    NotificationCountView.as_view(),        name='notif_count'),
    path('notifications/<int:pk>/lue/', MarquerLueView.as_view(),           name='notif_lue'),
    path('notifications/tout-lire/',    MarquerLueView.as_view(),           name='notif_tout_lire'),

    # ── 2FA TOTP ────────────────────────────────────────────────────────────
    path('2fa/',                    Statut2FAView.as_view(),                name='2fa_statut'),
    path('2fa/setup/',              Setup2FAView.as_view(),                 name='2fa_setup'),
    path('2fa/confirm/',            Confirm2FAView.as_view(),               name='2fa_confirm'),
    path('2fa/verify/',             Verify2FAView.as_view(),                name='2fa_verify'),
    path('2fa/disable/',            Disable2FAView.as_view(),               name='2fa_disable'),
    path('2fa/codes/',              CodesSecoursView.as_view(),             name='2fa_codes'),

    # ── Admin ────────────────────────────────────────────────────────────────
    path('utilisateurs/',                  UtilisateurListView.as_view(),       name='utilisateurs_list'),
    path('utilisateurs/<int:pk>/',         UtilisateurDetailView.as_view(),     name='utilisateur_detail'),
    path('utilisateurs/<int:pk>/statut/',  SuspendreUtilisateurView.as_view(),  name='utilisateur_statut'),
]
