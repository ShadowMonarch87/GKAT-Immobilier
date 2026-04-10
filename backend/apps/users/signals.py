"""
Signals Django — envoient des notifications automatiques sur les événements clés.
"""
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth.signals import user_logged_in


@receiver(post_save, sender='users.Utilisateur')
def on_user_created(sender, instance, created, **kwargs):
    """Notifier les admins quand un nouvel utilisateur s'inscrit."""
    if not created:
        return
    try:
        from apps.users.models import Utilisateur, Role, envoyer_notification, TypeNotification
        admins = Utilisateur.objects.filter(role=Role.ADMIN, is_staff=True)
        for admin in admins:
            envoyer_notification(
                destinataire=admin,
                type_notif=TypeNotification.NOUVELLE_INSCRIPTION,
                titre='Nouvelle inscription',
                message=f'{instance.first_name} {instance.last_name} ({instance.email}) vient de créer un compte ({instance.get_role_display()}).',
                lien='/dashboard',
                meta={'user_id': instance.id, 'role': instance.role},
            )
    except Exception:
        pass


@receiver(user_logged_in)
def on_user_login(sender, request, user, **kwargs):
    """Notifier les admins quand un utilisateur se connecte (si propriétaire)."""
    try:
        from apps.users.models import Utilisateur, Role, envoyer_notification, TypeNotification
        if user.role == Role.PROPRIETAIRE:
            admins = Utilisateur.objects.filter(role=Role.ADMIN, is_staff=True)
            for admin in admins:
                envoyer_notification(
                    destinataire=admin,
                    type_notif=TypeNotification.NOUVELLE_CONNEXION,
                    titre='Connexion propriétaire',
                    message=f'{user.first_name} {user.last_name} vient de se connecter.',
                    meta={'user_id': user.id},
                )
    except Exception:
        pass


@receiver(post_save, sender='biens.BienImmobilier')
def on_bien_created(sender, instance, created, **kwargs):
    """Notifier les admins quand un nouveau bien est soumis."""
    if not created:
        return
    try:
        from apps.users.models import Utilisateur, Role, envoyer_notification, TypeNotification
        admins = Utilisateur.objects.filter(role=Role.ADMIN, is_staff=True)
        for admin in admins:
            envoyer_notification(
                destinataire=admin,
                type_notif=TypeNotification.NOUVEAU_BIEN,
                titre='Nouveau bien à valider',
                message=f'"{instance.titre}" soumis par {instance.proprietaire.get_full_name()} — en attente de validation.',
                lien='/dashboard',
                meta={'bien_id': instance.id},
            )
    except Exception:
        pass


@receiver(post_save, sender='visites.Visite')
def on_visite_created(sender, instance, created, **kwargs):
    """Notifier le propriétaire quand une visite est demandée."""
    if not created:
        return
    try:
        from apps.users.models import envoyer_notification, TypeNotification
        proprietaire = instance.bien.proprietaire
        envoyer_notification(
            destinataire=proprietaire,
            type_notif=TypeNotification.NOUVELLE_DEMANDE_VISITE,
            titre='Nouvelle demande de visite',
            message=f'{instance.client.first_name} {instance.client.last_name} souhaite visiter "{instance.bien.titre}" le {instance.date_visite.strftime("%d/%m/%Y à %H:%M")}.',
            lien='/dashboard',
            meta={'visite_id': instance.id, 'bien_id': instance.bien.id},
        )
    except Exception:
        pass


