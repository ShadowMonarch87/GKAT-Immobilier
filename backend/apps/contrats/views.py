from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema
from django.db.models import Q

from .models import Contrat, StatutContrat
from .serializers import ContratSerializer, ContratCreateSerializer
from apps.permissions import IsAdminRole, IsOwnerOrAdmin


@extend_schema(tags=['contrats'])
class ContratListCreateView(generics.ListCreateAPIView):
    """
    GET  — Mes contrats (en tant que client, propriétaire ou admin).
    POST — Créer un contrat [Admin ou Agent].
    """
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ContratCreateSerializer
        return ContratSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Contrat.objects.all().select_related('bien', 'client', 'proprietaire')
        return Contrat.objects.filter(
            Q(client=user) | Q(proprietaire=user)
        ).select_related('bien', 'client', 'proprietaire')

    def perform_create(self, serializer):
        serializer.save()


@extend_schema(tags=['contrats'])
class ContratDetailView(generics.RetrieveUpdateAPIView):
    """Consulter ou modifier un contrat."""
    serializer_class = ContratSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Contrat.objects.all()
        return Contrat.objects.filter(Q(client=user) | Q(proprietaire=user))


@extend_schema(tags=['contrats'])
class SignerContratView(APIView):
    """
    Signer un contrat.
    Body: { "partie": "client" | "proprietaire" }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            contrat = Contrat.objects.get(pk=pk)
        except Contrat.DoesNotExist:
            return Response({'detail': 'Contrat introuvable.'}, status=404)

        partie = request.data.get('partie')
        user = request.user

        if partie == 'client' and contrat.client == user:
            contrat.statut = StatutContrat.EN_ATTENTE_SIGNATURE_PROPRIETAIRE
            contrat.save()
        elif partie == 'proprietaire' and contrat.proprietaire == user:
            contrat.statut = StatutContrat.SIGNE
            contrat.save()
        else:
            return Response({'detail': 'Vous ne pouvez pas signer ce contrat.'}, status=403)

        return Response({'detail': 'Contrat signé.', 'statut': contrat.statut})
