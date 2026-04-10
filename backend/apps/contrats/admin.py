from django.contrib import admin
from .models import Contrat, ContratVente, ContratLocation

class ContratVenteInline(admin.StackedInline):
    model = ContratVente
    can_delete = False

class ContratLocationInline(admin.StackedInline):
    model = ContratLocation
    can_delete = False

@admin.register(Contrat)
class ContratAdmin(admin.ModelAdmin):
    list_display = ('bien', 'client', 'type_contrat', 'montant_total', 'statut', 'date_creation')
    list_filter = ('type_contrat', 'statut')
    inlines = [ContratVenteInline, ContratLocationInline]
