from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.TextChoices):
    ADMIN = 'ADMIN', 'Administrateur'
    AGENT_IMMOBILIER = 'AGENT_IMMOBILIER', 'Agent Immobilier'
    CLIENT = 'CLIENT', 'Client'                           # Fusionné acheteur+locataire
    CLIENT_ACHETEUR = 'CLIENT_ACHETEUR', 'Client Acheteur'   # Rétrocompat
    CLIENT_LOCATAIRE = 'CLIENT_LOCATAIRE', 'Client Locataire' # Rétrocompat
    PROPRIETAIRE = 'PROPRIETAIRE', 'Propriétaire'
    COMPTABLE = 'COMPTABLE', 'Comptable'


class StatutCompte(models.TextChoices):
    ACTIF = 'ACTIF', 'Actif'
    SUSPENDU = 'SUSPENDU', 'Suspendu'
    BLOQUE = 'BLOQUE', 'Bloqué'
    EN_ATTENTE_VERIFICATION = 'EN_ATTENTE_VERIFICATION', 'En attente de vérification'


class NiveauAcces(models.TextChoices):
    SUPER_ADMIN = 'SUPER_ADMIN', 'Super Admin'
    ADMIN_FINANCE = 'ADMIN_FINANCE', 'Admin Finance'
    ADMIN_CONTENU = 'ADMIN_CONTENU', 'Admin Contenu'
    ADMIN_SUPPORT = 'ADMIN_SUPPORT', 'Admin Support'


class TypeClient(models.TextChoices):
    ACHETEUR = 'ACHETEUR', 'Acheteur'
    LOCATAIRE = 'LOCATAIRE', 'Locataire'
    ACHETEUR_ET_LOCATAIRE = 'ACHETEUR_ET_LOCATAIRE', 'Acheteur et Locataire'


class Utilisateur(AbstractUser):
    telephone = models.CharField(max_length=20, blank=True)
    date_inscription = models.DateField(auto_now_add=True)
    role = models.CharField(max_length=30, choices=Role.choices, default=Role.CLIENT_ACHETEUR)
    statut_compte = models.CharField(max_length=30, choices=StatutCompte.choices, default=StatutCompte.EN_ATTENTE_VERIFICATION)

    # ── 2FA TOTP ──────────────────────────────────────────────────────────────
    deux_facteurs_actif = models.BooleanField(default=False, verbose_name='2FA activé')
    totp_secret = models.CharField(max_length=64, blank=True, verbose_name='Secret TOTP')
    totp_confirmed = models.BooleanField(default=False, verbose_name='2FA confirmé')
    # Codes de secours (JSON list)
    codes_secours = models.TextField(blank=True, verbose_name='Codes de secours')

    class Meta:
        app_label = 'users'
        verbose_name = 'Utilisateur'
        verbose_name_plural = 'Utilisateurs'

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.email})"

    def is_proprietaire(self):
        return self.role == Role.PROPRIETAIRE

    def is_client(self):
        return self.role in [Role.CLIENT, Role.CLIENT_ACHETEUR, Role.CLIENT_LOCATAIRE]

    def is_agent(self):
        return self.role == Role.AGENT_IMMOBILIER

    def is_admin_role(self):
        return self.role == Role.ADMIN

    # ── Méthodes TOTP ─────────────────────────────────────────────────────────

    def generer_totp_secret(self):
        import pyotp, json, secrets
        self.totp_secret = pyotp.random_base32()
        self.totp_confirmed = False
        codes = [secrets.token_hex(4).upper() for _ in range(8)]
        self.codes_secours = json.dumps(codes)
        self.save(update_fields=['totp_secret', 'totp_confirmed', 'codes_secours'])
        return self.totp_secret, codes

    def get_totp_uri(self):
        import pyotp
        return pyotp.TOTP(self.totp_secret).provisioning_uri(
            name=self.email or self.username, issuer_name='GKAT Immobilier'
        )

    def verifier_code_totp(self, code):
        import pyotp
        if not self.totp_secret:
            return False
        return pyotp.TOTP(self.totp_secret).verify(str(code), valid_window=1)

    def utiliser_code_secours(self, code):
        import json
        codes = json.loads(self.codes_secours or '[]')
        c = code.upper().replace('-', '').replace(' ', '')
        if c in codes:
            codes.remove(c)
            self.codes_secours = json.dumps(codes)
            self.save(update_fields=['codes_secours'])
            return True
        return False


