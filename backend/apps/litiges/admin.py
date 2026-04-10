from django.contrib import admin
from .models import Litige

@admin.register(Litige)
class LitigeAdmin(admin.ModelAdmin):
    list_display = ('motif', 'ouvert_par', 'statut', 'date_ouverture')
    list_filter = ('statut',)
