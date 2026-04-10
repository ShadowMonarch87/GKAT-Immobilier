"""
Paiements d'exemple GKAT Immobilier
================================
Couvre deux produits :
  1. Déblocage des photos premium d'un bien
  2. Accès à la visite virtuelle (vidéo + 360°)

Deux modes :
  - SIMULATION : pas de vrai Stripe, flux instantané pour les démos
  - STRIPE RÉEL : PaymentIntent Stripe, confirmation côté client
"""
import uuid
from decimal import Decimal

from rest_framework import serializers, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema, OpenApiExample

from .models import (
    PaiementClient, PaiementStripe, AchatPhoto,
    VisiteVirtuelle, AccesVisiteVirtuelle,
    CompteEscrow, MouvementEscrow,
    Facture, Commission, ReversementProprietaire,
)
from apps.biens.models import BienImmobilier


# ═══════════════════════════════════════════════════════════════════════════════
# SERVICE : Gestion des fonds (Escrow admin)
# ═══════════════════════════════════════════════════════════════════════════════

class EscrowService:
    """
    Toutes les entrées/sorties d'argent passent par ici.
    L'admin est le seul à déclencher les reversements.
    """

    @staticmethod
    def crediter(paiement: PaiementClient, effectue_par=None) -> MouvementEscrow:
        """Crédite l'escrow lors d'un paiement client réussi."""
        escrow = CompteEscrow.get_instance()
        solde_avant = escrow.solde_total
        escrow.solde_total += paiement.montant
        escrow.solde_en_attente += paiement.montant
        escrow.save()
        return MouvementEscrow.objects.create(
            type_mouvement='CREDIT_CLIENT',
            montant=paiement.montant,
            solde_avant=solde_avant,
            solde_apres=escrow.solde_total,
            paiement=paiement,
            effectue_par=effectue_par,
            note=f'Paiement {paiement.reference} — {paiement.get_type_paiement_display()}',
        )

    @staticmethod
    def prelever_commission(commission: Commission, admin) -> MouvementEscrow:
        """L'admin prélève sa commission."""
        escrow = CompteEscrow.get_instance()
        solde_avant = escrow.solde_total
        escrow.solde_total -= commission.montant
        escrow.solde_en_attente -= commission.montant
        escrow.solde_disponible += commission.montant  # gains de la plateforme
        escrow.save()
        commission.statut = 'PRELEVEE'
        from django.utils import timezone
        commission.date_prelevement = timezone.now().date()
        commission.save()
        return MouvementEscrow.objects.create(
            type_mouvement='DEBIT_COMMISSION',
            montant=commission.montant,
            solde_avant=solde_avant,
            solde_apres=escrow.solde_total,
            paiement=commission.paiement,
            effectue_par=admin,
            note=f'Commission {commission.taux*100:.0f}%',
        )

    @staticmethod
    def reverser_proprietaire(reversement: ReversementProprietaire, admin) -> MouvementEscrow:
        """L'admin vire le net au propriétaire."""
        from django.utils import timezone
        escrow = CompteEscrow.get_instance()
        solde_avant = escrow.solde_total
        escrow.solde_total -= reversement.montant_net
        escrow.solde_en_attente -= reversement.montant_net
        escrow.save()
        reversement.statut = 'EFFECTUE'
        reversement.date_reversement = timezone.now().date()
        reversement.save()
        return MouvementEscrow.objects.create(
            type_mouvement='DEBIT_REVERSEMENT',
            montant=reversement.montant_net,
            solde_avant=solde_avant,
            solde_apres=escrow.solde_total,
            paiement=reversement.paiement,
            effectue_par=admin,
            note=f'Reversement → {reversement.proprietaire.get_full_name()} RIB:{reversement.rib_destinataire}',
        )


# ═══════════════════════════════════════════════════════════════════════════════
# SERVICE : Création paiement complet (commission + reversement + facture + escrow)
# ═══════════════════════════════════════════════════════════════════════════════

