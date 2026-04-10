from django.contrib import admin
from .models import AvisBien, UtiliteAvis, SignalementAvis


@admin.register(AvisBien)
class AvisBienAdmin(admin.ModelAdmin):
    list_display = ('auteur', 'bien', 'note', 'statut', 'nb_utile', 'date_creation')
    list_filter = ('statut', 'note')
    search_fields = ('auteur__username', 'bien__titre', 'commentaire')
    actions = ['masquer_avis', 'publier_avis']

    def masquer_avis(self, request, queryset):
        queryset.update(statut='MASQUE')
    masquer_avis.short_description = 'Masquer les avis sélectionnés'

    def publier_avis(self, request, queryset):
        queryset.update(statut='PUBLIE')
    publier_avis.short_description = 'Publier les avis sélectionnés'


@admin.register(SignalementAvis)
class SignalementAdmin(admin.ModelAdmin):
    list_display = ('avis', 'signale_par', 'motif', 'traite', 'date_signalement')
    list_filter = ('motif', 'traite')
    actions = ['marquer_traite']

    def marquer_traite(self, request, queryset):
        queryset.update(traite=True)
    marquer_traite.short_description = 'Marquer comme traité'
