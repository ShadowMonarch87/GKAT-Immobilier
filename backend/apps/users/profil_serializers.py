from rest_framework import serializers
from .models import Utilisateur, ProfilEtendu


# ── Profil public (visible par tous) ─────────────────────────────────────────

class ProfilPublicSerializer(serializers.ModelSerializer):
    """
    Vue publique d'un profil.
    Masque email et téléphone selon les préférences de confidentialité.
    """
    full_name = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    email_public = serializers.SerializerMethodField()
    telephone_public = serializers.SerializerMethodField()
    stats = serializers.SerializerMethodField()
    reseaux_sociaux = serializers.SerializerMethodField()

    class Meta:
        model = ProfilEtendu
        fields = [
            'full_name', 'avatar_url', 'biographie', 'ville', 'pays',
            'site_web', 'langues', 'email_public', 'telephone_public',
            'reseaux_sociaux', 'stats', 'date_creation',
        ]

    def get_full_name(self, obj):
        return obj.utilisateur.get_full_name() or obj.utilisateur.username

    def get_avatar_url(self, obj):
        request = self.context.get('request')
        if obj.avatar and request:
            return request.build_absolute_uri(obj.avatar.url)
        return None

    def get_email_public(self, obj):
        if obj.afficher_email:
            return obj.utilisateur.email
        return None

    def get_telephone_public(self, obj):
        if obj.afficher_telephone:
            return obj.utilisateur.telephone
        return None

    def get_stats(self, obj):
        return obj.stats

    def get_reseaux_sociaux(self, obj):
        result = {}
        if obj.linkedin:
            result['linkedin'] = obj.linkedin
        if obj.instagram:
            result['instagram'] = obj.instagram
        if obj.facebook:
            result['facebook'] = obj.facebook
        return result


# ── Profil privé (utilisateur connecté — vue complète) ───────────────────────

class MonProfilEtenduSerializer(serializers.ModelSerializer):
    """Profil complet pour l'utilisateur connecté (lecture)."""
    utilisateur_id = serializers.IntegerField(source='utilisateur.id', read_only=True)
    username = serializers.CharField(source='utilisateur.username', read_only=True)
    email = serializers.EmailField(source='utilisateur.email', read_only=True)
    first_name = serializers.CharField(source='utilisateur.first_name', read_only=True)
    last_name = serializers.CharField(source='utilisateur.last_name', read_only=True)
    telephone = serializers.CharField(source='utilisateur.telephone', read_only=True)
    role = serializers.CharField(source='utilisateur.role', read_only=True)
    statut_compte = serializers.CharField(source='utilisateur.statut_compte', read_only=True)
    deux_facteurs_actif = serializers.BooleanField(source='utilisateur.deux_facteurs_actif', read_only=True)
    avatar_url = serializers.SerializerMethodField()
    stats = serializers.SerializerMethodField()

    class Meta:
        model = ProfilEtendu
        fields = [
            # Infos compte
            'utilisateur_id', 'username', 'email', 'first_name', 'last_name',
            'telephone', 'role', 'statut_compte', 'deux_facteurs_actif',
            # Profil public
            'avatar', 'avatar_url', 'biographie', 'ville', 'pays', 'site_web', 'langues',
            # Réseaux sociaux
            'linkedin', 'instagram', 'facebook',
            # Confidentialité
            'visibilite_profil', 'afficher_telephone', 'afficher_email',
            # Stats
            'stats',
            'date_creation', 'date_modification',
        ]
        read_only_fields = [
            'utilisateur_id', 'username', 'email', 'role', 'statut_compte',
            'deux_facteurs_actif', 'date_creation', 'date_modification',
        ]
        extra_kwargs = {'avatar': {'write_only': True, 'required': False}}

    def get_avatar_url(self, obj):
        request = self.context.get('request')
        if obj.avatar and request:
            return request.build_absolute_uri(obj.avatar.url)
        return None

    def get_stats(self, obj):
        return obj.stats


# ── Modifier le profil étendu ─────────────────────────────────────────────────

class ModifierProfilEtenduSerializer(serializers.ModelSerializer):
    """Mise à jour du profil étendu (PATCH partiel supporté)."""

    class Meta:
        model = ProfilEtendu
        fields = [
            'avatar', 'biographie', 'ville', 'pays', 'site_web', 'langues',
            'linkedin', 'instagram', 'facebook',
            'visibilite_profil', 'afficher_telephone', 'afficher_email',
        ]

    def validate_biographie(self, value):
        if len(value) > 600:
            raise serializers.ValidationError('La biographie ne peut pas dépasser 600 caractères.')
        return value


# ── Modifier les infos de base (nom, email, téléphone) ───────────────────────

class ModifierInfosBaseSerializer(serializers.ModelSerializer):
    """Modifier first_name, last_name, email, telephone sur Utilisateur."""

    class Meta:
        model = Utilisateur
        fields = ['first_name', 'last_name', 'email', 'telephone']

    def validate_email(self, value):
        user = self.instance
        if Utilisateur.objects.exclude(pk=user.pk).filter(email=value).exists():
            raise serializers.ValidationError('Cet email est déjà utilisé par un autre compte.')
        return value


# ── Profil mini (pour les cartes) ─────────────────────────────────────────────

class ProfilMiniSerializer(serializers.ModelSerializer):
    """Version ultra-légère pour les cartes de bien, avis, etc."""
    full_name = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    role = serializers.CharField(source='utilisateur.role')

    class Meta:
        model = ProfilEtendu
        fields = ['full_name', 'avatar_url', 'role', 'ville']

    def get_full_name(self, obj):
        return obj.utilisateur.get_full_name() or obj.utilisateur.username

    def get_avatar_url(self, obj):
        request = self.context.get('request')
        if obj.avatar and request:
            return request.build_absolute_uri(obj.avatar.url)
        return None