def creer_paiement_complet(
    client,
    bien: BienImmobilier,
    montant: Decimal,
    type_paiement: str,
    mode_paiement: str,
    stripe_intent_id: str = None,
    est_simulation: bool = True,
) -> PaiementClient:
    """
    Crée le paiement + commission + reversement + facture + mouvement escrow.
    Unique point d'entrée pour tout encaissement.
    """
    from django.conf import settings as conf

    # 1. Paiement
    paiement = PaiementClient.objects.create(
        client=client,
        bien=bien,
        montant=montant,
        mode_paiement=mode_paiement,
        type_paiement=type_paiement,
        statut='COMPLETEE',
    )

    # 2. Stripe trace
    PaiementStripe.objects.create(
        paiement=paiement,
        type_produit=_type_produit(type_paiement),
        stripe_payment_intent_id=stripe_intent_id or f'SIMULATED_{paiement.reference}',
        montant_centimes=int(montant * 100),
        est_simulation=est_simulation,
        statut_stripe='succeeded',
        metadata={'client_id': client.id, 'bien_id': bien.id if bien else None},
    )

    # 3. Commission (admin)
    taux = getattr(conf, 'COMMISSION_TAUX', 0.10)
    montant_commission = round(float(montant) * taux, 2)
    montant_net = float(montant) - montant_commission
    commission = Commission.objects.create(
        paiement=paiement,
        taux=taux,
        montant=Decimal(str(montant_commission)),
        statut='CALCULEE',
    )

    # 4. Reversement propriétaire (bloqué jusqu'à action admin)
    rib = ''
    if bien:
        try:
            rib = bien.proprietaire.profil_proprietaire.rib
        except Exception:
            pass
        ReversementProprietaire.objects.create(
            paiement=paiement,
            proprietaire=bien.proprietaire,
            montant_brut=montant,
            montant_commission=Decimal(str(montant_commission)),
            montant_net=Decimal(str(montant_net)),
            rib_destinataire=rib,
            statut='PROGRAMME',
        )

    # 5. Facture
    montant_ht = round(float(montant) / 1.20, 2)
    Facture.objects.create(
        paiement=paiement,
        montant_ht=Decimal(str(montant_ht)),
        tva=Decimal('20.00'),
        montant_ttc=montant,
        intitule=f"{_label_paiement(type_paiement)} — {bien.titre if bien else ''}",
    )
    paiement.facture_generee = True
    paiement.save(update_fields=['facture_generee'])

    # 6. Escrow : crédit
    EscrowService.crediter(paiement)

    return paiement


def _type_produit(type_paiement):
    mapping = {
        'DEBLOCAGE_PHOTOS': 'PHOTOS',
        'VISITE_VIRTUELLE': 'VISITE_VIRTUELLE',
        'LOYER': 'LOYER',
        'ACOMPTE_VENTE': 'VENTE',
        'SOLDE_VENTE': 'VENTE',
        'ABONNEMENT_PREMIUM': 'ABONNEMENT',
    }
    return mapping.get(type_paiement, 'VENTE')


def _label_paiement(type_paiement):
    mapping = {
        'DEBLOCAGE_PHOTOS': 'Déblocage photos premium',
        'VISITE_VIRTUELLE': 'Accès visite virtuelle',
        'LOYER': 'Loyer mensuel',
        'ACOMPTE_VENTE': 'Acompte sur vente',
        'SOLDE_VENTE': 'Solde vente immobilière',
    }
    return mapping.get(type_paiement, type_paiement)


# ═══════════════════════════════════════════════════════════════════════════════
# SERIALIZERS
# ═══════════════════════════════════════════════════════════════════════════════

