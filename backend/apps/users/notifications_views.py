"""
Vues API pour les notifications + analytics dashboards.
"""
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, Count, Avg, Q
from django.db.models.functions import TruncMonth
from django.utils import timezone
from datetime import timedelta
from drf_spectacular.utils import extend_schema

from .models import Notification, Utilisateur, Role, envoyer_notification
from apps.permissions import IsAdminRole


# ── Serializer Notification ───────────────────────────────────────────────────

from rest_framework import serializers

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'type_notification', 'titre', 'message', 'lue', 'date_creation', 'lien', 'meta']
        read_only_fields = ['id', 'date_creation']


# ── CRUD Notifications ────────────────────────────────────────────────────────

@extend_schema(tags=['notifications'])
class NotificationListView(generics.ListAPIView):
    """Mes notifications (triées par date, non lues en premier)."""
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Notification.objects.filter(destinataire=self.request.user)
        non_lues = self.request.query_params.get('non_lues')
        if non_lues == '1':
            qs = qs.filter(lue=False)
        return qs[:50]


@extend_schema(tags=['notifications'])
class MarquerLueView(APIView):
    """Marquer une ou toutes les notifications comme lues."""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk=None):
        if pk == 0 or pk is None:
            # Marquer toutes comme lues
            Notification.objects.filter(destinataire=request.user, lue=False).update(lue=True)
            return Response({'detail': 'Toutes les notifications marquées comme lues.'})
        try:
            n = Notification.objects.get(pk=pk, destinataire=request.user)
            n.lue = True
            n.save()
            return Response(NotificationSerializer(n).data)
        except Notification.DoesNotExist:
            return Response({'detail': 'Notification introuvable.'}, status=404)


@extend_schema(tags=['notifications'])
class NotificationCountView(APIView):
    """Nombre de notifications non lues (pour la cloche)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        count = Notification.objects.filter(destinataire=request.user, lue=False).count()
        return Response({'non_lues': count})


# ── Helper : agrégation par mois sans TruncMonth (compatible MySQL sans tz) ──

def _agg_par_mois(qs, date_field, **value_fields):
    """
    Agrège un queryset par mois (YYYY-MM) en Python pour éviter TruncMonth
    qui nécessite les timezone tables MySQL.
    value_fields : dict nom_sortie -> nom_champ_numérique
    """
    from collections import defaultdict
    buckets = defaultdict(lambda: {k: 0.0 for k in value_fields})
    for obj in qs:
        d = getattr(obj, date_field)
        if d:
            mois = d.strftime('%Y-%m')
            for out_key, field in value_fields.items():
                buckets[mois][out_key] += float(getattr(obj, field) or 0)
    return [{'mois': m, **v} for m, v in sorted(buckets.items())]


# ── Analytics Propriétaire ────────────────────────────────────────────────────

@extend_schema(tags=['analytics'])
class ProprietaireAnalyticsView(APIView):
    """Analytics complets pour le dashboard propriétaire."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in [Role.PROPRIETAIRE, Role.ADMIN] and not user.is_staff:
            return Response({'detail': 'Accès refusé.'}, status=403)

        from apps.transactions.models import PaiementClient, ReversementProprietaire
        from apps.biens.models import BienImmobilier, StatutBien
        from apps.visites.models import Visite

        mes_biens = BienImmobilier.objects.filter(proprietaire=user)
        now = timezone.now()
        debut = now - timedelta(days=365)

        # Revenus par mois — agrégation Python
        reversements_qs = ReversementProprietaire.objects.filter(
            proprietaire=user,
            date_reversement__gte=debut,
        )
        revenus_mois = _agg_par_mois(
            reversements_qs, 'date_reversement',
            brut='montant_brut', commission='montant_commission', net='montant_net',
        )

        # Totaux
        totaux = ReversementProprietaire.objects.filter(proprietaire=user).aggregate(
            total_brut=Sum('montant_brut'),
            total_commission=Sum('montant_commission'),
            total_net=Sum('montant_net'),
        )

        # Statuts biens
        statuts_biens = {
            'disponible': mes_biens.filter(statut=StatutBien.DISPONIBLE).count(),
            'en_attente': 0,
            'vendu':      mes_biens.filter(statut=StatutBien.VENDU).count(),
            'loue':       mes_biens.filter(statut=StatutBien.LOUE).count(),
            'total':      mes_biens.count(),
        }

        # Dernières transactions
        derniers_reversements = ReversementProprietaire.objects.filter(
            proprietaire=user
        ).select_related('paiement__bien').order_by('-date_reversement')[:10]

        transactions_recentes = [
            {
                'id': r.id,
                'bien': r.paiement.bien.titre if r.paiement and r.paiement.bien else '—',
                'date': r.date_reversement.isoformat() if r.date_reversement else '',
                'brut': float(r.montant_brut),
                'commission': float(r.montant_commission),
                'net': float(r.montant_net),
                'statut': r.statut,
            }
            for r in derniers_reversements
        ]

        # Visites
        visites_stats = {
            'total':      Visite.objects.filter(bien__proprietaire=user).count(),
            'planifiees': Visite.objects.filter(bien__proprietaire=user, statut='PLANIFIEE').count(),
            'effectuees': Visite.objects.filter(bien__proprietaire=user, statut='EFFECTUEE').count(),
        }

        return Response({
            'revenus_mois':          revenus_mois,
            'total_brut':            float(totaux['total_brut'] or 0),
            'total_commission':      float(totaux['total_commission'] or 0),
            'total_net':             float(totaux['total_net'] or 0),
            'statuts_biens':         statuts_biens,
            'transactions_recentes': transactions_recentes,
            'visites':               visites_stats,
            'nb_biens':              mes_biens.count(),
        })


