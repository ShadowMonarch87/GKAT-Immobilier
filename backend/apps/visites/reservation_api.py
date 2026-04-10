"""
API Réservations style Airbnb.
"""
from rest_framework import generics, serializers, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.db.models import Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema
import uuid

from .models import Reservation, DisponibiliteBien, StatutReservation
from apps.biens.models import BienImmobilier


# ── Serializers ───────────────────────────────────────────────────────────────

class ReservationSerializer(serializers.ModelSerializer):
    bien_titre              = serializers.CharField(source='bien.titre', read_only=True)
    bien_type_transaction   = serializers.CharField(source='bien.type_transaction', read_only=True)
    bien_prix_nuit          = serializers.DecimalField(source='bien.prix_nuit', max_digits=12, decimal_places=2, read_only=True)
    bien_prix               = serializers.DecimalField(source='bien.prix', max_digits=12, decimal_places=2, read_only=True)
    client_nom              = serializers.SerializerMethodField()

    class Meta:
        model = Reservation
        fields = [
            'id', 'bien', 'bien_titre', 'bien_type_transaction', 'bien_prix_nuit', 'bien_prix',
            'client', 'client_nom',
            'date_debut', 'date_fin', 'nb_nuits', 'prix_nuit',
            'montant_total', 'statut', 'message',
            'paiement_simule', 'reference_paiement', 'date_creation',
        ]
        read_only_fields = ['client', 'nb_nuits', 'montant_total', 'reference_paiement', 'date_creation']

    def get_client_nom(self, obj):
        return f"{obj.client.first_name} {obj.client.last_name}".strip() or obj.client.username


class ReservationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reservation
        fields = ['bien', 'date_debut', 'date_fin', 'message', 'prix_nuit']

    def validate(self, attrs):
        bien = attrs['bien']
        date_debut = attrs['date_debut']
        date_fin   = attrs['date_fin']

        if date_fin <= date_debut:
            raise serializers.ValidationError({'date_fin': 'La date de fin doit être après la date de début.'})

        if date_debut < timezone.now().date():
            raise serializers.ValidationError({'date_debut': 'La date de début ne peut pas être dans le passé.'})

        # Vérifier conflits avec réservations existantes confirmées
        conflit = Reservation.objects.filter(
            bien=bien,
            statut__in=[StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE],
            date_debut__lt=date_fin,
            date_fin__gt=date_debut,
        ).exists()

        if conflit:
            raise serializers.ValidationError('Ces dates sont déjà réservées pour ce bien.')

        # Vérifier indisponibilités
        indispo = DisponibiliteBien.objects.filter(
            bien=bien,
            date_debut__lt=date_fin,
            date_fin__gt=date_debut,
        ).exists()

        if indispo:
            raise serializers.ValidationError('Le bien est indisponible sur cette période.')

        return attrs

    def create(self, validated_data):
        user = self.context['request'].user
        # Générer une référence de paiement simulé
        ref = f"SIM-{uuid.uuid4().hex[:8].upper()}"
        reservation = Reservation.objects.create(
            **validated_data,
            client=user,
            paiement_simule=True,
            reference_paiement=ref,
        )
        # Notification au propriétaire
        try:
            from apps.users.models import envoyer_notification, TypeNotification
            prop = reservation.bien.proprietaire
            envoyer_notification(
                destinataire=prop,
                type_notif=TypeNotification.RESERVATION_RECUE,
                titre=f'Nouvelle réservation — {reservation.bien.titre}',
                message=f'{user.first_name} {user.last_name} souhaite réserver du {reservation.date_debut} au {reservation.date_fin} ({reservation.nb_nuits} nuit(s)).',
                lien=f'/dashboard?tab=reservations',
                meta={'reservation_id': reservation.id},
            )
        except Exception:
            pass
        return reservation


class DisponibiliteSerializer(serializers.ModelSerializer):
    class Meta:
        model = DisponibiliteBien
        fields = ['id', 'bien', 'date_debut', 'date_fin', 'motif']


# ── Views ─────────────────────────────────────────────────────────────────────

@extend_schema(tags=['reservations'])
class ReservationListCreateView(generics.ListCreateAPIView):
    """
    GET  — Mes réservations (client) / Réservations de mes biens (propriétaire).
    POST — Créer une réservation (paiement simulé automatique).
    """
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        return ReservationCreateSerializer if self.request.method == 'POST' else ReservationSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Reservation.objects.all().select_related('bien', 'client')
        if user.role == 'PROPRIETAIRE':
            return Reservation.objects.filter(bien__proprietaire=user).select_related('bien', 'client')
        return Reservation.objects.filter(client=user).select_related('bien', 'client')


