from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser
from drf_spectacular.utils import extend_schema, OpenApiParameter
from django_filters.rest_framework import DjangoFilterBackend
from django.utils import timezone

from .models import BienImmobilier, PhotoBien, Favori, Recherche, StatutBien
from .serializers import (
    BienImmobilierListSerializer, BienImmobilierDetailSerializer,
    BienImmobilierCreateSerializer, PhotoUploadSerializer,
    FavoriSerializer, RechercheSerializer,
)
from .filters import BienFilter
from apps.permissions import IsOwnerOrAdmin, IsAdminRole, IsProprietaireOrAdmin


# ── Biens : liste + création ──────────────────────────────────────────────────

@extend_schema(tags=['biens'])
class BienListCreateView(generics.ListCreateAPIView):
    """
    GET  — Liste publique des biens disponibles (paginée, filtrable, recherchable).
    POST — Créer un bien (Propriétaire uniquement).

    **Filtres disponibles** : type_bien, type_transaction, statut, prix_min, prix_max,
    surface_min, surface_max, pieces_min, ville, quartier, proprietaire.

    **Recherche textuelle** (?search=) : titre, description, ville, adresse.

    **Tri** (?ordering=) : prix, surface, date_publication (préfixe - pour décroissant).
    """

    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = BienFilter
    search_fields = ['titre', 'description', 'ville', 'adresse']
    ordering_fields = ['prix', 'surface', 'date_publication', 'nombre_pieces']
    ordering = ['-date_publication']

    def get_queryset(self):
        user = self.request.user
        # Admin voit tout, sinon uniquement les biens disponibles
        if user.is_authenticated and (user.is_staff or user.role == 'ADMIN'):
            return BienImmobilier.objects.all().select_related('proprietaire', 'agent')
        return BienImmobilier.objects.filter(
            statut=StatutBien.DISPONIBLE
        ).select_related('proprietaire', 'agent').prefetch_related('photos')

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return BienImmobilierCreateSerializer
        return BienImmobilierListSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated(), IsProprietaireOrAdmin()]

    def perform_create(self, serializer):
        # Sauvegarde directe sans passer par limit_choices_to du FK
        bien = serializer.save(
            proprietaire=self.request.user,
            statut=StatutBien.DISPONIBLE,
        )
        return bien


# ── Bien : détail + modification + suppression ────────────────────────────────

@extend_schema(tags=['biens'])
class BienDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    — Détail complet d'un bien (public).
    PUT/PATCH — Modifier (propriétaire du bien ou admin).
    DELETE — Archiver le bien (propriétaire ou admin).
    """
    queryset = BienImmobilier.objects.all().select_related(
        'proprietaire', 'agent'
    ).prefetch_related('photos', 'detail_maison', 'detail_appartement', 'detail_terrain')

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return BienImmobilierCreateSerializer
        return BienImmobilierDetailSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated(), IsOwnerOrAdmin()]

    def destroy(self, request, *args, **kwargs):
        bien = self.get_object()
        bien.statut = StatutBien.ARCHIVE
        bien.save()
        return Response({'detail': 'Bien archivé avec succès.'}, status=status.HTTP_200_OK)


# ── Mes biens (propriétaire connecté) ────────────────────────────────────────

@extend_schema(tags=['biens'])
class MesBiensView(generics.ListAPIView):
    """Liste des biens du propriétaire connecté."""
    serializer_class = BienImmobilierListSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return BienImmobilier.objects.filter(
            proprietaire=self.request.user
        ).prefetch_related('photos').order_by('-date_publication')



# ── Photos ────────────────────────────────────────────────────────────────────

@extend_schema(tags=['photos'])
class PhotoListCreateView(generics.ListCreateAPIView):
    """
    GET  — Lister les photos d'un bien.
    POST — Ajouter des photos (propriétaire ou admin). Multipart form.
    """
    serializer_class = PhotoUploadSerializer
    parser_classes = [MultiPartParser, FormParser]

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_queryset(self):
        return PhotoBien.objects.filter(bien_id=self.kwargs['bien_pk'])

    def perform_create(self, serializer):
        from django.shortcuts import get_object_or_404
        bien = get_object_or_404(BienImmobilier, pk=self.kwargs['bien_pk'])
        # Vérifier si les 3 premières photos sont gratuites ou premium
        nb_existantes = bien.photos.count()
        est_premium = nb_existantes >= bien.nb_photos_gratuites
        serializer.save(bien=bien, est_premium=est_premium, ordre=nb_existantes)


@extend_schema(tags=['photos'])
class PhotoDeleteView(generics.DestroyAPIView):
    """Supprimer une photo d'un bien (propriétaire ou admin)."""
    queryset = PhotoBien.objects.all()
    serializer_class = PhotoUploadSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrAdmin]

    def get_object(self):
        from django.shortcuts import get_object_or_404
        return get_object_or_404(PhotoBien, pk=self.kwargs['pk'], bien_id=self.kwargs['bien_pk'])


# ── Favoris ───────────────────────────────────────────────────────────────────

@extend_schema(tags=['favoris'])
class FavoriListView(generics.ListAPIView):
    """Liste des favoris de l'utilisateur connecté."""
    serializer_class = FavoriSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Favori.objects.filter(
            client=self.request.user
        ).select_related('bien').prefetch_related('bien__photos')


@extend_schema(tags=['favoris'])
class ToggleFavoriView(APIView):
    """
    Ajouter/retirer un bien des favoris.
    POST /api/biens/<pk>/favori/ → toggle
    Retourne : { "action": "added" | "removed", "est_favori": bool }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        from django.shortcuts import get_object_or_404
        bien = get_object_or_404(BienImmobilier, pk=pk)
        favori, created = Favori.objects.get_or_create(client=request.user, bien=bien)
        if not created:
            favori.delete()
            return Response({'action': 'removed', 'est_favori': False})
        return Response({'action': 'added', 'est_favori': True}, status=status.HTTP_201_CREATED)


# ── Recherches sauvegardées ───────────────────────────────────────────────────

@extend_schema(tags=['biens'])
class RechercheListView(generics.ListCreateAPIView):
    """Recherches sauvegardées de l'utilisateur connecté."""
    serializer_class = RechercheSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Recherche.objects.filter(client=self.request.user, sauvegardee=True)

    def perform_create(self, serializer):
        serializer.save(client=self.request.user, sauvegardee=True)


@extend_schema(tags=['biens'])
class RechercheDeleteView(generics.DestroyAPIView):
    """Supprimer une recherche sauvegardée."""
    serializer_class = RechercheSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Recherche.objects.filter(client=self.request.user)
