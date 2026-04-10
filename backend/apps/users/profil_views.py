from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from drf_spectacular.utils import extend_schema

from .models import Utilisateur, ProfilEtendu
from .profil_serializers import (
    ProfilPublicSerializer, MonProfilEtenduSerializer,
    ModifierProfilEtenduSerializer, ModifierInfosBaseSerializer,
)


# ── Profil public d'un utilisateur ───────────────────────────────────────────

@extend_schema(
    tags=['profils'],
    description="""
Profil public d'un utilisateur.

- Si `visibilite_profil = PRIVE` → 404 (sauf admin ou utilisateur lui-même)
- Si `visibilite_profil = MEMBRES` → 403 si non connecté
- Email et téléphone affichés seulement si l'utilisateur a activé ces options

Les **statistiques** incluent :
- Nombre de biens publiés (propriétaires)
- Nombre d'avis donnés
- Nombre de visites effectuées
- Note moyenne reçue sur ses biens (propriétaires)
""",
)
class ProfilPublicView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, user_pk):
        try:
            user = Utilisateur.objects.select_related('profil_etendu').get(pk=user_pk)
        except Utilisateur.DoesNotExist:
            return Response({'detail': 'Profil introuvable.'}, status=404)

        try:
            profil = user.profil_etendu
        except ProfilEtendu.DoesNotExist:
            # Créer à la volée si manquant
            profil = ProfilEtendu.objects.create(utilisateur=user)

        # Vérifications de confidentialité
        is_self = request.user.is_authenticated and request.user.pk == user_pk
        is_admin = request.user.is_authenticated and (request.user.is_staff or request.user.role == 'ADMIN')

        if profil.visibilite_profil == 'PRIVE' and not is_self and not is_admin:
            return Response({'detail': 'Ce profil est privé.'}, status=404)

        if profil.visibilite_profil == 'MEMBRES' and not request.user.is_authenticated:
            return Response({'detail': 'Connectez-vous pour voir ce profil.'}, status=403)

        serializer = ProfilPublicSerializer(profil, context={'request': request})
        return Response(serializer.data)


# ── Mon profil complet ────────────────────────────────────────────────────────

@extend_schema(
    tags=['profils'],
    description="""
**Mon profil complet** (utilisateur connecté).

Retourne toutes les informations : compte, profil public, réseaux sociaux,
préférences de confidentialité, statut 2FA, et statistiques.
""",
)
class MonProfilCompletView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profil, _ = ProfilEtendu.objects.get_or_create(utilisateur=user)
        serializer = MonProfilEtenduSerializer(profil, context={'request': request})
        return Response(serializer.data)


# ── Modifier les infos de base ────────────────────────────────────────────────

@extend_schema(tags=['profils'])
class ModifierInfosBaseView(generics.UpdateAPIView):
    """
    Modifier nom, prénom, email, téléphone.
    PATCH /api/profils/moi/infos/
    """
    serializer_class = ModifierInfosBaseSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['patch']

    def get_object(self):
        return self.request.user


# ── Modifier le profil étendu ─────────────────────────────────────────────────

@extend_schema(tags=['profils'])
class ModifierProfilEtenduView(generics.UpdateAPIView):
    """
    Modifier biographie, ville, réseaux sociaux, confidentialité.
    PATCH /api/profils/moi/
    """
    serializer_class = ModifierProfilEtenduSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['patch']

    def get_object(self):
        profil, _ = ProfilEtendu.objects.get_or_create(utilisateur=self.request.user)
        return profil


# ── Upload avatar ─────────────────────────────────────────────────────────────

@extend_schema(
    tags=['profils'],
    description="Upload ou supprimer la photo de profil. Multipart form avec champ `avatar`.",
)
class AvatarView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        """Upload un nouvel avatar."""
        profil, _ = ProfilEtendu.objects.get_or_create(utilisateur=request.user)
        if 'avatar' not in request.FILES:
            return Response({'detail': 'Aucun fichier reçu. Champ requis : avatar'}, status=400)

        # Supprimer l'ancien
        if profil.avatar:
            import os
            if os.path.isfile(profil.avatar.path):
                os.remove(profil.avatar.path)

        profil.avatar = request.FILES['avatar']
        profil.save(update_fields=['avatar'])

        avatar_url = request.build_absolute_uri(profil.avatar.url)
        return Response({'detail': 'Avatar mis à jour.', 'avatar_url': avatar_url})

    def delete(self, request):
        """Supprimer l'avatar."""
        profil, _ = ProfilEtendu.objects.get_or_create(utilisateur=request.user)
        if profil.avatar:
            import os
            if os.path.isfile(profil.avatar.path):
                os.remove(profil.avatar.path)
            profil.avatar = None
            profil.save(update_fields=['avatar'])
        return Response({'detail': 'Avatar supprimé.'})


# ── Statistiques de profil ────────────────────────────────────────────────────

@extend_schema(tags=['profils'])
class StatsProfilView(APIView):
    """
    Statistiques détaillées d'un profil.
    GET /api/profils/<user_pk>/stats/
    """
    permission_classes = [AllowAny]

    def get(self, request, user_pk):
        try:
            user = Utilisateur.objects.get(pk=user_pk)
        except Utilisateur.DoesNotExist:
            return Response({'detail': 'Utilisateur introuvable.'}, status=404)

        profil, _ = ProfilEtendu.objects.get_or_create(utilisateur=user)
        return Response({
            'user_id': user.pk,
            'username': user.get_full_name() or user.username,
            'role': user.role,
            **profil.stats,
        })
