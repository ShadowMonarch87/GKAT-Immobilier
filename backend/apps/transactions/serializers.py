from rest_framework import serializers
from .models import (
    PaiementClient, Commission, ReversementProprietaire,
    Facture, AchatPhoto, Abonnement,
)
from apps.users.serializers import UtilisateurListSerializer


class FactureSerializer(serializers.ModelSerializer):
    class Meta:
        model = Facture
        fields = ['id', 'numero', 'date_emission', 'montant_ht', 'tva', 'montant_ttc', 'intitule', 'fichier_pdf']
        read_only_fields = ['numero', 'date_emission', 'montant_ttc']


class CommissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Commission
        fields = ['id', 'taux', 'montant', 'date_prelevement', 'statut']
        read_only_fields = ['montant']


class ReversementSerializer(serializers.ModelSerializer):
    proprietaire = UtilisateurListSerializer(read_only=True)

    class Meta:
        model = ReversementProprietaire
        fields = [
            'id', 'proprietaire', 'montant_brut', 'montant_commission',
            'montant_net', 'date_reversement', 'statut', 'rib_destinataire',
        ]


class PaiementClientSerializer(serializers.ModelSerializer):
    facture = FactureSerializer(read_only=True)
    commission = CommissionSerializer(read_only=True)
    reversement = ReversementSerializer(read_only=True)
    client = UtilisateurListSerializer(read_only=True)

    class Meta:
        model = PaiementClient
        fields = [
            'id', 'reference', 'client', 'bien', 'montant',
            'date_transaction', 'statut', 'mode_paiement', 'type_paiement',
            'facture_generee', 'facture', 'commission', 'reversement',
        ]
        read_only_fields = ['reference', 'date_transaction', 'statut']


class PaiementCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaiementClient
        fields = ['bien', 'montant', 'mode_paiement', 'type_paiement']

    def create(self, validated_data):
        from django.conf import settings
        paiement = PaiementClient.objects.create(
            **validated_data,
            client=self.context['request'].user,
            statut='PAYEE',
        )
        # Calculer et créer la commission automatiquement
        taux = getattr(settings, 'COMMISSION_TAUX', 0.10)
        montant_commission = float(paiement.montant) * taux
        montant_net = float(paiement.montant) - montant_commission
        Commission.objects.create(
            paiement=paiement,
            taux=taux,
            montant=montant_commission,
            statut='CALCULEE',
        )
        # Créer le reversement propriétaire
        bien = paiement.bien
        if bien:
            rib = ''
            try:
                rib = bien.proprietaire.profil_proprietaire.rib
            except Exception:
                pass
            ReversementProprietaire.objects.create(
                paiement=paiement,
                proprietaire=bien.proprietaire,
                montant_brut=paiement.montant,
                montant_commission=montant_commission,
                montant_net=montant_net,
                rib_destinataire=rib,
                statut='PROGRAMME',
            )
        # Générer la facture
        Facture.objects.create(
            paiement=paiement,
            montant_ht=round(float(paiement.montant) / 1.20, 2),
            tva=20.0,
            montant_ttc=paiement.montant,
            intitule=f"Paiement {paiement.get_type_paiement_display()} — {bien.titre if bien else ''}",
        )
        paiement.facture_generee = True
        paiement.save()
        return paiement


class AchatPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = AchatPhoto
        fields = ['id', 'bien', 'date_achat', 'montant', 'nb_photos_debloquees', 'type_achat']
        read_only_fields = ['date_achat', 'montant', 'nb_photos_debloquees']


class AchatPhotoCreateSerializer(serializers.Serializer):
    bien_id = serializers.IntegerField()
    type_achat = serializers.ChoiceField(choices=['ACHAT_UNIQUE', 'PASS_MENSUEL', 'PASS_ANNUEL'])
    mode_paiement = serializers.ChoiceField(choices=[
        'CB', 'VIREMENT', 'CHEQUE', 'PAYPAL', 'APPLE_PAY', 'GOOGLE_PAY'
    ])

    def create(self, validated_data):
        from django.conf import settings as django_settings
        from apps.biens.models import BienImmobilier
        bien = BienImmobilier.objects.get(pk=validated_data['bien_id'])
        montant = django_settings.PRIX_DEBLOCAGE_PHOTOS
        user = self.context['request'].user
        achat, created = AchatPhoto.objects.get_or_create(
            client=user, bien=bien,
            defaults={
                'montant': montant,
                'nb_photos_debloquees': bien.photos.filter(est_premium=True).count(),
                'type_achat': validated_data['type_achat'],
            }
        )
        if not created:
            raise serializers.ValidationError({'detail': 'Vous avez déjà acheté les photos de ce bien.'})
        # Créer le paiement associé
        PaiementClient.objects.create(
            client=user, bien=bien,
            montant=montant,
            mode_paiement=validated_data['mode_paiement'],
            type_paiement='DEBLOCAGE_PHOTOS',
            statut='COMPLETEE',
            facture_generee=False,
        )
        return achat


class AbonnementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Abonnement
        fields = '__all__'
        read_only_fields = ['client', 'actif']
