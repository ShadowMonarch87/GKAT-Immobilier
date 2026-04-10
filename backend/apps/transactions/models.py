from django.db import models
from django.conf import settings
from apps.biens.models import BienImmobilier


class StatutTransaction(models.TextChoices):
    INITIEE = 'INITIEE', 'Initiée'
    EN_ATTENTE_PAIEMENT = 'EN_ATTENTE_PAIEMENT', 'En attente de paiement'
    PAYEE = 'PAYEE', 'Payée'
    VERIFIEE = 'VERIFIEE', 'Vérifiée'
    COMPLETEE = 'COMPLETEE', 'Complétée'
    ECHOUE = 'ECHOUE', 'Échouée'
    REMBOURSEE = 'REMBOURSEE', 'Remboursée'
    CONTESTEE = 'CONTESTEE', 'Contestée'


class ModePaiement(models.TextChoices):
    CB = 'CB', 'Carte bancaire'
    VIREMENT = 'VIREMENT', 'Virement'
    CHEQUE = 'CHEQUE', 'Chèque'
    ESPECES = 'ESPECES', 'Espèces'
    PAYPAL = 'PAYPAL', 'PayPal'
    APPLE_PAY = 'APPLE_PAY', 'Apple Pay'
    GOOGLE_PAY = 'GOOGLE_PAY', 'Google Pay'


class TypePaiementClient(models.TextChoices):
    ACOMPTE_VENTE = 'ACOMPTE_VENTE', 'Acompte vente'
    SOLDE_VENTE = 'SOLDE_VENTE', 'Solde vente'
    LOYER = 'LOYER', 'Loyer'
    CAUTION = 'CAUTION', 'Caution'
    FRAIS_AGENCE = 'FRAIS_AGENCE', 'Frais d\'agence'
    DEBLOCAGE_PHOTOS = 'DEBLOCAGE_PHOTOS', 'Déblocage photos'
    ABONNEMENT_PREMIUM = 'ABONNEMENT_PREMIUM', 'Abonnement premium'


class TypeAchatPhoto(models.TextChoices):
    ACHAT_UNIQUE = 'ACHAT_UNIQUE', 'Achat unique'
    PASS_MENSUEL = 'PASS_MENSUEL', 'Pass mensuel'
    PASS_ANNUEL = 'PASS_ANNUEL', 'Pass annuel'


class TypeAbonnement(models.TextChoices):
    PREMIUM_MENSUEL = 'PREMIUM_MENSUEL', 'Premium mensuel'
    PREMIUM_ANNUEL = 'PREMIUM_ANNUEL', 'Premium annuel'
    ILLIMITE = 'ILLIMITE', 'Illimité'


class PaiementClient(models.Model):
    client = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='paiements')
    bien = models.ForeignKey(BienImmobilier, on_delete=models.PROTECT, related_name='paiements', null=True, blank=True)
    montant = models.DecimalField(max_digits=12, decimal_places=2)
    date_transaction = models.DateTimeField(auto_now_add=True)
    statut = models.CharField(max_length=20, choices=StatutTransaction.choices, default=StatutTransaction.INITIEE)
    reference = models.CharField(max_length=50, unique=True)
    mode_paiement = models.CharField(max_length=20, choices=ModePaiement.choices)
    type_paiement = models.CharField(max_length=25, choices=TypePaiementClient.choices)
    facture_generee = models.BooleanField(default=False)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Paiement Client'
        ordering = ['-date_transaction']

    def save(self, *args, **kwargs):
        if not self.reference:
            import uuid
            self.reference = f"PAY-{uuid.uuid4().hex[:10].upper()}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.reference} - {self.montant}€ ({self.statut})"


class Commission(models.Model):
    paiement = models.OneToOneField(PaiementClient, on_delete=models.CASCADE, related_name='commission')
    taux = models.FloatField(default=0.10)
    montant = models.DecimalField(max_digits=10, decimal_places=2)
    date_prelevement = models.DateField(null=True, blank=True)
    statut = models.CharField(max_length=20, choices=[
        ('CALCULEE', 'Calculée'),
        ('PRELEVEE', 'Prélevée'),
        ('REVERSEE', 'Reversée'),
        ('LITIGE', 'Litige'),
    ], default='CALCULEE')

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Commission'

    def calculer(self):
        self.montant = self.paiement.montant * self.taux
        return self.montant

    def __str__(self):
        return f"Commission {self.montant}€ ({self.statut})"


