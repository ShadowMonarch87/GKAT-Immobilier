from rest_framework import serializers
from .models import (
    BienImmobilier, PhotoBien,
    DetailMaison, DetailAppartement, DetailTerrain,
    Favori, Recherche, StatutBien,
)
from apps.users.serializers import UtilisateurListSerializer


# ── Photos ────────────────────────────────────────────────────────────────────

class PhotoBienSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = PhotoBien
        fields = ['id', 'image', 'image_url', 'est_premium', 'ordre', 'legende']
        extra_kwargs = {'image': {'write_only': True}}

    def get_image_url(self, obj):
        if obj.image:
            return obj.image.url  # URL relative /media/... proxifiée par Vite
        return None


# ── Détails spécifiques ───────────────────────────────────────────────────────

class DetailMaisonSerializer(serializers.ModelSerializer):
    class Meta:
        model = DetailMaison
        exclude = ['id', 'bien']


class DetailAppartementSerializer(serializers.ModelSerializer):
    class Meta:
        model = DetailAppartement
        exclude = ['id', 'bien']


class DetailTerrainSerializer(serializers.ModelSerializer):
    class Meta:
        model = DetailTerrain
        exclude = ['id', 'bien']


# ── Bien immobilier ───────────────────────────────────────────────────────────

class BienImmobilierListSerializer(serializers.ModelSerializer):
    """Serializer léger pour les listes (performance)."""
    photo_principale = serializers.SerializerMethodField()
    proprietaire_nom = serializers.SerializerMethodField()

    class Meta:
        model = BienImmobilier
        fields = [
            'id', 'type_bien', 'type_transaction', 'titre',
            'prix', 'surface', 'ville', 'quartier', 'nombre_pieces', 'nombre_sdb',
            'statut', 'date_publication', 'photo_principale', 'proprietaire_nom',
            'kuula_url', 'latitude', 'longitude',
        ]

    def get_photo_principale(self, obj):
        photo = obj.photos.filter(est_premium=False).first()
        if photo and photo.image:
            return photo.image.url  # URL relative /media/... proxifiée par Vite
        return None

    def get_proprietaire_nom(self, obj):
        return obj.proprietaire.get_full_name() or obj.proprietaire.username


