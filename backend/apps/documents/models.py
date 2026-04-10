from django.db import models
from django.conf import settings

class Document(models.Model):
    nom = models.CharField(max_length=200)
    type_document = models.CharField(max_length=50)
    fichier = models.FileField(upload_to='documents/')
    date_upload = models.DateTimeField(auto_now_add=True)
    confidentiel = models.BooleanField(default=False)
    proprietaire = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='documents')
    
    # Relations optionnelles
    bien = models.ForeignKey('biens.BienImmobilier', on_delete=models.SET_NULL, null=True, blank=True, related_name='documents')
    contrat = models.ForeignKey('contrats.Contrat', on_delete=models.SET_NULL, null=True, blank=True, related_name='documents')

    class Meta:
        app_label = 'documents'
        verbose_name = 'Document'

    def __str__(self):
        return self.nom
