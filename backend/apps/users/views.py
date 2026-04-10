from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from drf_spectacular.utils import extend_schema
from django_filters.rest_framework import DjangoFilterBackend

from .models import Utilisateur, StatutCompte
from .serializers import (
    UtilisateurSerializer, UtilisateurListSerializer,
    InscriptionSerializer, ModifierProfilSerializer, ChangerMotDePasseSerializer,
)
from apps.permissions import IsAdminRole


# ── JWT personnalisé ──────────────────────────────────────────────────────────

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['email'] = user.email
        token['full_name'] = user.get_full_name()
        token['2fa_verified'] = False
        return token


@extend_schema(
    tags=['auth'],
    description="""
Connexion JWT. Si la 2FA est activée sur le compte, la réponse retourne :
```json
{ "requires_2fa": true, "temp_token": "<token_temporaire>" }
```
Le `temp_token` doit ensuite être passé en `Authorization: Bearer` sur `POST /api/auth/2fa/verify/`
avec le code TOTP pour obtenir les vrais tokens finaux.

Si la 2FA n'est pas activée, retourne directement `access` + `refresh`.
""",
)
class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        # Validation username/password via le serializer parent
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except Exception:
            return Response({'detail': 'Identifiants invalides.'}, status=status.HTTP_401_UNAUTHORIZED)

        user = serializer.user

        # Compte suspendu / bloqué ?
        if user.statut_compte in (StatutCompte.SUSPENDU, StatutCompte.BLOQUE):
            return Response({'detail': f'Compte {user.statut_compte}. Contactez le support.'}, status=403)

        # 2FA activée → retourner un token temporaire
        if user.deux_facteurs_actif and user.totp_confirmed:
            # Token de courte durée (5 min) pour la vérification 2FA
            from datetime import timedelta
            temp = RefreshToken.for_user(user)
            temp.set_exp(lifetime=timedelta(minutes=5))
            temp['2fa_pending'] = True
            temp['role'] = user.role
            return Response({
                'requires_2fa': True,
                'temp_token': str(temp.access_token),
                'message': 'Entrez votre code TOTP sur POST /api/auth/2fa/verify/',
            })

        # Pas de 2FA → tokens complets directement
        tokens = serializer.validated_data
        return Response({
            'requires_2fa': False,
            'access': tokens['access'],
            'refresh': tokens['refresh'],
            'user': {
                'id': user.id,
                'email': user.email,
                'role': user.role,
                'full_name': user.get_full_name(),
                'deux_facteurs_actif': user.deux_facteurs_actif,
            }
        })


@extend_schema(tags=['auth'])
class RefreshView(TokenRefreshView):
    """Rafraîchir l'access token via le refresh token."""
    pass


@extend_schema(tags=['auth'])
class LogoutView(APIView):
    """Déconnexion — blackliste le refresh token. Body: { "refresh": "..." }"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            token = RefreshToken(request.data.get('refresh'))
            token.blacklist()
            return Response({'detail': 'Déconnexion réussie.'})
        except Exception:
            return Response({'detail': 'Token invalide.'}, status=400)


# ── Inscription ───────────────────────────────────────────────────────────────

@extend_schema(tags=['auth'])
class InscriptionView(generics.CreateAPIView):
    """
    Inscription d'un nouvel utilisateur.
    Rôles autorisés : CLIENT_ACHETEUR, CLIENT_LOCATAIRE, PROPRIETAIRE.
    Retourne directement les tokens JWT.
    """
    serializer_class = InscriptionSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        refresh['role'] = user.role
        refresh['email'] = user.email
        refresh['2fa_verified'] = False
        return Response({
            'user': UtilisateurSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }, status=status.HTTP_201_CREATED)


# ── Profil personnel ──────────────────────────────────────────────────────────

@extend_schema(tags=['users'])
class MonProfilView(generics.RetrieveUpdateAPIView):
    """Consulter et modifier son propre profil."""
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ModifierProfilSerializer
        return UtilisateurSerializer

    def get_object(self):
        return self.request.user


@extend_schema(tags=['users'])
class ChangerMotDePasseView(APIView):
    """Changer son mot de passe."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangerMotDePasseSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'detail': 'Mot de passe modifié avec succès.'})


# ── Gestion utilisateurs (Admin) ──────────────────────────────────────────────

@extend_schema(tags=['users'])
class UtilisateurListView(generics.ListAPIView):
    """[Admin] Liste paginée. Filtres: role, statut_compte. Recherche: username, email."""
    queryset = Utilisateur.objects.all().order_by('-date_joined')
    serializer_class = UtilisateurListSerializer
    permission_classes = [IsAdminRole]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['role', 'statut_compte']
    search_fields = ['username', 'email', 'first_name', 'last_name']


@extend_schema(tags=['users'])
class UtilisateurDetailView(generics.RetrieveUpdateAPIView):
    """[Admin] Détail utilisateur."""
    queryset = Utilisateur.objects.all()
    serializer_class = UtilisateurSerializer
    permission_classes = [IsAdminRole]