class BienImmobilierDetailSerializer(serializers.ModelSerializer):
    """Serializer complet pour le détail d'un bien."""
    proprietaire = UtilisateurListSerializer(read_only=True)
    agent = UtilisateurListSerializer(read_only=True)
    photos_gratuites = serializers.SerializerMethodField()
    photos_premium = serializers.SerializerMethodField()
    detail_maison = DetailMaisonSerializer(read_only=True)
    detail_appartement = DetailAppartementSerializer(read_only=True)
    detail_terrain = DetailTerrainSerializer(read_only=True)
    est_favori = serializers.SerializerMethodField()
    a_achete_photos = serializers.SerializerMethodField()
    note_moyenne = serializers.SerializerMethodField()
    nb_avis = serializers.SerializerMethodField()
    visite_virtuelle_disponible = serializers.SerializerMethodField()

    class Meta:
        model = BienImmobilier
        fields = [
            'id', 'type_bien', 'type_transaction', 'titre', 'description',
            'prix', 'surface', 'adresse', 'ville', 'quartier', 'nombre_pieces', 'nombre_sdb', 'kuula_url', 'latitude', 'longitude',
            'statut', 'date_publication',
            'nb_photos_gratuites', 'prix_deblocage_photos',
            'proprietaire', 'agent',
            'photos_gratuites', 'photos_premium',
            'detail_maison', 'detail_appartement', 'detail_terrain',
            'est_favori', 'a_achete_photos',
            'note_moyenne', 'nb_avis', 'visite_virtuelle_disponible',
        ]

    def get_photos_gratuites(self, obj):
        qs = obj.photos.filter(est_premium=False)[:obj.nb_photos_gratuites]
        return PhotoBienSerializer(qs, many=True, context=self.context).data

    def get_photos_premium(self, obj):
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        qs = obj.photos.filter(est_premium=True)
        # Vérifier si l'utilisateur a acheté les photos
        if user:
            from apps.transactions.models import AchatPhoto
            if AchatPhoto.objects.filter(client=user, bien=obj).exists():
                return PhotoBienSerializer(qs, many=True, context=self.context).data
        # Sinon, retourner seulement le nombre (pas les URLs)
        return {'count': qs.count(), 'locked': True, 'prix': str(obj.prix_deblocage_photos)}

    def get_est_favori(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Favori.objects.filter(client=request.user, bien=obj).exists()
        return False

    def get_note_moyenne(self, obj):
        from django.db.models import Avg
        result = obj.avis.filter(statut='PUBLIE').aggregate(moy=Avg('note'))
        moy = result['moy']
        return round(moy, 1) if moy else None

    def get_nb_avis(self, obj):
        return obj.avis.filter(statut='PUBLIE').count()

    def get_visite_virtuelle_disponible(self, obj):
        try:
            vv = obj.visite_virtuelle
            return {'disponible': vv.actif, 'prix': str(vv.prix_acces)}
        except Exception:
            return {'disponible': False, 'prix': None}

    def get_a_achete_photos(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            from apps.transactions.models import AchatPhoto
            return AchatPhoto.objects.filter(client=request.user, bien=obj).exists()
        return False


class BienImmobilierCreateSerializer(serializers.ModelSerializer):
    """Serializer pour créer/modifier un bien avec ses détails."""
    detail_maison = DetailMaisonSerializer(required=False)
    detail_appartement = DetailAppartementSerializer(required=False)
    detail_terrain = DetailTerrainSerializer(required=False)

    class Meta:
        model = BienImmobilier
        fields = [
            'id',
            'type_bien', 'type_transaction', 'titre', 'description',
            'prix', 'surface', 'adresse', 'ville', 'quartier', 'nombre_pieces', 'nombre_sdb',
            'kuula_url', 'latitude', 'longitude', 'statut',
            'detail_maison', 'detail_appartement', 'detail_terrain',
        ]
        read_only_fields = ['id']

    def validate(self, attrs):
        type_bien = attrs.get('type_bien')
        if type_bien == 'MAISON' and 'detail_maison' not in attrs:
            raise serializers.ValidationError({'detail_maison': 'Requis pour une maison.'})
        if type_bien == 'APPARTEMENT' and 'detail_appartement' not in attrs:
            raise serializers.ValidationError({'detail_appartement': 'Requis pour un appartement.'})
        if type_bien == 'TERRAIN' and 'detail_terrain' not in attrs:
            raise serializers.ValidationError({'detail_terrain': 'Requis pour un terrain.'})
        return attrs

    def create(self, validated_data):
        detail_maison_data = validated_data.pop('detail_maison', None)
        detail_appart_data = validated_data.pop('detail_appartement', None)
        detail_terrain_data = validated_data.pop('detail_terrain', None)

        bien = BienImmobilier.objects.create(**validated_data)

        if detail_maison_data:
            DetailMaison.objects.create(bien=bien, **detail_maison_data)
        if detail_appart_data:
            DetailAppartement.objects.create(bien=bien, **detail_appart_data)
        if detail_terrain_data:
            DetailTerrain.objects.create(bien=bien, **detail_terrain_data)

        return bien

    def update(self, instance, validated_data):
        detail_maison_data = validated_data.pop('detail_maison', None)
        detail_appart_data = validated_data.pop('detail_appartement', None)
        detail_terrain_data = validated_data.pop('detail_terrain', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if detail_maison_data:
            DetailMaison.objects.update_or_create(bien=instance, defaults=detail_maison_data)
        if detail_appart_data:
            DetailAppartement.objects.update_or_create(bien=instance, defaults=detail_appart_data)
        if detail_terrain_data:
            DetailTerrain.objects.update_or_create(bien=instance, defaults=detail_terrain_data)

        return instance


# ── Favori ────────────────────────────────────────────────────────────────────

class FavoriSerializer(serializers.ModelSerializer):
    bien = BienImmobilierListSerializer(read_only=True)

    class Meta:
        model = Favori
        fields = ['id', 'bien', 'date_ajout']
        read_only_fields = ['date_ajout']


# ── Recherche sauvegardée ─────────────────────────────────────────────────────

class RechercheSerializer(serializers.ModelSerializer):
    class Meta:
        model = Recherche
        fields = [
            'id', 'type_bien', 'type_transaction', 'prix_min', 'prix_max',
            'surface_min', 'ville', 'date_recherche', 'sauvegardee', 'nom',
        ]
        read_only_fields = ['date_recherche']


# ── Upload photo ──────────────────────────────────────────────────────────────

class PhotoUploadSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = PhotoBien
        fields = ['id', 'image', 'image_url', 'est_premium', 'ordre', 'legende']
        extra_kwargs = {'image': {'write_only': False}}

    def get_image_url(self, obj):
        if obj.image:
            return obj.image.url
        return None
