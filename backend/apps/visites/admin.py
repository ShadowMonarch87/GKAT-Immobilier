from django.contrib import admin
from .models import Visite

@admin.register(Visite)
class VisiteAdmin(admin.ModelAdmin):
    list_display = ('bien', 'client', 'date_visite', 'statut', 'agent')
    list_filter = ('statut',)

# ── Reservation admin ─────────────────────────────────────────────────────────
try:
    from .models import Reservation, DisponibiliteBien

    @admin.register(Reservation)
    class ReservationAdmin(admin.ModelAdmin):
        list_display = ['bien', 'client', 'date_debut', 'date_fin', 'nb_nuits', 'montant_total', 'statut']
        list_filter  = ['statut']
        search_fields= ['bien__titre', 'client__username']
        readonly_fields = ['nb_nuits', 'montant_total', 'date_creation', 'reference_paiement']

    @admin.register(DisponibiliteBien)
    class DisponibiliteAdmin(admin.ModelAdmin):
        list_display = ['bien', 'date_debut', 'date_fin', 'motif']
except Exception:
    pass
