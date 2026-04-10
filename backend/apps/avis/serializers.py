from rest_framework import serializers
from django.utils import timezone

from .models import AvisBien, SignalementAvis, UtiliteAvis
from apps.visites.models import Visite, StatutVisite


# ── Helpers ───────────────────────────────────────────────────────────────────

TYPES_PAIEMENT_ELIGIBLES = ('LOYER', 'ACOMPTE_VENTE', 'SOLDE_VENTE')


def _check_eligibilite(user, bien):
    """
    Vérifie si l'utilisateur peut laisser un avis sur ce bien.
    Retourne (eligible: bool, source: str, date_str: str|None)
    Sources possibles : 'visite', 'paiement', None
    """
    # 1. Visite physique effectuée
    visite = Visite.objects.filter(
        client=user, bien=bien, statut=StatutVisite.EFFECTUEE,
    ).first()
    if visite:
        return True, 'visite', visite.date_visite.strftime('%d/%m/%Y')

    # 2. Paiement complété (LOYER, ACOMPTE_VENTE, SOLDE_VENTE)
    from apps.transactions.models import PaiementClient, StatutTransaction
    paiement = PaiementClient.objects.filter(
        client=user,
        bien=bien,
        type_paiement__in=TYPES_PAIEMENT_ELIGIBLES,
        statut__in=[StatutTransaction.PAYEE, StatutTransaction.COMPLETEE, StatutTransaction.VERIFIEE],
    ).order_by('-date_transaction').first()
    if paiement:
        return True, 'paiement', paiement.date_transaction.strftime('%d/%m/%Y')

    return False, None, None


# Compatibilité avec views.py qui importe _get_visite_effectuee
def _get_visite_effectuee(user, bien):
    visite = Visite.objects.filter(
        client=user, bien=bien, statut=StatutVisite.EFFECTUEE,
    ).first()
    return visite


# ── Auteur mini ───────────────────────────────────────────────────────────────

class AuteurMiniSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    full_name = serializers.SerializerMethodField()
    username = serializers.CharField()
    avatar_url = serializers.SerializerMethodField()
    role = serializers.CharField()

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_avatar_url(self, obj):
        request = self.context.get('request')
        try:
            if obj.profil_etendu.avatar and request:
                return request.build_absolute_uri(obj.profil_etendu.avatar.url)
        except Exception:
            pass
        return None


# ── Avis lecture ─────────────────────────────────────────────────────────────