class ReversementProprietaire(models.Model):
    paiement = models.OneToOneField(PaiementClient, on_delete=models.CASCADE, related_name='reversement')
    proprietaire = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='reversements')
    montant_brut = models.DecimalField(max_digits=12, decimal_places=2)
    montant_commission = models.DecimalField(max_digits=10, decimal_places=2)
    montant_net = models.DecimalField(max_digits=12, decimal_places=2)
    date_reversement = models.DateField(null=True, blank=True)
    statut = models.CharField(max_length=20, choices=[
        ('PROGRAMME', 'Programmé'),
        ('EFFECTUE', 'Effectué'),
        ('RECU', 'Reçu'),
        ('ECHOUE', 'Échoué'),
    ], default='PROGRAMME')
    rib_destinataire = models.CharField(max_length=34)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Reversement Propriétaire'

    def __str__(self):
        return f"Reversement {self.montant_net}€ → {self.proprietaire}"


class Facture(models.Model):
    paiement = models.OneToOneField(PaiementClient, on_delete=models.CASCADE, related_name='facture')
    numero = models.CharField(max_length=20, unique=True)
    date_emission = models.DateField(auto_now_add=True)
    montant_ht = models.DecimalField(max_digits=12, decimal_places=2)
    tva = models.DecimalField(max_digits=5, decimal_places=2, default=20.0)
    montant_ttc = models.DecimalField(max_digits=12, decimal_places=2)
    intitule = models.CharField(max_length=200)
    fichier_pdf = models.FileField(upload_to='factures/', blank=True)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Facture'
        ordering = ['-date_emission']

    def save(self, *args, **kwargs):
        if not self.numero:
            from datetime import date
            import random
            self.numero = f"FAC-{date.today().year}-{random.randint(10000,99999)}"
        if not self.montant_ttc:
            self.montant_ttc = self.montant_ht * (1 + self.tva / 100)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Facture {self.numero} - {self.montant_ttc}€"


class AchatPhoto(models.Model):
    client = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='achats_photos')
    bien = models.ForeignKey(BienImmobilier, on_delete=models.CASCADE, related_name='achats_photos')
    date_achat = models.DateTimeField(auto_now_add=True)
    montant = models.DecimalField(max_digits=8, decimal_places=2)
    nb_photos_debloquees = models.IntegerField()
    type_achat = models.CharField(max_length=20, choices=TypeAchatPhoto.choices)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Achat Photo'

    def __str__(self):
        return f"Achat photos - {self.client} - {self.bien}"


class Abonnement(models.Model):
    client = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='abonnement')
    type_abonnement = models.CharField(max_length=20, choices=TypeAbonnement.choices)
    date_debut = models.DateField()
    date_fin = models.DateField()
    prix = models.DecimalField(max_digits=8, decimal_places=2)
    renouvellement_auto = models.BooleanField(default=True)
    actif = models.BooleanField(default=True)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Abonnement'

    def __str__(self):
        return f"Abonnement {self.type_abonnement} - {self.client}"


# ═══════════════════════════════════════════════════════════════════════════════
# VISITE VIRTUELLE
# ═══════════════════════════════════════════════════════════════════════════════

class VisiteVirtuelle(models.Model):
    """
    Visite virtuelle d'un bien : vidéo YouTube/Vimeo et/ou iframe 360° (Matterport…).
    Uploadée par le propriétaire ou l'admin.
    Accessible uniquement après paiement (AccesVisiteVirtuelle).
    """
    bien = models.OneToOneField(
        BienImmobilier, on_delete=models.CASCADE,
        related_name='visite_virtuelle'
    )
    # Vidéo
    video_url = models.URLField(blank=True, help_text='URL YouTube, Vimeo, etc.')
    # 360° iframe
    iframe_360_url = models.URLField(blank=True, help_text='URL Matterport ou autre embed 360°')
    # Description courte
    description = models.CharField(max_length=255, blank=True)
    # Prix d'accès
    prix_acces = models.DecimalField(max_digits=8, decimal_places=2, default=14.99)
    # Actif
    actif = models.BooleanField(default=True)
    date_creation = models.DateTimeField(auto_now_add=True)
    cree_par = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, related_name='visites_virtuelles_creees'
    )

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Visite Virtuelle'

    def __str__(self):
        return f"Visite virtuelle — {self.bien.titre}"