@extend_schema(tags=['users'])
class SuspendreUtilisateurView(APIView):
    """[Admin] Suspendre / activer / bloquer un compte. Body: { "action": "suspendre|activer|bloquer" }"""
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        try:
            user = Utilisateur.objects.get(pk=pk)
        except Utilisateur.DoesNotExist:
            return Response({'detail': 'Utilisateur introuvable.'}, status=404)
        mapping = {'suspendre': StatutCompte.SUSPENDU, 'bloquer': StatutCompte.BLOQUE, 'activer': StatutCompte.ACTIF}
        action = request.data.get('action')
        if action not in mapping:
            return Response({'detail': 'Action invalide.'}, status=400)
        user.statut_compte = mapping[action]
        user.save()
        return Response({'detail': f'Compte {action}.', 'statut_compte': user.statut_compte})


# ── Réinitialisation mot de passe (simple token email) ────────────────────────

import uuid
from django.core.mail import send_mail
from django.conf import settings as django_settings

# Stockage temporaire des tokens (en prod : utiliser le cache Django ou Redis)
_reset_tokens = {}


@extend_schema(tags=['auth'], description="Demander un reset de mot de passe. Body: { \"email\": \"...\" }")
class DemandeResetPasswordView(APIView):
    """Envoie un email avec un lien de réinitialisation."""
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        if not email:
            return Response({'detail': 'Email requis.'}, status=400)

        try:
            user = Utilisateur.objects.get(email__iexact=email)
        except Utilisateur.DoesNotExist:
            # Sécurité : ne pas révéler si l'email existe
            return Response({'detail': 'Si cet email existe, un lien a été envoyé.'})

        token = str(uuid.uuid4())
        _reset_tokens[token] = user.pk

        reset_link = f"{request.scheme}://{request.get_host()}/reset-password?token={token}"

        try:
            send_mail(
                subject='GKAT Immobilier — Réinitialisation de mot de passe',
                message=f'Bonjour {user.first_name},\n\nCliquez sur ce lien pour réinitialiser votre mot de passe :\n{reset_link}\n\nCe lien est valable 1 heure.\n\nL\'équipe GKAT Immobilier',
                from_email=getattr(django_settings, 'DEFAULT_FROM_EMAIL', 'no-reply@gkat-immobilier.tg'),
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception:
            pass  # Mail optionnel — ne pas bloquer si non configuré

        return Response({'detail': 'Si cet email existe, un lien a été envoyé.', 'debug_token': token if django_settings.DEBUG else None})


@extend_schema(tags=['auth'], description="Confirmer le reset. Body: { \"token\": \"...\", \"password\": \"...\", \"password2\": \"...\" }")
class ConfirmerResetPasswordView(APIView):
    """Valider le token et changer le mot de passe."""
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.data.get('token', '')
        password = request.data.get('password', '')
        password2 = request.data.get('password2', '')

        if not all([token, password, password2]):
            return Response({'detail': 'token, password et password2 requis.'}, status=400)

        if password != password2:
            return Response({'detail': 'Les mots de passe ne correspondent pas.'}, status=400)

        user_pk = _reset_tokens.pop(token, None)
        if not user_pk:
            return Response({'detail': 'Token invalide ou expiré.'}, status=400)

        try:
            user = Utilisateur.objects.get(pk=user_pk)
        except Utilisateur.DoesNotExist:
            return Response({'detail': 'Utilisateur introuvable.'}, status=404)

        user.set_password(password)
        user.save()
        return Response({'detail': 'Mot de passe réinitialisé avec succès.'})


# ── Stats dashboard (agrégats rapides pour le frontend) ───────────────────────

from django.db.models import Count, Avg

@extend_schema(tags=['users'], description="Statistiques du dashboard pour l'utilisateur connecté.")
class DashboardStatsView(APIView):
    """Retourne les compteurs pour le dashboard React."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        stats = {}

        if user.role == 'ADMIN' or user.is_staff:
            from apps.biens.models import BienImmobilier
            from apps.transactions.models import PaiementClient
            stats = {
                'total_biens':        BienImmobilier.objects.count(),
                'total_utilisateurs': Utilisateur.objects.count(),
                'total_paiements':    PaiementClient.objects.count(),
                'avis_signales':      0,  # TODO: avis.objects.filter(statut='SIGNALE').count()
            }

        elif user.role == 'PROPRIETAIRE':
            from apps.biens.models import BienImmobilier
            from apps.visites.models import Visite
            mes_biens = BienImmobilier.objects.filter(proprietaire=user)
            stats = {
                'mes_biens':      mes_biens.count(),
                'visites_recues': Visite.objects.filter(bien__proprietaire=user).count(),
                'avis_recus':     0,
            }

        else:  # CLIENT
            from apps.visites.models import Visite
            from apps.biens.models import Favori
            stats = {
                'favoris':  Favori.objects.filter(utilisateur=user).count(),
                'visites':  Visite.objects.filter(client=user).count(),
                'contrats': 0,
            }

        return Response(stats)
