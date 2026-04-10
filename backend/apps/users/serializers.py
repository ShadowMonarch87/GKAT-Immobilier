from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import (
    Utilisateur, ProfilProprietaire, ProfilClient,
    ProfilAdmin, ProfilAgent, Role, StatutCompte, TypeClient
)


# ── Profils ──────────────────────────────────────────────────────────────────

class ProfilProprietaireSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfilProprietaire
        fields = ['rib', 'pieces_identite', 'statut_verification']
        read_only_fields = ['statut_verification']


class ProfilClientSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfilClient
        fields = ['type_client', 'documents_verification']


class ProfilAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfilAdmin
        fields = ['matricule', 'niveau_acces']


class ProfilAgentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfilAgent
        fields = ['matricule', 'commission_personnelle', 'secteurs']


# ── Utilisateur ───────────────────────────────────────────────────────────────

class UtilisateurSerializer(serializers.ModelSerializer):
    profil_proprietaire = ProfilProprietaireSerializer(read_only=True)
    profil_client = ProfilClientSerializer(read_only=True)
    profil_admin = ProfilAdminSerializer(read_only=True)
    profil_agent = ProfilAgentSerializer(read_only=True)

    class Meta:
        model = Utilisateur
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'telephone', 'date_inscription', 'role', 'statut_compte',
            'profil_proprietaire', 'profil_client', 'profil_admin', 'profil_agent',
        ]
        read_only_fields = ['date_inscription', 'statut_compte']


class UtilisateurListSerializer(serializers.ModelSerializer):
    """Version légère pour les listes."""
    class Meta:
        model = Utilisateur
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role', 'statut_compte']


# ── Inscription ───────────────────────────────────────────────────────────────

class InscriptionSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True, label='Confirmer le mot de passe')
    role = serializers.ChoiceField(choices=[
        (Role.CLIENT, 'Client'),
        (Role.CLIENT_ACHETEUR, 'Client Acheteur'),   # rétrocompat
        (Role.CLIENT_LOCATAIRE, 'Client Locataire'), # rétrocompat
        (Role.PROPRIETAIRE, 'Propriétaire'),
    ], default=Role.CLIENT)

    class Meta:
        model = Utilisateur
        fields = [
            'username', 'email', 'first_name', 'last_name',
            'telephone', 'role', 'password', 'password2',
        ]

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password2'):
            raise serializers.ValidationError({'password': 'Les mots de passe ne correspondent pas.'})
        return attrs

    def create(self, validated_data):
        role = validated_data.get('role', Role.CLIENT_ACHETEUR)
        user = Utilisateur.objects.create_user(
            **validated_data,
            statut_compte=StatutCompte.ACTIF,
        )
        # Créer le profil métier
        if role == Role.PROPRIETAIRE:
            ProfilProprietaire.objects.create(utilisateur=user)
        elif role in (Role.CLIENT, Role.CLIENT_ACHETEUR, Role.CLIENT_LOCATAIRE):
            type_client = TypeClient.LOCATAIRE if role == Role.CLIENT_LOCATAIRE else TypeClient.ACHETEUR
            ProfilClient.objects.create(utilisateur=user, type_client=type_client)
        return user


# ── Modification profil ───────────────────────────────────────────────────────

class ModifierProfilSerializer(serializers.ModelSerializer):
    class Meta:
        model = Utilisateur
        fields = ['first_name', 'last_name', 'email', 'telephone']


class ChangerMotDePasseSerializer(serializers.Serializer):
    ancien_mot_de_passe = serializers.CharField(write_only=True)
    nouveau_mot_de_passe = serializers.CharField(write_only=True, validators=[validate_password])
    nouveau_mot_de_passe2 = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs['nouveau_mot_de_passe'] != attrs['nouveau_mot_de_passe2']:
            raise serializers.ValidationError({'nouveau_mot_de_passe': 'Les mots de passe ne correspondent pas.'})
        return attrs

    def validate_ancien_mot_de_passe(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Mot de passe actuel incorrect.')
        return value

    def save(self):
        user = self.context['request'].user
        user.set_password(self.validated_data['nouveau_mot_de_passe'])
        user.save()
        return user