class AvisBienSerializer(serializers.ModelSerializer):
    auteur = AuteurMiniSerializer(read_only=True)
    etoiles = serializers.SerializerMethodField()
    a_vote_utile = serializers.SerializerMethodField()
    peut_modifier = serializers.SerializerMethodField()
    visite_date = serializers.SerializerMethodField()

    class Meta:
        model = AvisBien
        fields = [
            'id', 'bien', 'auteur', 'note', 'etoiles', 'titre', 'commentaire',
            'statut', 'reponse_proprietaire', 'date_reponse',
            'nb_utile', 'a_vote_utile', 'peut_modifier',
            'visite_date', 'date_creation', 'date_modification',
        ]
        read_only_fields = [
            'auteur', 'statut', 'nb_utile',
            'date_creation', 'date_modification',
            'reponse_proprietaire', 'date_reponse',
        ]

    def get_etoiles(self, obj):
        return '★' * obj.note + '☆' * (5 - obj.note)

    def get_a_vote_utile(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return UtiliteAvis.objects.filter(avis=obj, utilisateur=request.user).exists()
        return False

    def get_peut_modifier(self, obj):
        request = self.context.get('request')
        return bool(request and request.user.is_authenticated and obj.auteur == request.user)

    def get_visite_date(self, obj):
        """Affiche la date de la visite ou du paiement (badge de vérification)."""
        try:
            if obj.visite:
                return obj.visite.date_visite.strftime('%d/%m/%Y')
            if obj.paiement:
                return obj.paiement.date_transaction.strftime('%d/%m/%Y')
        except Exception:
            pass
        return None


# ── Avis création ─────────────────────────────────────────────────────────────

class AvisCreateSerializer(serializers.ModelSerializer):
    """
    Crée un avis. L'utilisateur doit avoir :
    - une visite EFFECTUEE sur ce bien, OU
    - un paiement PAYEE/COMPLETEE de type LOYER/ACOMPTE_VENTE/SOLDE_VENTE
    Le champ `bien` est injecté depuis l'URL — inutile de le passer dans le body.
    """

    class Meta:
        model = AvisBien
        fields = ['note', 'titre', 'commentaire']

    def validate_note(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('La note doit être comprise entre 1 et 5.')
        return value

    def validate(self, attrs):
        user = self.context['request'].user
        bien = self.context['bien']

        # ── Vérification éligibilité ──────────────────────────────────────────
        eligible, source, date_str = _check_eligibilite(user, bien)
        if not eligible:
            raise serializers.ValidationError({
                'non_autorise': (
                    'Vous ne pouvez laisser un avis que si vous avez effectué une visite '
                    'ou réalisé un paiement validé pour ce bien.'
                )
            })

        # ── Déjà un avis ? ────────────────────────────────────────────────────
        if AvisBien.objects.filter(bien=bien, auteur=user).exists():
            raise serializers.ValidationError({
                'detail': 'Vous avez déjà laissé un avis pour ce bien.'
            })

        # Stocker la source pour create()
        self._source = source
        self._date_str = date_str
        return attrs

    def create(self, validated_data):
        user = self.context['request'].user
        bien = self.context['bien']

        visite = None
        paiement = None

        if self._source == 'visite':
            visite = Visite.objects.filter(
                client=user, bien=bien, statut=StatutVisite.EFFECTUEE,
            ).first()
        elif self._source == 'paiement':
            from apps.transactions.models import PaiementClient, StatutTransaction
            paiement = PaiementClient.objects.filter(
                client=user,
                bien=bien,
                type_paiement__in=TYPES_PAIEMENT_ELIGIBLES,
                statut__in=[StatutTransaction.PAYEE, StatutTransaction.COMPLETEE, StatutTransaction.VERIFIEE],
            ).order_by('-date_transaction').first()

        return AvisBien.objects.create(
            auteur=user,
            bien=bien,
            visite=visite,
            paiement=paiement,
            **validated_data,
        )


# ── Avis modification ─────────────────────────────────────────────────────────

class AvisUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = AvisBien
        fields = ['note', 'titre', 'commentaire']

    def validate_note(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('La note doit être entre 1 et 5.')
        return value


# ── Réponse propriétaire ─────────────────────────────────────────────────────

class ReponseProprietaireSerializer(serializers.Serializer):
    reponse = serializers.CharField(min_length=10, max_length=1000)

    def save(self, avis):
        avis.reponse_proprietaire = self.validated_data['reponse']
        avis.date_reponse = timezone.now()
        avis.save(update_fields=['reponse_proprietaire', 'date_reponse'])
        return avis


# ── Signalement ───────────────────────────────────────────────────────────────

class SignalementSerializer(serializers.ModelSerializer):
    class Meta:
        model = SignalementAvis
        fields = ['id', 'motif', 'detail']

    def validate(self, attrs):
        avis = self.context['avis']
        user = self.context['request'].user
        if SignalementAvis.objects.filter(avis=avis, signale_par=user).exists():
            raise serializers.ValidationError('Vous avez déjà signalé cet avis.')
        return attrs

    def create(self, validated_data):
        return SignalementAvis.objects.create(
            avis=self.context['avis'],
            signale_par=self.context['request'].user,
            **validated_data,
        )


# ── Éligibilité à laisser un avis ────────────────────────────────────────────

class EligibiliteAvisSerializer(serializers.Serializer):
    peut_laisser_avis = serializers.BooleanField()
    a_deja_un_avis = serializers.BooleanField()
    raison = serializers.CharField(allow_blank=True)
    visite_effectuee_le = serializers.CharField(allow_null=True)
    source = serializers.CharField(allow_null=True)
