from django.db import models
from django.conf import settings


class StatutBien(models.TextChoices):
    DISPONIBLE = 'DISPONIBLE', 'Disponible'
    SOUS_OFFRE = 'SOUS_OFFRE', 'Sous offre'
    VENDU      = 'VENDU',      'Vendu'
    LOUE       = 'LOUE',       'Loué'
    RESERVE    = 'RESERVE',    'Réservé'
    ARCHIVE    = 'ARCHIVE',    'Archivé'


class TypeBien(models.TextChoices):
    MAISON = 'MAISON', 'Maison'
    APPARTEMENT = 'APPARTEMENT', 'Appartement'
    TERRAIN = 'TERRAIN', 'Terrain'


class TypeMaison(models.TextChoices):
    INDIVIDUELLE = 'INDIVIDUELLE', 'Individuelle'
    MITOYENNE = 'MITOYENNE', 'Mitoyenne'
    FERMETTE = 'FERMETTE', 'Fermette'
    CHALET = 'CHALET', 'Chalet'
    VILLA = 'VILLA', 'Villa'
    MANOIR = 'MANOIR', 'Manoir'
    LONGERE = 'LONGERE', 'Longère'


class TypeAppartement(models.TextChoices):
    STUDIO = 'STUDIO', 'Studio'
    T1 = 'T1', 'T1'
    T2 = 'T2', 'T2'
    T3 = 'T3', 'T3'
    T4 = 'T4', 'T4'
    T5_PLUS = 'T5_PLUS', 'T5+'
    DUPLEX = 'DUPLEX', 'Duplex'
    TRIPLEX = 'TRIPLEX', 'Triplex'
    LOFT = 'LOFT', 'Loft'


class TypeTerrain(models.TextChoices):
    URBAIN = 'URBAIN', 'Urbain'
    AGRICOLE = 'AGRICOLE', 'Agricole'
    INDUSTRIEL = 'INDUSTRIEL', 'Industriel'
    COMMERCIAL = 'COMMERCIAL', 'Commercial'
    NATUREL = 'NATUREL', 'Naturel'
    A_BATIR = 'A_BATIR', 'À bâtir'


class TypeTransaction(models.TextChoices):
    VENTE = 'VENTE', 'Vente'
    LOCATION = 'LOCATION', 'Location'
    VENTE_ET_LOCATION = 'VENTE_ET_LOCATION', 'Vente & Location'


class BienImmobilier(models.Model):
    proprietaire = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='biens',
    )
    agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='biens_geres',
    )
    type_bien = models.CharField(max_length=20, choices=TypeBien.choices)
    type_transaction = models.CharField(max_length=20, choices=TypeTransaction.choices, default=TypeTransaction.VENTE)

    titre = models.CharField(max_length=200)
    description = models.TextField()
    prix = models.DecimalField(max_digits=12, decimal_places=2)
    surface = models.FloatField(help_text='Surface en m²')
    adresse = models.CharField(max_length=255)
    ville = models.CharField(max_length=100)
    nombre_pieces = models.IntegerField(default=1)
    nombre_sdb    = models.IntegerField(default=1, verbose_name='Salles de bain')
    quartier      = models.CharField(max_length=200, blank=True, verbose_name='Quartier')
    kuula_url     = models.URLField(max_length=500, blank=True, verbose_name='URL Kuula 360°',
                                    help_text='URL embed Kuula (ex: https://kuula.co/share/...)')
    latitude      = models.DecimalField(max_digits=22, decimal_places=16, null=True, blank=True,
                                        verbose_name='Latitude GPS')
    longitude     = models.DecimalField(max_digits=22, decimal_places=16, null=True, blank=True,
                                        verbose_name='Longitude GPS')
    nb_vues   = models.PositiveIntegerField(default=0, verbose_name='Nombre de vues')
    prix_nuit = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text='Prix par nuit (location)', blank=True)

    statut = models.CharField(max_length=30, choices=StatutBien.choices, default=StatutBien.DISPONIBLE)
    date_publication = models.DateField(auto_now_add=True)

    nb_photos_gratuites = models.IntegerField(default=3)
    prix_deblocage_photos = models.DecimalField(max_digits=6, decimal_places=2, default=9.99)

    class Meta:
        app_label = 'biens'
        verbose_name = 'Bien Immobilier'
        verbose_name_plural = 'Biens Immobiliers'
        ordering = ['-date_publication']

    def __str__(self):
        return f"{self.titre} - {self.ville}"

    def get_photos_gratuites(self):
        return self.photos.filter(est_premium=False)[:self.nb_photos_gratuites]

    def get_photos_premium(self):
        return self.photos.filter(est_premium=True)

    def photo_principale(self):
        return self.photos.first()


