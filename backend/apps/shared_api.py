"""Documents & Litiges — serializers, views et urls."""
from rest_framework import serializers, generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser
from drf_spectacular.utils import extend_schema
from django.urls import path

from apps.documents.models import Document
from apps.litiges.models import Litige
from apps.permissions import IsAdminRole, IsOwnerOrAdmin


# ═══════════════════════ DOCUMENTS ═══════════════════════════════════════════

class DocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = '__all__'
        read_only_fields = ['proprietaire', 'date_upload']


@extend_schema(tags=['documents'])
class DocumentListCreateView(generics.ListCreateAPIView):
    """Mes documents. Upload multipart."""
    serializer_class = DocumentSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Document.objects.all()
        return Document.objects.filter(proprietaire=user)

    def perform_create(self, serializer):
        serializer.save(proprietaire=self.request.user)


@extend_schema(tags=['documents'])
class DocumentDetailView(generics.RetrieveDestroyAPIView):
    serializer_class = DocumentSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrAdmin]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Document.objects.all()
        return Document.objects.filter(proprietaire=user)


# ═══════════════════════ LITIGES ══════════════════════════════════════════════

class LitigeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Litige
        fields = '__all__'
        read_only_fields = ['ouvert_par', 'date_ouverture', 'statut', 'decision', 'gere_par']


class LitigeCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Litige
        fields = ['motif', 'description', 'contrat', 'paiement']

    def create(self, validated_data):
        return Litige.objects.create(
            ouvert_par=self.context['request'].user,
            **validated_data
        )


@extend_schema(tags=['litiges'])
class LitigeListCreateView(generics.ListCreateAPIView):
    """Ouvrir un litige ou consulter ses litiges."""
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return LitigeCreateSerializer
        return LitigeSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Litige.objects.all()
        return Litige.objects.filter(ouvert_par=user)


@extend_schema(tags=['litiges'])
class LitigeDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = LitigeSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Litige.objects.all()
        return Litige.objects.filter(ouvert_par=user)
