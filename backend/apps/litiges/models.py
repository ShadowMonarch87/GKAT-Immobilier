from django.db import models
from django.conf import settings

class Litige(models.Model):
    STATUTS = [
        ('OUVERT', 'Ouvert'),
        ('EN_INSTRUCTION', 'En instruction'),
        ('RESOLU', 'Résolu'),
        ('REJETE', 'Rejeté'),
    ]
    ouvert_par = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='litiges_ouverts')
    gere_par = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='litiges_geres')
    contrat = models.ForeignKey('contrats.Contrat', on_delete=models.SET_NULL, null=True, blank=True)
    paiement = models.ForeignKey('transactions.PaiementClient', on_delete=models.SET_NULL, null=True, blank=True)
    date_ouverture = models.DateTimeField(auto_now_add=True)
    motif = models.CharField(max_length=200)
    description = models.TextField()
    statut = models.CharField(max_length=20, choices=STATUTS, default='OUVERT')
    decision = models.TextField(blank=True)

    class Meta:
        app_label = 'litiges'
        verbose_name = 'Litige'
        ordering = ['-date_ouverture']

    def __str__(self):
        return f"Litige {self.pk} - {self.motif} ({self.statut})"