class PhotoBien(models.Model):
    bien = models.ForeignKey(BienImmobilier, on_delete=models.CASCADE, related_name='photos')
    image = models.ImageField(upload_to='biens/photos/')
    est_premium = models.BooleanField(default=False)
    ordre = models.IntegerField(default=0)
    legende = models.CharField(max_length=200, blank=True)

    class Meta:
        app_label = 'biens'
        ordering = ['ordre']
        verbose_name = 'Photo'

    def __str__(self):
        return f"Photo {self.ordre} - {self.bien.titre}"


class DetailMaison(models.Model):
    bien = models.OneToOneField(BienImmobilier, on_delete=models.CASCADE, related_name='detail_maison')
    nombre_etages = models.IntegerField(default=1)
    surface_jardin = models.FloatField(default=0)
    presence_garage = models.BooleanField(default=False)
    presence_piscine = models.BooleanField(default=False)
    type_maison = models.CharField(max_length=20, choices=TypeMaison.choices, default=TypeMaison.INDIVIDUELLE)

    class Meta:
        app_label = 'biens'
        verbose_name = 'Détail Maison'


class DetailAppartement(models.Model):
    bien = models.OneToOneField(BienImmobilier, on_delete=models.CASCADE, related_name='detail_appartement')
    etage = models.IntegerField(default=0)
    presence_ascenseur = models.BooleanField(default=False)
    numero_porte = models.CharField(max_length=10, blank=True)
    charges_copro = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    type_appartement = models.CharField(max_length=20, choices=TypeAppartement.choices, default=TypeAppartement.T2)

    class Meta:
        app_label = 'biens'
        verbose_name = 'Détail Appartement'


class DetailTerrain(models.Model):
    bien = models.OneToOneField(BienImmobilier, on_delete=models.CASCADE, related_name='detail_terrain')
    constructible = models.BooleanField(default=False)
    type_terrain = models.CharField(max_length=20, choices=TypeTerrain.choices, default=TypeTerrain.URBAIN)
    superficie = models.FloatField(default=0)
    viabilise = models.BooleanField(default=False)

    class Meta:
        app_label = 'biens'
        verbose_name = 'Détail Terrain'


class Favori(models.Model):
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='favoris'
    )
    bien = models.ForeignKey(BienImmobilier, on_delete=models.CASCADE, related_name='favoris')
    date_ajout = models.DateTimeField(auto_now_add=True)

    class Meta:
        app_label = 'biens'
        unique_together = ('client', 'bien')
        verbose_name = 'Favori'

    def __str__(self):
        return f"{self.client} ❤ {self.bien}"


class Recherche(models.Model):
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='recherches'
    )
    type_bien = models.CharField(max_length=20, choices=TypeBien.choices, blank=True)
    type_transaction = models.CharField(max_length=20, choices=TypeTransaction.choices, blank=True)
    prix_min = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    prix_max = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    surface_min = models.FloatField(null=True, blank=True)
    ville = models.CharField(max_length=100, blank=True)
    date_recherche = models.DateTimeField(auto_now_add=True)
    sauvegardee = models.BooleanField(default=False)
    nom = models.CharField(max_length=100, blank=True)

    class Meta:
        app_label = 'biens'
        verbose_name = 'Recherche'
        ordering = ['-date_recherche']

    def __str__(self):
        return f"Recherche {self.client} - {self.date_recherche.strftime('%d/%m/%Y')}"