@extend_schema(tags=['reservations'])
class ReservationDetailView(generics.RetrieveUpdateAPIView):
    """Détail + actions (confirmer / annuler avec remboursement automatique)."""
    permission_classes = [IsAuthenticated]
    serializer_class = ReservationSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.role == 'ADMIN':
            return Reservation.objects.all()
        return Reservation.objects.filter(
            Q(client=user) | Q(bien__proprietaire=user)
        )

    def partial_update(self, request, *args, **kwargs):
        res = self.get_object()
        action = request.data.get('action')

        if action == 'annuler':
            if res.statut == StatutReservation.ANNULEE:
                return Response({'detail': 'Réservation déjà annulée.'}, status=400)

            # Règle : annulation possible uniquement 3 jours avant date_debut
            from datetime import date, timedelta
            jours_restants = (res.date_debut - date.today()).days
            est_client = res.client == request.user
            est_proprio_ou_admin = (
                res.bien.proprietaire == request.user or
                request.user.is_staff or request.user.role == 'ADMIN'
            )

            if est_client and jours_restants < 3:
                return Response({
                    'detail': f'Annulation impossible : la date de début est dans {jours_restants} jour(s). '
                              f'Le remboursement n\'est possible que si vous annulez au moins 3 jours avant.'
                }, status=400)

            if not (est_client or est_proprio_ou_admin):
                return Response({'detail': 'Permission refusée.'}, status=403)

            res.statut = StatutReservation.ANNULEE
            res.save()

            # Remboursement automatique si paiement existant
            remboursement_info = None
            try:
                from apps.transactions.models import PaiementClient, StatutTransaction
                paiement = PaiementClient.objects.filter(
                    client=res.client,
                    bien=res.bien,
                    statut__in=[StatutTransaction.PAYEE, StatutTransaction.COMPLETEE, StatutTransaction.VERIFIEE],
                ).order_by('-date_transaction').first()

                if paiement:
                    paiement.statut = StatutTransaction.REMBOURSEE
                    paiement.save(update_fields=['statut'])
                    remboursement_info = {
                        'montant': str(paiement.montant),
                        'reference': paiement.reference,
                    }
                    # Notifier le client
                    from apps.users.models import envoyer_notification, TypeNotification
                    envoyer_notification(
                        destinataire=res.client,
                        type_notif=TypeNotification.PAIEMENT_RECU,
                        titre='Remboursement en cours',
                        message=f'Votre réservation pour "{res.bien.titre}" a été annulée. '
                                f'Un remboursement de {paiement.montant:,.0f} FCFA est en cours de traitement.',
                        lien='/dashboard?tab=paiements',
                        meta={'paiement_id': paiement.id, 'reservation_id': res.id},
                    )
            except Exception:
                pass

            # Notifier le propriétaire
            try:
                from apps.users.models import envoyer_notification, TypeNotification
                envoyer_notification(
                    destinataire=res.bien.proprietaire,
                    type_notif=TypeNotification.RESERVATION_ANNULEE,
                    titre=f'Réservation annulée — {res.bien.titre}',
                    message=f'{res.client.first_name} {res.client.last_name} a annulé sa réservation '
                            f'du {res.date_debut} au {res.date_fin}.',
                    lien='/dashboard?tab=reservations',
                )
            except Exception:
                pass

            data = ReservationSerializer(res, context={'request': request}).data
            if remboursement_info:
                data['remboursement'] = remboursement_info
            return Response(data)

        notif_type = None
        if action == 'confirmer' and res.bien.proprietaire == request.user:
            res.statut = StatutReservation.CONFIRMEE
            notif_type = 'RESERVATION_CONFIRMEE'
        elif action == 'terminer' and (res.bien.proprietaire == request.user or request.user.is_staff):
            res.statut = StatutReservation.TERMINEE

        if action:
            res.save()
            if notif_type:
                try:
                    from apps.users.models import envoyer_notification, TypeNotification
                    dest = res.client
                    envoyer_notification(
                        destinataire=dest,
                        type_notif=getattr(TypeNotification, notif_type),
                        titre=f'Réservation {res.statut.lower()} — {res.bien.titre}',
                        message=f'Votre réservation du {res.date_debut} au {res.date_fin} est {res.statut.lower()}.',
                        lien='/dashboard?tab=reservations',
                    )
                except Exception:
                    pass
            return Response(ReservationSerializer(res, context={'request': request}).data)

        return super().partial_update(request, *args, **kwargs)


@extend_schema(tags=['reservations'])
class DisponibiliteBienView(APIView):
    """
    GET /api/reservations/biens/<pk>/disponibilite/
    Retourne les dates occupées pour un bien (réservations + indisponibilités).
    Utilisé par le calendrier côté frontend.
    """
    permission_classes = [AllowAny]

    def get(self, request, pk):
        try:
            bien = BienImmobilier.objects.get(pk=pk)
        except BienImmobilier.DoesNotExist:
            return Response({'detail': 'Bien introuvable.'}, status=404)

        reservations = Reservation.objects.filter(
            bien=bien,
            statut__in=[StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE],
        ).values('date_debut', 'date_fin', 'statut')

        indisponibilites = DisponibiliteBien.objects.filter(bien=bien).values('date_debut', 'date_fin', 'motif')

        return Response({
            'bien_id':          pk,
            'bien_titre':       bien.titre,
            'prix':             float(bien.prix),
            'type_transaction': bien.type_transaction,
            'reservations':     list(reservations),
            'indisponibilites': list(indisponibilites),
        })


@extend_schema(tags=['reservations'])
class MesReservationsBienView(generics.ListAPIView):
    """[Propriétaire] Réservations reçues pour ses biens."""
    serializer_class = ReservationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Reservation.objects.filter(
            bien__proprietaire=user
        ).select_related('bien', 'client').order_by('-date_creation')
