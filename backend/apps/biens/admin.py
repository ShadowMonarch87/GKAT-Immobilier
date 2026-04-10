from django.contrib import admin
from .models import BienImmobilier, PhotoBien, DetailMaison, DetailAppartement, DetailTerrain, Favori, Recherche


class PhotoBienInline(admin.TabularInline):
    model = PhotoBien
    extra = 1


class DetailMaisonInline(admin.StackedInline):
    model = DetailMaison
    can_delete = False


class DetailAppartementInline(admin.StackedInline):
    model = DetailAppartement
    can_delete = False


class DetailTerrainInline(admin.StackedInline):
    model = DetailTerrain
    can_delete = False


@admin.register(BienImmobilier)
class BienImmobilierAdmin(admin.ModelAdmin):
    list_display = ('titre', 'type_bien', 'type_transaction', 'prix', 'ville', 'statut', 'date_publication')
    list_filter = ('type_bien', 'type_transaction', 'statut', 'ville')
    search_fields = ('titre', 'ville', 'adresse', 'description')
    inlines = [PhotoBienInline, DetailMaisonInline, DetailAppartementInline, DetailTerrainInline]
    actions = ['valider_biens', 'refuser_biens']

    def valider_biens(self, request, queryset):
        from datetime import date
        queryset.update(statut='DISPONIBLE')
        self.message_user(request, f'{queryset.count()} bien(s) validé(s).')
    valider_biens.short_description = 'Valider les biens sélectionnés'

    def refuser_biens(self, request, queryset):
        queryset.update(statut='REFUSE')
        self.message_user(request, f'{queryset.count()} bien(s) refusé(s).')
    refuser_biens.short_description = 'Refuser les biens sélectionnés'


@admin.register(Favori)
class FavoriAdmin(admin.ModelAdmin):
    list_display = ('client', 'bien', 'date_ajout')


@admin.register(Recherche)
class RechercheAdmin(admin.ModelAdmin):
    list_display = ('client', 'type_bien', 'ville', 'date_recherche', 'sauvegardee')
    list_filter = ('type_bien', 'sauvegardee')
