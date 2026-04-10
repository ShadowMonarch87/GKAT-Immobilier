from rest_framework import serializers, generics, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema
from django.urls import path
from django.db.models import Q

from .models import Visite, StatutVisite
from apps.users.serializers import UtilisateurListSerializer
from apps.biens.serializers import BienImmobilierListSerializer
from apps.permissions import IsAdminRole


# ── Serializers ───────────────────────────────────────────────────────────────

class VisiteSerializer(serializers.ModelSerializer):
    client = UtilisateurListSerializer(read_only=True)
    agent = UtilisateurListSerializer(read_only=True)
    bien = BienImmobilierListSerializer(read_only=True)

    class Meta:
        model = Visite
        fields = '__all__'
        read_only_fields = ['client', 'statut']


class VisiteCreateSerializer(serializers.ModelSerializer):
    bien_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = Visite
        fields = ['bien_id', 'date_visite', 'duree', 'commentaires']

    def validate_date_visite(self, value):
        from django.utils import timezone
        if value < timezone.now():
            raise serializers.ValidationError("La date de visite ne peut pas être dans le passé.")
        return value

    def create(self, validated_data):
        from apps.biens.models import BienImmobilier
        bien = BienImmobilier.objects.get(pk=validated_data.pop('bien_id'))
        return Visite.objects.create(
            bien=bien,
            client=self.context['request'].user,
            statut=StatutVisite.PLANIFIEE,
            **validated_data,
        )


# ── Views ─────────────────────────────────────────────────────────────────────

@extend_schema(tags=['visites'])
class VisiteListCreateView(generics.ListCreateAPIView):
    """
    GET  — Mes visites (client) / Toutes les visites (admin/agent).
    POST — Demander une visite pour un bien.
    """
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return VisiteCreateSerializer
        return VisiteSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role in ('ADMIN', 'AGENT_IMMOBILIER'):
            return Visite.objects.all().select_related('bien', 'client', 'agent')
        return Visite.objects.filter(
            Q(client=user) | Q(agent=user)
        ).select_related('bien', 'client', 'agent')


@extend_schema(tags=['visites'])
class VisiteDetailView(generics.RetrieveUpdateAPIView):
    """Consulter ou mettre à jour une visite (statut, compte-rendu)."""
    serializer_class = VisiteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role in ('ADMIN', 'AGENT_IMMOBILIER'):
            return Visite.objects.all()
        return Visite.objects.filter(Q(client=user) | Q(agent=user))

    def partial_update(self, request, *args, **kwargs):
        visite = self.get_object()
        action = request.data.get('action')
        if action == 'confirmer':
            visite.statut = StatutVisite.CONFIRMEE
        elif action == 'annuler':
            visite.statut = StatutVisite.ANNULEE
        elif action == 'effectuer':
            visite.statut = StatutVisite.EFFECTUEE
            visite.compte_rendu = request.data.get('compte_rendu', '')
        if action:
            visite.save()
            return Response(VisiteSerializer(visite, context={'request': request}).data)
        return super().partial_update(request, *args, **kwargs)


# ── URLs ──────────────────────────────────────────────────────────────────────

app_name = 'visites'

urlpatterns = [
    path('',          VisiteListCreateView.as_view(), name='list_create'),
    path('<int:pk>/', VisiteDetailView.as_view(),     name='detail'),
]