class ProfilProprietaire(models.Model):
    utilisateur = models.OneToOneField(Utilisateur, on_delete=models.CASCADE, related_name='profil_proprietaire')
    rib = models.CharField(max_length=34, blank=True)
    pieces_identite = models.FileField(upload_to='documents/identite/', blank=True)
    statut_verification = models.BooleanField(default=False)

    class Meta:
        app_label = 'users'
        verbose_name = 'Profil Propriétaire'

    def __str__(self):
        return f"Propriétaire: {self.utilisateur}"


class ProfilClient(models.Model):
    utilisateur = models.OneToOneField(Utilisateur, on_delete=models.CASCADE, related_name='profil_client')
    type_client = models.CharField(max_length=30, choices=TypeClient.choices, default=TypeClient.ACHETEUR)
    documents_verification = models.FileField(upload_to='documents/clients/', blank=True)

    class Meta:
        app_label = 'users'
        verbose_name = 'Profil Client'

    def __str__(self):
        return f"Client: {self.utilisateur}"


class ProfilAdmin(models.Model):
    utilisateur = models.OneToOneField(Utilisateur, on_delete=models.CASCADE, related_name='profil_admin')
    matricule = models.CharField(max_length=20, unique=True)
    niveau_acces = models.CharField(max_length=20, choices=NiveauAcces.choices, default=NiveauAcces.ADMIN_CONTENU)

    class Meta:
        app_label = 'users'
        verbose_name = 'Profil Admin'

    def __str__(self):
        return f"Admin: {self.utilisateur} ({self.niveau_acces})"


class ProfilAgent(models.Model):
    utilisateur = models.OneToOneField(Utilisateur, on_delete=models.CASCADE, related_name='profil_agent')
    matricule = models.CharField(max_length=20, unique=True)
    commission_personnelle = models.FloatField(default=0.05)
    secteurs = models.TextField(blank=True, help_text='Secteurs séparés par des virgules')

    class Meta:
        app_label = 'users'
        verbose_name = 'Profil Agent'

    def get_secteurs_list(self):
        return [s.strip() for s in self.secteurs.split(',') if s.strip()]

    def __str__(self):
        return f"Agent: {self.utilisateur}"


# ═══════════════════════════════════════════════════════════════════════════════
# PROFIL ÉTENDU — visible publiquement
# ═══════════════════════════════════════════════════════════════════════════════

class ProfilEtendu(models.Model):
    """
    Profil public enrichi pour tous les utilisateurs.
    Créé automatiquement à l'inscription via signal post_save.
    """
    VISIBILITE_CHOICES = [
        ('PUBLIC',  'Public — visible par tous'),
        ('MEMBRES', 'Membres — visible par les connectés'),
        ('PRIVE',   'Privé — visible uniquement par moi'),
    ]

    utilisateur = models.OneToOneField(
        Utilisateur, on_delete=models.CASCADE,
        related_name='profil_etendu'
    )

    # ── Présentation ──────────────────────────────────────────────────────────
    avatar = models.ImageField(
        upload_to='avatars/', blank=True, null=True,
        verbose_name='Photo de profil'
    )
    biographie = models.TextField(
        blank=True, max_length=600,
        verbose_name='Biographie / Présentation'
    )
    ville = models.CharField(max_length=100, blank=True)
    pays = models.CharField(max_length=60, blank=True, default='France')
    site_web = models.URLField(blank=True)

    # ── Réseaux sociaux ───────────────────────────────────────────────────────
    linkedin = models.URLField(blank=True)
    instagram = models.URLField(blank=True)
    facebook = models.URLField(blank=True)

    # ── Préférences de confidentialité ────────────────────────────────────────
    visibilite_profil = models.CharField(
        max_length=10, choices=VISIBILITE_CHOICES, default='PUBLIC'
    )
    afficher_telephone = models.BooleanField(default=False)
    afficher_email = models.BooleanField(default=False)

    # ── Langues parlées ───────────────────────────────────────────────────────
    langues = models.CharField(
        max_length=200, blank=True,
        help_text='Ex: Français, Anglais, Arabe'
    )

    date_creation = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Profil Étendu'

    def __str__(self):
        return f"Profil de {self.utilisateur}"

    @property
    def stats(self):
        """Statistiques publiques calculées à la volée."""
        user = self.utilisateur
        data = {}
        try:
            data['nb_biens_publies'] = user.biens.filter(statut='DISPONIBLE').count()
        except Exception:
            data['nb_biens_publies'] = 0
        try:
            data['nb_avis_donnes'] = user.avis_donnes.filter(statut='PUBLIE').count()
        except Exception:
            data['nb_avis_donnes'] = 0
        try:
            data['nb_visites_effectuees'] = user.visites_client.filter(statut='EFFECTUEE').count()
        except Exception:
            data['nb_visites_effectuees'] = 0
        try:
            from django.db.models import Avg
            note_moy = user.biens.aggregate(
                moy=Avg('avis__note', filter=__import__('django').db.models.Q(avis__statut='PUBLIE'))
            )['moy']
            data['note_moyenne_biens'] = round(note_moy, 1) if note_moy else None
        except Exception:
            data['note_moyenne_biens'] = None
        return data


