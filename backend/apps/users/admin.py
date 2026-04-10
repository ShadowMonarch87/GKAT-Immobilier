from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import Utilisateur, ProfilProprietaire, ProfilClient, ProfilAdmin, ProfilAgent


@admin.register(Utilisateur)
class UtilisateurAdmin(UserAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'role', 'statut_compte')
    list_filter = ('role', 'statut_compte', 'is_staff')
    fieldsets = UserAdmin.fieldsets + (
        ('Informations supplémentaires', {
            'fields': ('telephone', 'role', 'statut_compte')
        }),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('Informations supplémentaires', {
            'fields': ('email', 'first_name', 'last_name', 'telephone', 'role')
        }),
    )


@admin.register(ProfilProprietaire)
class ProfilProprietaireAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'statut_verification', 'rib')
    list_filter = ('statut_verification',)


@admin.register(ProfilClient)
class ProfilClientAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'type_client')
    list_filter = ('type_client',)


@admin.register(ProfilAdmin)
class ProfilAdminAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'matricule', 'niveau_acces')


@admin.register(ProfilAgent)
class ProfilAgentAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'matricule', 'commission_personnelle')

# ── Profil Étendu ─────────────────────────────────────────────────────────────
from .models import ProfilEtendu

@admin.register(ProfilEtendu)
class ProfilEtenduAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'ville', 'pays', 'visibilite_profil', 'afficher_email', 'afficher_telephone')
    list_filter = ('visibilite_profil', 'pays')
    search_fields = ('utilisateur__username', 'utilisateur__email', 'biographie', 'ville')
    readonly_fields = ('date_creation', 'date_modification')


# ── Notification admin ────────────────────────────────────────────────────────
try:
    from .models import Notification

    @admin.register(Notification)
    class NotificationAdmin(admin.ModelAdmin):
        list_display = ['destinataire', 'type_notification', 'titre', 'lue', 'date_creation']
        list_filter  = ['type_notification', 'lue']
        search_fields= ['destinataire__username', 'titre', 'message']
        readonly_fields = ['date_creation']
        ordering = ['-date_creation']
except Exception:
    pass
