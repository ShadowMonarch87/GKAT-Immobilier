# apps/contrats/serializers.py
from rest_framework import serializers
from .models import Contrat, ContratVente, ContratLocation
from apps.users.serializers import UtilisateurListSerializer
from apps.biens.serializers import BienImmobilierListSerializer


class ContratVenteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContratVente
        exclude = ['id', 'contrat']


class ContratLocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContratLocation
        exclude = ['id', 'contrat']


class ContratSerializer(serializers.ModelSerializer):
    client = UtilisateurListSerializer(read_only=True)
    proprietaire = UtilisateurListSerializer(read_only=True)
    bien = BienImmobilierListSerializer(read_only=True)
    detail_vente = ContratVenteSerializer(read_only=True)
    detail_location = ContratLocationSerializer(read_only=True)

    class Meta:
        model = Contrat
        fields = '__all__'
        read_only_fields = ['date_creation', 'admin_validateur']


class ContratCreateSerializer(serializers.ModelSerializer):
    detail_vente = ContratVenteSerializer(required=False)
    detail_location = ContratLocationSerializer(required=False)
    bien_id = serializers.IntegerField(write_only=True)
    client_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = Contrat
        fields = [
            'bien_id', 'client_id', 'type_contrat', 'date_debut', 'date_fin',
            'montant_total', 'conditions', 'detail_vente', 'detail_location',
        ]

    def create(self, validated_data):
        detail_vente_data = validated_data.pop('detail_vente', None)
        detail_location_data = validated_data.pop('detail_location', None)
        from apps.biens.models import BienImmobilier
        from apps.users.models import Utilisateur
        bien = BienImmobilier.objects.get(pk=validated_data.pop('bien_id'))
        client = Utilisateur.objects.get(pk=validated_data.pop('client_id'))
        contrat = Contrat.objects.create(
            bien=bien, client=client,
            proprietaire=bien.proprietaire,
            **validated_data
        )
        if detail_vente_data:
            ContratVente.objects.create(contrat=contrat, **detail_vente_data)
        if detail_location_data:
            ContratLocation.objects.create(contrat=contrat, **detail_location_data)
        return contrat