# ── Signal : créer ProfilEtendu automatiquement ───────────────────────────────
from django.db.models.signals import post_save
from django.dispatch import receiver

@receiver(post_save, sender=Utilisateur)
def creer_profil_etendu(sender, instance, created, **kwargs):
    if created:
        ProfilEtendu.objects.get_or_create(utilisateur=instance)


# ── Notifications ─────────────────────────────────────────────────────────────

class TypeNotification(models.TextChoices):
    NOUVELLE_DEMANDE_VISITE = 'NOUVELLE_DEMANDE_VISITE', 'Nouvelle demande de visite'
    VISITE_CONFIRMEE        = 'VISITE_CONFIRMEE',        'Visite confirmée'
    VISITE_ANNULEE          = 'VISITE_ANNULEE',          'Visite annulée'
    PAIEMENT_RECU           = 'PAIEMENT_RECU',           'Paiement reçu'
    NOUVELLE_INSCRIPTION    = 'NOUVELLE_INSCRIPTION',    'Nouvelle inscription'
    NOUVELLE_CONNEXION      = 'NOUVELLE_CONNEXION',      'Nouvelle connexion'
    NOUVEAU_BIEN            = 'NOUVEAU_BIEN',            'Nouveau bien publié'
    NOUVEAU_AVIS            = 'NOUVEAU_AVIS',            'Nouvel avis'
    RESERVATION_RECUE       = 'RESERVATION_RECUE',       'Réservation reçue'
    RESERVATION_CONFIRMEE   = 'RESERVATION_CONFIRMEE',   'Réservation confirmée'
    RESERVATION_ANNULEE     = 'RESERVATION_ANNULEE',     'Réservation annulée'
    LITIGE_OUVERT           = 'LITIGE_OUVERT',           'Litige ouvert'


class Notification(models.Model):
    destinataire = models.ForeignKey(
        'Utilisateur', on_delete=models.CASCADE,
        related_name='notifications'
    )
    type_notification = models.CharField(max_length=40, choices=TypeNotification.choices)
    titre   = models.CharField(max_length=200)
    message = models.TextField()
    lue     = models.BooleanField(default=False)
    date_creation = models.DateTimeField(auto_now_add=True)
    # Lien optionnel vers la ressource concernée
    lien    = models.CharField(max_length=200, blank=True)
    # Données supplémentaires JSON
    meta    = models.JSONField(default=dict, blank=True)

    class Meta:
        app_label = 'users'
        ordering = ['-date_creation']
        verbose_name = 'Notification'

    def __str__(self):
        return f"{self.type_notification} → {self.destinataire} ({'lue' if self.lue else 'non lue'})"


def envoyer_notification(destinataire, type_notif, titre, message, lien='', meta=None):
    """Helper pour créer une notification (utilisé depuis les signals et views)."""
    return Notification.objects.create(
        destinataire=destinataire,
        type_notification=type_notif,
        titre=titre,
        message=message,
        lien=lien,
        meta=meta or {},
    )
