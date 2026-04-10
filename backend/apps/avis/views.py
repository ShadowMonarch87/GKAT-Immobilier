from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from drf_spectacular.utils import extend_schema, OpenApiParameter
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404

from .models import AvisBien, UtiliteAvis, SignalementAvis
from .serializers import (
    AvisBienSerializer, AvisCreateSerializer, AvisUpdateSerializer,
    ReponseProprietaireSerializer, SignalementSerializer,
    EligibiliteAvisSerializer, _get_visite_effectuee, _check_eligibilite,
)
from apps.permissions import IsAdminRole


# ── Éligibilité (le frontend peut l'appeler avant d'afficher le formulaire) ───

@extend_schema(
    tags=['avis'],
    description="""
Vérifie si l'utilisateur connecté peut laisser un avis sur ce bien.

Retourne :
- `peut_laisser_avis` : `true` uniquement si visite EFFECTUEE ET pas encore d'avis
- `a_deja_un_avis` : `true` si un avis existe déjà
- `raison` : explication lisible si `peut_laisser_avis = false`
- `visite_effectuee_le` : date de la visite effectuée si elle existe
""",
)
class EligibiliteAvisView(APIView):
    """Vérifie si l'utilisateur peut laisser un avis sur un bien."""
    permission_classes = [IsAuthenticated]

    def get(self, request, bien_pk):
        from apps.biens.models import BienImmobilier
        bien = get_object_or_404(BienImmobilier, pk=bien_pk)
        user = request.user

        a_deja_avis = AvisBien.objects.filter(bien=bien, auteur=user).exists()
        eligible, source, date_str = _check_eligibilite(user, bien)

        if a_deja_avis:
            data = {
                'peut_laisser_avis': False,
                'a_deja_un_avis': True,
                'raison': 'Vous avez déjà laissé un avis pour ce bien.',
                'visite_effectuee_le': date_str,
                'source': source,
            }
        elif not eligible:
            data = {
                'peut_laisser_avis': False,
                'a_deja_un_avis': False,
                'raison': (
                    'Vous devez avoir effectué une visite ou réalisé un paiement '
                    'validé pour ce bien pour pouvoir laisser un avis.'
                ),
                'visite_effectuee_le': None,
                'source': None,
            }
        else:
            data = {
                'peut_laisser_avis': True,
                'a_deja_un_avis': False,
                'raison': '',
                'visite_effectuee_le': date_str,
                'source': source,
            }

        return Response(data)


# ── Avis d'un bien — liste + création ────────────────────────────────────────

@extend_schema(
    tags=['avis'],
    description="""
**GET** — Liste paginée des avis publiés pour un bien. Public.
Tri disponible : `?ordering=date_creation | -date_creation | note | nb_utile`

**POST** — Laisser un avis (authentifié).
⚠️ **Condition obligatoire** : avoir une visite avec `statut=EFFECTUEE` sur ce bien.
La visite est détectée automatiquement — inutile de la préciser dans le body.

```json
{
  "bien": 1,
  "note": 4,
  "titre": "Très bel appartement",
  "commentaire": "Lumineux, bien situé, propriétaire réactif."
}
```
""",
)
class AvisBienListCreateView(generics.ListCreateAPIView):
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['date_creation', 'note', 'nb_utile']
    ordering = ['-date_creation']

    def get_serializer_class(self):
        return AvisCreateSerializer if self.request.method == 'POST' else AvisBienSerializer

    def get_permissions(self):
        return [IsAuthenticated()] if self.request.method == 'POST' else [AllowAny()]

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.method == 'POST':
            from apps.biens.models import BienImmobilier
            ctx['bien'] = get_object_or_404(BienImmobilier, pk=self.kwargs['bien_pk'])
        return ctx

    def get_queryset(self):
        bien_pk = self.kwargs['bien_pk']
        user = self.request.user
        qs = AvisBien.objects.filter(bien_id=bien_pk).select_related(
            'auteur', 'auteur__profil_etendu', 'visite'
        )
        if user.is_authenticated and (user.is_staff or user.role == 'ADMIN'):
            return qs
        return qs.filter(statut='PUBLIE')


# ── Détail / modification / suppression d'un avis ────────────────────────────

@extend_schema(tags=['avis'])
class AvisDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    — Lire un avis (public).
    PATCH  — Modifier son propre avis (auteur uniquement).
    DELETE — Supprimer son avis (auteur ou admin).
    """
    def get_serializer_class(self):
        return AvisUpdateSerializer if self.request.method in ('PUT', 'PATCH') else AvisBienSerializer

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'GET' else [IsAuthenticated()]

    def get_queryset(self):
        return AvisBien.objects.filter(
            bien_id=self.kwargs['bien_pk']
        ).select_related('auteur', 'auteur__profil_etendu', 'visite')

    def update(self, request, *args, **kwargs):
        avis = self.get_object()
        if avis.auteur != request.user:
            return Response({'detail': 'Vous ne pouvez modifier que vos propres avis.'}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        avis = self.get_object()
        is_admin = request.user.is_staff or request.user.role == 'ADMIN'
        if avis.auteur != request.user and not is_admin:
            return Response({'detail': 'Permission refusée.'}, status=403)
        avis.delete()
        return Response({'detail': 'Avis supprimé.'}, status=204)


# ── Statistiques d'un bien ────────────────────────────────────────────────────

@extend_schema(
    tags=['avis'],
    description="""
