from django import forms
from .models import Visite

class DemandeVisiteForm(forms.ModelForm):
    class Meta:
        model = Visite
        fields = ['date_visite', 'duree', 'commentaires']
        widgets = {
            'date_visite': forms.DateTimeInput(attrs={'type': 'datetime-local'}),
            'commentaires': forms.Textarea(attrs={'rows': 3}),
        }
        labels = {
            'date_visite': 'Date et heure souhaitées',
            'duree': 'Durée (minutes)',
            'commentaires': 'Message / Questions',
        }