class AccesVisiteVirtuelle(models.Model):
    """
    Accès payant à la visite virtuelle d'un bien.
    Créé après paiement validé.
    """
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='acces_visites_virtuelles'
    )
    visite_virtuelle = models.ForeignKey(
        VisiteVirtuelle, on_delete=models.CASCADE,
        related_name='acces'
    )
    paiement = models.OneToOneField(
        PaiementClient, on_delete=models.PROTECT,
        related_name='acces_visite_virtuelle',
        null=True, blank=True
    )
    date_acces = models.DateTimeField(auto_now_add=True)
    # Expiration optionnelle (null = accès illimité)
    date_expiration = models.DateTimeField(null=True, blank=True)

    class Meta:
        app_label = 'transactions'
        unique_together = ('client', 'visite_virtuelle')
        verbose_name = 'Accès Visite Virtuelle'

    def est_valide(self):
        from django.utils import timezone
        if self.date_expiration:
            return timezone.now() < self.date_expiration
        return True

    def __str__(self):
        return f"{self.client} → {self.visite_virtuelle.bien.titre}"


# ═══════════════════════════════════════════════════════════════════════════════
# GESTION DES FONDS PAR L'ADMIN (Escrow)
# ═══════════════════════════════════════════════════════════════════════════════

class CompteEscrow(models.Model):
    """
    Compte centralisé géré par l'admin.
    Tous les paiements clients arrivent ici.
    L'admin prélève sa commission et reverse le net au propriétaire.
    """
    solde_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    solde_disponible = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    solde_en_attente = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    date_derniere_maj = models.DateTimeField(auto_now=True)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Compte Escrow (Admin)'

    def __str__(self):
        return f"Escrow — solde: {self.solde_total} €"

    @classmethod
    def get_instance(cls):
        """Singleton — un seul compte escrow."""
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class MouvementEscrow(models.Model):
    """
    Chaque crédit ou débit sur le compte escrow est tracé ici.
    """
    TYPE_CHOICES = [
        ('CREDIT_CLIENT',     'Crédit — paiement client reçu'),
        ('DEBIT_COMMISSION',  'Débit — commission prélevée'),
        ('DEBIT_REVERSEMENT', 'Débit — reversement propriétaire'),
        ('DEBIT_REMBOURSEMENT','Débit — remboursement client'),
    ]
    type_mouvement = models.CharField(max_length=30, choices=TYPE_CHOICES)
    montant = models.DecimalField(max_digits=12, decimal_places=2)
    solde_avant = models.DecimalField(max_digits=14, decimal_places=2)
    solde_apres = models.DecimalField(max_digits=14, decimal_places=2)
    paiement = models.ForeignKey(
        PaiementClient, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='mouvements_escrow'
    )
    effectue_par = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, related_name='mouvements_escrow_effectues'
    )
    date_mouvement = models.DateTimeField(auto_now_add=True)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Mouvement Escrow'
        ordering = ['-date_mouvement']

    def __str__(self):
        return f"{self.type_mouvement} {self.montant}€ le {self.date_mouvement:%d/%m/%Y}"


# ═══════════════════════════════════════════════════════════════════════════════
# PAIEMENT STRIPE (simulation + réel)
# ═══════════════════════════════════════════════════════════════════════════════

class PaiementStripe(models.Model):
    """
    Trace les paiements Stripe liés à un PaiementClient.
    En mode simulation : stripe_payment_intent_id = 'SIMULATED_<ref>'
    """
    TYPE_PRODUIT = [
        ('PHOTOS',          'Déblocage photos'),
        ('VISITE_VIRTUELLE','Visite virtuelle'),
        ('LOYER',           'Loyer'),
        ('VENTE',           'Transaction de vente'),
        ('ABONNEMENT',      'Abonnement premium'),
    ]
    paiement = models.OneToOneField(
        PaiementClient, on_delete=models.CASCADE,
        related_name='paiement_stripe'
    )
    type_produit = models.CharField(max_length=20, choices=TYPE_PRODUIT)
    stripe_payment_intent_id = models.CharField(max_length=100, unique=True)
    stripe_client_secret = models.CharField(max_length=200, blank=True)
    montant_centimes = models.IntegerField()
    devise = models.CharField(max_length=3, default='EUR')
    est_simulation = models.BooleanField(default=False)
    statut_stripe = models.CharField(max_length=30, default='requires_payment_method')
    date_creation = models.DateTimeField(auto_now_add=True)
    date_confirmation = models.DateTimeField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        app_label = 'transactions'
        verbose_name = 'Paiement Stripe'
        ordering = ['-date_creation']

    def __str__(self):
        mode = '[SIM]' if self.est_simulation else '[REAL]'
        return f"{mode} {self.type_produit} — {self.montant_centimes/100:.2f}€"