@receiver(post_save, sender='transactions.PaiementClient')
def on_paiement_created(sender, instance, created, **kwargs):
    """
    Notifier le propriétaire du bien ET tous les admins lors d'un nouveau paiement.
    - Propriétaire : montant net (après commission 10%)
    - Admin        : commission de 10%
    """
    if not created:
        return
    try:
        from apps.users.models import Utilisateur, Role, envoyer_notification, TypeNotification
        from decimal import Decimal

        bien = instance.bien
        client = instance.client
        montant = instance.montant
        taux_commission = Decimal('0.10')
        commission = round(montant * taux_commission, 2)
        net = montant - commission

        TYPE_LBL = {
            'ACOMPTE_VENTE':    'Acompte sur vente',
            'SOLDE_VENTE':      'Solde vente',
            'LOYER':            'Loyer',
            'CAUTION':          'Caution',
            'FRAIS_AGENCE':     "Frais d'agence",
            'DEBLOCAGE_PHOTOS': 'Déblocage photos',
        }
        type_lbl = TYPE_LBL.get(instance.type_paiement, instance.type_paiement)
        bien_titre = bien.titre if bien else f'Bien #{instance.bien_id}'

        # ── Notifier le propriétaire ──────────────────────────────────────────
        if bien and bien.proprietaire:
            envoyer_notification(
                destinataire=bien.proprietaire,
                type_notif=TypeNotification.PAIEMENT_RECU,
                titre='Paiement reçu',
                message=(
                    f'{client.first_name} {client.last_name} a effectué un paiement '
                    f'({type_lbl}) de {montant:,.0f} FCFA pour "{bien_titre}". '
                    f'Votre reversement net : {net:,.0f} FCFA (après commission 10%).'
                ),
                lien='/dashboard?tab=revenus',
                meta={
                    'paiement_id': instance.id,
                    'bien_id': bien.id if bien else None,
                    'montant': str(montant),
                    'montant_net': str(net),
                    'reference': instance.reference,
                },
            )

        # ── Notifier les admins (commission) ──────────────────────────────────
        admins = Utilisateur.objects.filter(role=Role.ADMIN, is_staff=True)
        for admin in admins:
            envoyer_notification(
                destinataire=admin,
                type_notif=TypeNotification.PAIEMENT_RECU,
                titre='Nouveau paiement — commission 10%',
                message=(
                    f'Paiement de {montant:,.0f} FCFA reçu de {client.first_name} {client.last_name} '
                    f'pour "{bien_titre}" ({type_lbl}). '
                    f'Commission plateforme : {commission:,.0f} FCFA.'
                ),
                lien='/dashboard?tab=escrow',
                meta={
                    'paiement_id': instance.id,
                    'bien_id': bien.id if bien else None,
                    'montant': str(montant),
                    'commission': str(commission),
                    'reference': instance.reference,
                },
            )
    except Exception:
        pass


@receiver(post_save, sender='transactions.PaiementClient')
def on_solde_vente_completed(sender, instance, **kwargs):
    """
    Quand un SOLDE_VENTE est COMPLETEE ou PAYEE → marquer le bien comme VENDU.
    """
    if instance.type_paiement != 'SOLDE_VENTE':
        return
    if instance.statut not in ('COMPLETEE', 'PAYEE', 'VERIFIEE'):
        return
    if not instance.bien_id:
        return
    try:
        from apps.biens.models import BienImmobilier, StatutBien
        bien = instance.bien
        if bien and bien.statut != StatutBien.VENDU:
            bien.statut = StatutBien.VENDU
            bien.save(update_fields=['statut'])
    except Exception:
        pass


@receiver(post_save, sender='transactions.PaiementClient')
def on_paiement_credite_escrow(sender, instance, created, **kwargs):
    """
    Crédite le compte escrow à chaque nouveau paiement créé.
    Le solde escrow reflète ainsi tous les paiements reçus.
    """
    if not created:
        return
    try:
        from apps.transactions.models import CompteEscrow, MouvementEscrow
        from decimal import Decimal
        escrow = CompteEscrow.get_instance()
        montant = Decimal(str(instance.montant))
        escrow.solde_total += montant
        escrow.solde_en_attente += montant
        escrow.save(update_fields=['solde_total', 'solde_en_attente', 'date_derniere_maj'])
        MouvementEscrow.objects.create(
            compte=escrow,
            type_mouvement='CREDIT_CLIENT',
            montant=montant,
            note=f'Paiement {instance.reference} — {instance.get_type_paiement_display()}',
        )
    except Exception:
        pass