Résumé statistique des avis pour un bien :
- `note_moyenne` : moyenne arrondie à 1 décimale
- `nb_avis` : nombre total d'avis publiés
- `repartition` : nombre d'avis par note (1→5)
- `etoiles_affichage` : rendu visuel (ex. `★★★½☆`)
""",
)
class StatistiquesAvisView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, bien_pk):
        qs = AvisBien.objects.filter(bien_id=bien_pk, statut='PUBLIE')
        agregat = qs.aggregate(moyenne=Avg('note'), total=Count('id'))
        note_moy = round(agregat['moyenne'] or 0, 1)
        nb = agregat['total'] or 0
        repartition = {str(i): qs.filter(note=i).count() for i in range(1, 6)}
        pleines = int(note_moy)
        demi = 1 if (note_moy - pleines) >= 0.5 else 0
        etoiles = '★' * pleines + ('½' if demi else '') + '☆' * (5 - pleines - demi)
        return Response({
            'note_moyenne': note_moy,
            'nb_avis': nb,
            'repartition': repartition,
            'etoiles_affichage': etoiles,
            'pourcentage_recommande': (
                round(qs.filter(note__gte=4).count() / nb * 100) if nb else 0
            ),
        })


# ── Vote "utile" ──────────────────────────────────────────────────────────────

@extend_schema(
    tags=['avis'],
    description="Marquer un avis comme utile (ou retirer le vote). Toggle. Impossible sur son propre avis.",
)
class ToggleUtileView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, avis_pk):
        avis = get_object_or_404(AvisBien, pk=avis_pk, statut='PUBLIE')
        if avis.auteur == request.user:
            return Response({'detail': 'Vous ne pouvez pas voter pour votre propre avis.'}, status=400)
        vote, created = UtiliteAvis.objects.get_or_create(avis=avis, utilisateur=request.user)
        if not created:
            vote.delete()
            avis.nb_utile = max(0, avis.nb_utile - 1)
            avis.save(update_fields=['nb_utile'])
            return Response({'action': 'removed', 'nb_utile': avis.nb_utile})
        avis.nb_utile += 1
        avis.save(update_fields=['nb_utile'])
        return Response({'action': 'added', 'nb_utile': avis.nb_utile}, status=201)


# ── Réponse du propriétaire ───────────────────────────────────────────────────

@extend_schema(
    tags=['avis'],
    description="Le propriétaire du bien répond publiquement à un avis. Body : `{ \"reponse\": \"...\" }`",
)
class ReponseProprietaireView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, avis_pk):
        avis = get_object_or_404(AvisBien, pk=avis_pk)
        is_admin = request.user.is_staff or request.user.role == 'ADMIN'
        if avis.bien.proprietaire != request.user and not is_admin:
            return Response({'detail': 'Seul le propriétaire du bien peut répondre à cet avis.'}, status=403)
        serializer = ReponseProprietaireSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(avis=avis)
        return Response({'detail': 'Réponse publiée.', 'reponse': avis.reponse_proprietaire})


# ── Signalement ───────────────────────────────────────────────────────────────

@extend_schema(
    tags=['avis'],
    description="Signaler un avis inapproprié. Body : `{ \"motif\": \"SPAM|HORS_SUJET|INJURIEUX|FAUX|AUTRE\", \"detail\": \"...\" }`",
)
class SignalerAvisView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, avis_pk):
        avis = get_object_or_404(AvisBien, pk=avis_pk)
        serializer = SignalementSerializer(
            data=request.data,
            context={'request': request, 'avis': avis},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        # Marquer l'avis comme signalé si seuil atteint (≥3 signalements)
        if avis.signalements.count() >= 3:
            avis.statut = 'SIGNALE'
            avis.save(update_fields=['statut'])
        return Response({'detail': 'Avis signalé. Merci pour votre retour.'}, status=201)


# ── Modération admin ──────────────────────────────────────────────────────────

@extend_schema(
    tags=['avis'],
    description="[Admin] Masquer ou republier un avis. Body : `{ \"action\": \"masquer\" | \"publier\" }`",
)
class ModerationAvisView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, avis_pk):
        avis = get_object_or_404(AvisBien, pk=avis_pk)
        action = request.data.get('action')
        mapping = {'masquer': 'MASQUE', 'publier': 'PUBLIE'}
        if action not in mapping:
            return Response({'detail': 'Action invalide. Valeurs : masquer, publier.'}, status=400)
        avis.statut = mapping[action]
        avis.save(update_fields=['statut'])
        return Response({'detail': f'Avis {action}.', 'statut': avis.statut})


@extend_schema(tags=['avis'], description="[Admin] Liste des avis signalés (statut=SIGNALE).")
class SignalementsListView(generics.ListAPIView):
    serializer_class = AvisBienSerializer
    permission_classes = [IsAdminRole]
    queryset = AvisBien.objects.filter(statut='SIGNALE').select_related(
        'auteur', 'auteur__profil_etendu', 'bien'
    ).order_by('-date_creation')


# ── Mes avis ──────────────────────────────────────────────────────────────────

@extend_schema(tags=['avis'], description="Tous les avis que l'utilisateur connecté a écrits.")
class MesAvisView(generics.ListAPIView):
    serializer_class = AvisBienSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AvisBien.objects.filter(
            auteur=self.request.user
        ).select_related('bien', 'visite').order_by('-date_creation')
