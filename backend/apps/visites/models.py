from django.db import models
from django.conf import settings
from apps.biens.models import BienImmobilier


class StatutVisite(models.TextChoices):
    PLANIFIEE = 'PLANIFIEE', 'Planifiée'
    CONFIRMEE = 'CONFIRMEE', 'Confirmée'
    EFFECTUEE = 'EFFECTUEE', 'Effectuée'
    ANNULEE = 'ANNULEE', 'Annulée'
    REPORTEE = 'REPORTEE', 'Reportée'


class Visite(models.Model):
    bien = models.ForeignKey(BienImmobilier, on_delete=models.CASCADE, related_name='visites')
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='visites_client'
    )
    agent = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='visites_agent'
    )
    date_visite = models.DateTimeField()
    duree = models.IntegerField(default=60, help_text='Durée en minutes')
    statut = models.CharField(max_length=20, choices=StatutVisite.choices, default=StatutVisite.PLANIFIEE)
    commentaires = models.TextField(blank=True)
    compte_rendu = models.TextField(blank=True)

    class Meta:
        app_label = 'visites'
        verbose_name = 'Visite'
        ordering = ['-date_visite']

    def __str__(self):
        return f"Visite {self.bien.titre} - {self.date_visite.strftime('%d/%m/%Y %H:%M')}"


# ── Réservation style Airbnb ──────────────────────────────────────────────────

class StatutReservation(models.TextChoices):
    EN_ATTENTE  = 'EN_ATTENTE',  'En attente'
    CONFIRMEE   = 'CONFIRMEE',   'Confirmée'
    ANNULEE     = 'ANNULEE',     'Annulée'
    TERMINEE    = 'TERMINEE',    'Terminée'


class Reservation(models.Model):
    """
    Réservation Airbnb-style pour les biens en location.
    Couvre une plage de dates (date_debut → date_fin).
    """
    bien       = models.ForeignKey(
        'biens.BienImmobilier', on_delete=models.CASCADE,
        related_name='reservations'
    )
    client     = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='reservations_client'
    )
    date_debut = models.DateField()
    date_fin   = models.DateField()
    nb_nuits   = models.IntegerField(default=1)
    prix_nuit  = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    statut     = models.CharField(max_length=20, choices=StatutReservation.choices, default=StatutReservation.EN_ATTENTE)
    message    = models.TextField(blank=True)
    date_creation = models.DateTimeField(auto_now_add=True)
    # Paiement simulé (test)
    paiement_simule = models.BooleanField(default=False)
    reference_paiement = models.CharField(max_length=50, blank=True)

    class Meta:
        app_label = 'visites'
        verbose_name = 'Réservation'
        ordering = ['-date_creation']

    def save(self, *args, **kwargs):
        # Calcul automatique nb_nuits et montant
        if self.date_debut and self.date_fin:
            delta = (self.date_fin - self.date_debut).days
            self.nb_nuits = max(1, delta)
            self.montant_total = self.prix_nuit * self.nb_nuits
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Réservation {self.bien.titre} du {self.date_debut} au {self.date_fin} ({self.statut})"


class DisponibiliteBien(models.Model):
    """
    Dates bloquées (non disponibles) pour un bien.
    L'admin ou le proprio peut marquer des dates comme indisponibles.
    """
    bien       = models.ForeignKey(
        'biens.BienImmobilier', on_delete=models.CASCADE,
        related_name='indisponibilites'
    )
    date_debut = models.DateField()
    date_fin   = models.DateField()
    motif      = models.CharField(max_length=200, blank=True)

    class Meta:
        app_label = 'visites'
        verbose_name = 'Indisponibilité'

    def __str__(self):
        return f"Indispo {self.bien.titre}: {self.date_debut} → {self.date_fin}"