class VisiteVirtuelleSerializer(serializers.ModelSerializer):
    video_url = serializers.SerializerMethodField()
    iframe_360_url = serializers.SerializerMethodField()
    a_acces = serializers.SerializerMethodField()

    class Meta:
        model = VisiteVirtuelle
        fields = [
            'id', 'description', 'prix_acces', 'actif',
            'video_url', 'iframe_360_url', 'a_acces',
        ]

    def _a_acces(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return AccesVisiteVirtuelle.objects.filter(
            client=request.user, visite_virtuelle=obj
        ).exists()

    def get_a_acces(self, obj):
        return self._a_acces(obj)

    def get_video_url(self, obj):
        if self._a_acces(obj):
            return obj.video_url
        return None  # masqué si pas payé

    def get_iframe_360_url(self, obj):
        if self._a_acces(obj):
            return obj.iframe_360_url
        return None


class VisiteVirtuelleAdminSerializer(serializers.ModelSerializer):
    """Version admin/proprio — accès complet pour créer/modifier."""
    class Meta:
        model = VisiteVirtuelle
        fields = ['id', 'bien', 'video_url', 'iframe_360_url', 'description', 'prix_acces', 'actif']


class DemoPaiementPhotosSerializer(serializers.Serializer):
    """Corps de la requête pour le paiement démo photos."""
    bien_id = serializers.IntegerField()
    mode_paiement = serializers.ChoiceField(
        choices=['CB', 'PAYPAL', 'APPLE_PAY', 'GOOGLE_PAY'],
        default='CB',
    )
    simulation = serializers.BooleanField(
        default=True,
        help_text='True = paiement simulé immédiat | False = Stripe réel (nécessite STRIPE_SECRET_KEY)',
    )
    # Carte test Stripe (ignorée en simulation)
    stripe_payment_method_id = serializers.CharField(required=False, allow_blank=True)


class DemoPaiementVisiteVirtuelleSerializer(serializers.Serializer):
    """Corps de la requête pour le paiement démo visite virtuelle."""
    bien_id = serializers.IntegerField()
    mode_paiement = serializers.ChoiceField(
        choices=['CB', 'PAYPAL', 'APPLE_PAY', 'GOOGLE_PAY'],
        default='CB',
    )
    simulation = serializers.BooleanField(default=True)
    stripe_payment_method_id = serializers.CharField(required=False, allow_blank=True)


class ResultatPaiementSerializer(serializers.Serializer):
    """Réponse unifiée après un paiement."""
    succes = serializers.BooleanField()
    mode = serializers.CharField()
    reference = serializers.CharField()
    montant = serializers.DecimalField(max_digits=10, decimal_places=2)
    type_produit = serializers.CharField()
    facture_numero = serializers.CharField()
    detail = serializers.CharField()
    # Pour Stripe réel
    stripe_client_secret = serializers.CharField(required=False)
    requires_action = serializers.BooleanField(required=False, default=False)


# ═══════════════════════════════════════════════════════════════════════════════
# VIEWS
# ═══════════════════════════════════════════════════════════════════════════════

class _BasePaiementDemoView(APIView):
    permission_classes = [IsAuthenticated]

    def _paiement_simulation(self, client, bien, montant, type_paiement, mode_paiement):
        paiement = creer_paiement_complet(
            client=client,
            bien=bien,
            montant=Decimal(str(montant)),
            type_paiement=type_paiement,
            mode_paiement=mode_paiement,
            est_simulation=True,
        )
        facture = paiement.facture
        return {
            'succes': True,
            'mode': 'simulation',
            'reference': paiement.reference,
            'montant': paiement.montant,
            'type_produit': _type_produit(type_paiement),
            'facture_numero': facture.numero,
            'detail': '✅ Paiement simulé — aucun prélèvement réel effectué.',
            'requires_action': False,
        }

    def _paiement_stripe(self, client, bien, montant, type_paiement, mode_paiement, payment_method_id):
        """Crée un PaymentIntent Stripe réel."""
        import stripe
        from django.conf import settings as conf
        stripe.api_key = getattr(conf, 'STRIPE_SECRET_KEY', None)
        if not stripe.api_key:
            return None, 'STRIPE_SECRET_KEY non configurée dans settings.py'
        try:
            intent = stripe.PaymentIntent.create(
                amount=int(Decimal(str(montant)) * 100),
                currency='eur',
                payment_method=payment_method_id,
                confirm=True,
                return_url='https://votre-frontend.com/paiement/retour',
                metadata={
                    'client_id': client.id,
                    'bien_id': bien.id if bien else '',
                    'type_paiement': type_paiement,
                },
            )
        except stripe.error.CardError as e:
            return None, f'Carte refusée : {e.user_message}'
        except stripe.error.StripeError as e:
            return None, f'Erreur Stripe : {str(e)}'

        # Enregistrer seulement si succeeded ou requires_action
        if intent.status in ('succeeded', 'requires_action'):
            paiement = creer_paiement_complet(
                client=client,
                bien=bien,
                montant=Decimal(str(montant)),
                type_paiement=type_paiement,
                mode_paiement='CB',
                stripe_intent_id=intent.id,
                est_simulation=False,
            )
            # Màj le PaiementStripe avec le client_secret
            ps = paiement.paiement_stripe
            ps.stripe_client_secret = intent.client_secret
            ps.statut_stripe = intent.status
            ps.save()

            result = {
                'succes': intent.status == 'succeeded',
                'mode': 'stripe_reel',
                'reference': paiement.reference,
                'montant': paiement.montant,
                'type_produit': _type_produit(type_paiement),
                'facture_numero': paiement.facture.numero,
                'detail': 'Paiement Stripe traité.',
                'requires_action': intent.status == 'requires_action',
                'stripe_client_secret': intent.client_secret,
            }
            return paiement, result
        return None, f'Statut Stripe inattendu : {intent.status}'


@extend_schema(
    tags=['transactions'],
    description="""
## Paiement démo — Déblocage photos premium

**Mode simulation** (défaut) :
- Aucun prélèvement réel
- Génère quand même paiement + commission + reversement (bloqué) + facture
- Les fonds arrivent dans le compte Escrow admin

**Mode Stripe réel** (simulation=false) :
- Nécessite `STRIPE_SECRET_KEY` dans `.env`
- Utiliser la carte test Stripe : `4242 4242 4242 4242` — date future — CVC 3 chiffres

Après paiement réussi, l'utilisateur peut voir toutes les photos du bien.
""",
    examples=[
        OpenApiExample('Simulation', value={
            'bien_id': 1, 'mode_paiement': 'CB', 'simulation': True
        }),
        OpenApiExample('Stripe réel', value={
            'bien_id': 1, 'mode_paiement': 'CB', 'simulation': False,
            'stripe_payment_method_id': 'pm_card_visa'
        }),
    ]
)
class DemoPaiementPhotosView(_BasePaiementDemoView):
    """
    Paiement pour débloquer les photos premium d'un bien.
    Deux modes : simulation (démo) ou Stripe réel.
    """

    def post(self, request):
        serializer = DemoPaiementPhotosSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        try:
            bien = BienImmobilier.objects.get(pk=d['bien_id'])
        except BienImmobilier.DoesNotExist:
            return Response({'detail': 'Bien introuvable.'}, status=404)

        # Déjà acheté ?
        if AchatPhoto.objects.filter(client=request.user, bien=bien).exists():
            return Response({'detail': 'Vous avez déjà acheté les photos de ce bien.'}, status=400)

        montant = bien.prix_deblocage_photos

        if d.get('simulation', True):
            result = self._paiement_simulation(
                request.user, bien, montant, 'DEBLOCAGE_PHOTOS', d['mode_paiement']
            )
        else:
            paiement_obj, result = self._paiement_stripe(
                request.user, bien, montant, 'DEBLOCAGE_PHOTOS',
                d['mode_paiement'], d.get('stripe_payment_method_id', '')
            )
            if paiement_obj is None:
                return Response({'detail': result}, status=400)

        # Créer l'accès photos si paiement réussi
        if result.get('succes'):
            AchatPhoto.objects.get_or_create(
                client=request.user, bien=bien,
                defaults={
                    'montant': montant,
                    'nb_photos_debloquees': bien.photos.filter(est_premium=True).count(),
                    'type_achat': 'ACHAT_UNIQUE',
                }
            )

        return Response(result, status=201 if result.get('succes') else 402)


@extend_schema(
    tags=['transactions'],
    description="""
## Paiement démo — Accès à la visite virtuelle

Débloque la vidéo YouTube/Vimeo et/ou l'iframe 360° (Matterport) du bien.

**Mode simulation** (défaut) : aucun prélèvement, accès immédiat.
**Mode Stripe réel** : carte test `4242 4242 4242 4242`.

Après paiement, `GET /api/biens/<id>/` retourne les URLs débloquées dans `visite_virtuelle`.
""",
)
class DemoPaiementVisiteVirtuelleView(_BasePaiementDemoView):
    """Paiement pour accéder à la visite virtuelle (vidéo + 360°) d'un bien."""

    def post(self, request):
        serializer = DemoPaiementVisiteVirtuelleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        try:
            bien = BienImmobilier.objects.get(pk=d['bien_id'])
        except BienImmobilier.DoesNotExist:
            return Response({'detail': 'Bien introuvable.'}, status=404)

        try:
            visite_virt = bien.visite_virtuelle
        except VisiteVirtuelle.DoesNotExist:
            return Response({'detail': 'Ce bien n\'a pas de visite virtuelle disponible.'}, status=404)

        if not visite_virt.actif:
            return Response({'detail': 'Visite virtuelle temporairement indisponible.'}, status=400)

        # Déjà accès ?
        if AccesVisiteVirtuelle.objects.filter(client=request.user, visite_virtuelle=visite_virt).exists():
            return Response({'detail': 'Vous avez déjà accès à cette visite virtuelle.'}, status=400)

        montant = visite_virt.prix_acces

        if d.get('simulation', True):
            result = self._paiement_simulation(
                request.user, bien, montant, 'VISITE_VIRTUELLE', d['mode_paiement']
            )
        else:
            paiement_obj, result = self._paiement_stripe(
                request.user, bien, montant, 'VISITE_VIRTUELLE',
                d['mode_paiement'], d.get('stripe_payment_method_id', '')
            )
            if paiement_obj is None:
                return Response({'detail': result}, status=400)

        # Créer l'accès visite virtuelle
        if result.get('succes'):
            # Récupérer le paiement créé
            paiement_obj = PaiementClient.objects.filter(
                client=request.user,
                bien=bien,
                type_paiement='VISITE_VIRTUELLE',
            ).last()
            AccesVisiteVirtuelle.objects.get_or_create(
                client=request.user,
                visite_virtuelle=visite_virt,
                defaults={'paiement': paiement_obj},
            )
            result['visite_virtuelle'] = {
                'video_url': visite_virt.video_url,
                'iframe_360_url': visite_virt.iframe_360_url,
                'description': visite_virt.description,
            }

        return Response(result, status=201 if result.get('succes') else 402)


# ── Escrow Admin ──────────────────────────────────────────────────────────────

@extend_schema(tags=['transactions'])
class EscrowSoldeView(APIView):
    """[Admin] Solde du compte escrow + historique des mouvements."""
    from apps.permissions import IsAdminRole
    permission_classes = [IsAdminRole]

    def get(self, request):
        from apps.permissions import IsAdminRole
        if not IsAdminRole().has_permission(request, self):
            return Response(status=403)
        escrow = CompteEscrow.get_instance()
        mouvements = MouvementEscrow.objects.all()[:20]
        return Response({
            'solde_total': str(escrow.solde_total),
            'solde_disponible': str(escrow.solde_disponible),
            'solde_en_attente': str(escrow.solde_en_attente),
            'derniere_maj': escrow.date_derniere_maj,
            'derniers_mouvements': [
                {
                    'type': m.type_mouvement,
                    'montant': str(m.montant),
                    'date': m.date_mouvement,
                    'note': m.note,
                }
                for m in mouvements
            ],
        })


@extend_schema(tags=['transactions'])
class VisiteVirtuelleAdminView(APIView):
    """[Propriétaire ou Admin] Créer/modifier la visite virtuelle d'un bien."""
    permission_classes = [IsAuthenticated]

    def post(self, request, bien_pk):
        try:
            bien = BienImmobilier.objects.get(pk=bien_pk)
        except BienImmobilier.DoesNotExist:
            return Response({'detail': 'Bien introuvable.'}, status=404)

        # Seul le propriétaire ou l'admin peut uploader
        if not (request.user.is_staff or request.user.role == 'ADMIN' or bien.proprietaire == request.user):
            return Response({'detail': 'Permission refusée.'}, status=403)

        serializer = VisiteVirtuelleAdminSerializer(data={**request.data, 'bien': bien.id})
        serializer.is_valid(raise_exception=True)

        vv, created = VisiteVirtuelle.objects.update_or_create(
            bien=bien,
            defaults={
                'video_url': request.data.get('video_url', ''),
                'iframe_360_url': request.data.get('iframe_360_url', ''),
                'description': request.data.get('description', ''),
                'prix_acces': request.data.get('prix_acces', 14.99),
                'actif': request.data.get('actif', True),
                'cree_par': request.user,
            }
        )
        return Response(
            VisiteVirtuelleAdminSerializer(vv).data,
            status=201 if created else 200
        )
