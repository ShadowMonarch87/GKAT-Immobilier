from django.db import models
from django.conf import settings
from apps.biens.models import BienImmobilier


class StatutContrat(models.TextChoices):
    BROUILLON = 'BROUILLON', 'Brouillon'
    EN_ATTENTE_SIGNATURE_CLIENT = 'EN_ATTENTE_SIGNATURE_CLIENT', 'En attente signature client'
    EN_ATTENTE_SIGNATURE_PROPRIETAIRE = 'EN_ATTENTE_SIGNATURE_PROPRIETAIRE', 'En attente signature propriétaire'
    SIGNE = 'SIGNE', 'Signé'
    ANNULE = 'ANNULE', 'Annulé'
    RESILIE = 'RESILIE', 'Résilié'


class TypeVente(models.TextChoices):
    PARTICULIER = 'PARTICULIER', 'Particulier'
    PROFESSIONNEL = 'PROFESSIONNEL', 'Professionnel'
    VIAGER = 'VIAGER', 'Viager'
    AUX_ENCHERES = 'AUX_ENCHERES', 'Aux enchères'
    VEFA = 'VEFA', 'VEFA'


class TypeLocation(models.TextChoices):
    VIDE = 'VIDE', 'Vide'
    MEUBLE = 'MEUBLE', 'Meublé'
    SAISONNIERE = 'SAISONNIERE', 'Saisonnière'
    PROFESSIONNELLE = 'PROFESSIONNELLE', 'Professionnelle'


class Contrat(models.Model):
    bien = models.ForeignKey(BienImmobilier, on_delete=models.PROTECT, related_name='contrats')
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name='contrats_client'
    )
    proprietaire = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name='contrats_proprietaire'
    )
    agent = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='contrats_agent'
    )
    admin_validateur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='contrats_valides'
    )

    type_contrat = models.CharField(max_length=10, choices=[('VENTE', 'Vente'), ('LOCATION', 'Location')])
    date_creation = models.DateField(auto_now_add=True)
    date_debut = models.DateField()
    date_fin = models.DateField(null=True, blank=True)
    montant_total = models.DecimalField(max_digits=12, decimal_places=2)
    conditions = models.TextField(blank=True)
    statut = models.CharField(max_length=40, choices=StatutContrat.choices, default=StatutContrat.BROUILLON)
    document_signe = models.FileField(upload_to='contrats/signes/', blank=True)

    class Meta:
        app_label = 'contrats'
        verbose_name = 'Contrat'
        ordering = ['-date_creation']

    def __str__(self):
        return f"Contrat {self.type_contrat} - {self.bien.titre} ({self.statut})"


class ContratVente(models.Model):
    contrat = models.OneToOneField(Contrat, on_delete=models.CASCADE, related_name='detail_vente')
    type_vente = models.CharField(max_length=20, choices=TypeVente.choices, default=TypeVente.PARTICULIER)
    date_acte_vente = models.DateField(null=True, blank=True)
    montant_compromis = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    date_compromis = models.DateField(null=True, blank=True)

    class Meta:
        app_label = 'contrats'
        verbose_name = 'Détail Vente'


class ContratLocation(models.Model):
    contrat = models.OneToOneField(Contrat, on_delete=models.CASCADE, related_name='detail_location')
    type_location = models.CharField(max_length=20, choices=TypeLocation.choices, default=TypeLocation.VIDE)
    duree_minimale = models.IntegerField(default=12, help_text='En mois')
    caution = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    loyer_hc = models.DecimalField(max_digits=8, decimal_places=2)
    charges = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    depot_garantie = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    date_etat_des_lieux = models.DateField(null=True, blank=True)

    class Meta:
        app_label = 'contrats'
        verbose_name = 'Détail Location'

    def loyer_total(self):
        return self.loyer_hc + self.charges