# ── Analytics Client ──────────────────────────────────────────────────────────

@extend_schema(tags=['analytics'])
class ClientAnalyticsView(APIView):
    """Analytics pour le dashboard client."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        from apps.visites.models import Visite, Reservation
        from apps.biens.models import Favori

        # Prochaines visites
        prochaines_visites = Visite.objects.filter(
            client=user, statut__in=['PLANIFIEE', 'CONFIRMEE'],
            date_visite__gte=timezone.now()
        ).select_related('bien').order_by('date_visite')[:5]

        # Réservations actives
        reservations = Reservation.objects.filter(
            client=user
        ).select_related('bien').order_by('-date_creation')[:10]

        return Response({
            'nb_favoris':     Favori.objects.filter(utilisateur=user).count() if hasattr(Favori, 'utilisateur') else
                              Favori.objects.filter(client=user).count(),
            'nb_visites':     Visite.objects.filter(client=user).count(),
            'nb_reservations': Reservation.objects.filter(client=user).count(),
            'prochaines_visites': [
                {
                    'id': v.id,
                    'bien': v.bien.titre,
                    'date': v.date_visite.isoformat(),
                    'statut': v.statut,
                }
                for v in prochaines_visites
            ],
            'reservations': [
                {
                    'id': r.id,
                    'bien': r.bien.titre,
                    'date_debut': r.date_debut.isoformat(),
                    'date_fin': r.date_fin.isoformat(),
                    'montant': float(r.montant_total),
                    'statut': r.statut,
                }
                for r in reservations
            ],
        })


# ── Analytics Admin ───────────────────────────────────────────────────────────

@extend_schema(tags=['analytics'])
class AdminAnalyticsView(APIView):
    """Analytics complets pour le dashboard admin."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        from apps.transactions.models import PaiementClient, Commission, ReversementProprietaire
        from apps.biens.models import BienImmobilier, StatutBien

        now = timezone.now()
        debut_annee = now - timedelta(days=365)

        # Commissions par mois — agrégation Python
        commissions_qs = Commission.objects.filter(
            date_prelevement__gte=debut_annee,
            date_prelevement__isnull=False,
        )
        comm_data = _agg_par_mois(commissions_qs, 'date_prelevement', montant='montant')

        # KPIs
        total_commissions = Commission.objects.aggregate(total=Sum('montant'))['total'] or 0
        total_transactions = PaiementClient.objects.count()
        total_biens = BienImmobilier.objects.count()
        biens_actifs = BienImmobilier.objects.filter(statut=StatutBien.DISPONIBLE).count()

        # Utilisateurs par rôle
        users_par_role = list(
            Utilisateur.objects.values('role')
            .annotate(nb=Count('id'))
            .order_by('-nb')
        )

        # Croissance utilisateurs par mois — agrégation Python
        users_qs = Utilisateur.objects.filter(
            date_joined__gte=debut_annee,
            date_joined__isnull=False,
        )
        users_mois_buckets = {}
        for u in users_qs:
            mois = u.date_joined.strftime('%Y-%m')
            users_mois_buckets[mois] = users_mois_buckets.get(mois, 0) + 1
        users_mois = [{'mois': m, 'nb': n} for m, n in sorted(users_mois_buckets.items())]

        # Top propriétaires
        top_proprietaires = ReversementProprietaire.objects.values(
            'proprietaire__first_name', 'proprietaire__last_name', 'proprietaire__id'
        ).annotate(
            total_brut=Sum('montant_brut'),
            total_commission=Sum('montant_commission'),
        ).order_by('-total_commission')[:5]

        # Statuts biens
        statuts_biens = {
            'disponible': biens_actifs,
            'en_attente': 0,
            'vendu':      BienImmobilier.objects.filter(statut=StatutBien.VENDU).count(),
            'loue':       BienImmobilier.objects.filter(statut=StatutBien.LOUE).count(),
            'total':      total_biens,
        }

        # Dernières transactions
        derniers_paiements = PaiementClient.objects.select_related(
            'client', 'bien'
        ).order_by('-date_transaction')[:10]

        return Response({
            'total_commissions':  float(total_commissions),
            'total_transactions': total_transactions,
            'total_utilisateurs': Utilisateur.objects.count(),
            'total_biens':        total_biens,
            'biens_actifs':       biens_actifs,
            'commissions_mois':   comm_data,
            'users_mois':         users_mois,
            'users_par_role':     users_par_role,
            'statuts_biens':      statuts_biens,
            'top_proprietaires': [
                {
                    'id':         t['proprietaire__id'],
                    'nom':        f"{t['proprietaire__first_name']} {t['proprietaire__last_name']}",
                    'brut':       float(t['total_brut'] or 0),
                    'commission': float(t['total_commission'] or 0),
                }
                for t in top_proprietaires
            ],
            'derniers_paiements': [
                {
                    'id':         p.id,
                    'client':     f"{p.client.first_name} {p.client.last_name}",
                    'bien':       p.bien.titre if p.bien else '—',
                    'montant':    float(p.montant),
                    'commission': float(p.montant) * 0.10,
                    'net':        float(p.montant) * 0.90,
                    'statut':     p.statut,
                    'date':       p.date_transaction.isoformat() if p.date_transaction else '',
                }
                for p in derniers_paiements
            ],
        })
