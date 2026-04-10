from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator


class AvisBien(models.Model):
    """
    Avis et notation d'un bien.

    Règle métier : seul un utilisateur ayant une visite avec
    statut='EFFECTUEE' sur ce bien peut laisser un avis.
    Un seul avis par utilisateur/bien.
    """
    STATUT_CHOICES = [
        ('PUBLIE',     'Publié'),
        ('EN_ATTENTE', 'En attente de modération'),
        ('MASQUE',     'Masqué par admin'),
        ('SIGNALE',    'Signalé'),
    ]

    bien = models.ForeignKey(
        'biens.BienImmobilier',
        on_delete=models.CASCADE,
        related_name='avis',
    )
    auteur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='avis_donnes',
    )
    # Visite liée — optionnelle (peut être remplacée par un paiement)
    visite = models.OneToOneField(
        'visites.Visite',
        on_delete=models.PROTECT,
        related_name='avis',
        null=True, blank=True,
        help_text='Visite effectuée sur ce bien (statut=EFFECTUEE)',
    )
    # Paiement lié — optionnel (LOYER, ACOMPTE_VENTE, SOLDE_VENTE)
    paiement = models.ForeignKey(
        'transactions.PaiementClient',
        on_delete=models.SET_NULL,
        related_name='avis',
        null=True, blank=True,
        help_text='Paiement validé pour ce bien (source alternative à la visite)',
    )
    note = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        verbose_name='Note (1–5 étoiles)',
    )
    titre = models.CharField(max_length=120, blank=True)
    commentaire = models.TextField()
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES, default='PUBLIE'
    )

    # Réponse du propriétaire
    reponse_proprietaire = models.TextField(blank=True)
    date_reponse = models.DateTimeField(null=True, blank=True)

    # "Utile" (likes)
    nb_utile = models.PositiveIntegerField(default=0)

    date_creation = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True)

    class Meta:
        app_label = 'avis'
        verbose_name = 'Avis'
        verbose_name_plural = 'Avis'
        unique_together = ('bien', 'auteur')   # 1 avis par user/bien
        ordering = ['-date_creation']

    def __str__(self):
        return f"{self.auteur} → {self.bien.titre} ({self.note}★)"


class UtiliteAvis(models.Model):
    """Vote 'utile' sur un avis — 1 vote max par utilisateur/avis."""
    avis = models.ForeignKey(
        AvisBien, on_delete=models.CASCADE, related_name='votes_utilite'
    )
    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE
    )
    date_vote = models.DateTimeField(auto_now_add=True)

    class Meta:
        app_label = 'avis'
        unique_together = ('avis', 'utilisateur')
        verbose_name = 'Vote utilité'


class SignalementAvis(models.Model):
    """Signalement d'un avis inapproprié."""
    MOTIFS = [
        ('SPAM',       'Spam / Contenu publicitaire'),
        ('HORS_SUJET', 'Hors sujet'),
        ('INJURIEUX',  'Propos injurieux'),
        ('FAUX',       'Informations fausses'),
        ('AUTRE',      'Autre'),
    ]
    avis = models.ForeignKey(
        AvisBien, on_delete=models.CASCADE, related_name='signalements'
    )
    signale_par = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE
    )
    motif = models.CharField(max_length=20, choices=MOTIFS)
    detail = models.TextField(blank=True)
    date_signalement = models.DateTimeField(auto_now_add=True)
    traite = models.BooleanField(default=False)

    class Meta:
        app_label = 'avis'
        unique_together = ('avis', 'signale_par')
        verbose_name = 'Signalement'
