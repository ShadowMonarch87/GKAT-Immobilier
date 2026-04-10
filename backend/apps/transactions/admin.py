from django.contrib import admin
from .models import PaiementClient, Commission, ReversementProprietaire, Facture, AchatPhoto, Abonnement

@admin.register(PaiementClient)
class PaiementAdmin(admin.ModelAdmin):
    list_display = ('reference', 'client', 'montant', 'type_paiement', 'statut', 'date_transaction')
    list_filter = ('statut', 'type_paiement', 'mode_paiement')

@admin.register(Commission)
class CommissionAdmin(admin.ModelAdmin):
    list_display = ('paiement', 'taux', 'montant', 'statut')

@admin.register(ReversementProprietaire)
class ReversementAdmin(admin.ModelAdmin):
    list_display = ('proprietaire', 'montant_net', 'statut', 'date_reversement')

@admin.register(Facture)
class FactureAdmin(admin.ModelAdmin):
    list_display = ('numero', 'intitule', 'montant_ttc', 'date_emission')

@admin.register(AchatPhoto)
class AchatPhotoAdmin(admin.ModelAdmin):
    list_display = ('client', 'bien', 'montant', 'type_achat', 'date_achat')

@admin.register(Abonnement)
class AbonnementAdmin(admin.ModelAdmin):
    list_display = ('client', 'type_abonnement', 'date_debut', 'date_fin', 'actif')

from .models import VisiteVirtuelle, AccesVisiteVirtuelle, CompteEscrow, MouvementEscrow, PaiementStripe

@admin.register(VisiteVirtuelle)
class VisiteVirtuelleAdmin(admin.ModelAdmin):
    list_display = ('bien', 'prix_acces', 'actif', 'date_creation', 'cree_par')
    list_filter = ('actif',)

@admin.register(AccesVisiteVirtuelle)
class AccesVisiteVirtuelleAdmin(admin.ModelAdmin):
    list_display = ('client', 'visite_virtuelle', 'date_acces')

@admin.register(CompteEscrow)
class CompteEscrowAdmin(admin.ModelAdmin):
    list_display = ('solde_total', 'solde_disponible', 'solde_en_attente', 'date_derniere_maj')
    def has_add_permission(self, request): return False
    def has_delete_permission(self, request, obj=None): return False

@admin.register(MouvementEscrow)
class MouvementEscrowAdmin(admin.ModelAdmin):
    list_display = ('type_mouvement', 'montant', 'solde_apres', 'effectue_par', 'date_mouvement')
    list_filter = ('type_mouvement',)
    ordering = ('-date_mouvement',)

@admin.register(PaiementStripe)
class PaiementStripeAdmin(admin.ModelAdmin):
    list_display = ('type_produit', 'stripe_payment_intent_id', 'montant_centimes', 'statut_stripe', 'est_simulation', 'date_creation')
    list_filter = ('type_produit', 'est_simulation', 'statut_stripe')
