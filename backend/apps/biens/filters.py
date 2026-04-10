import django_filters
from .models import BienImmobilier, StatutBien, TypeBien, TypeTransaction


class BienFilter(django_filters.FilterSet):
    prix_min = django_filters.NumberFilter(field_name='prix', lookup_expr='gte')
    prix_max = django_filters.NumberFilter(field_name='prix', lookup_expr='lte')
    surface_min = django_filters.NumberFilter(field_name='surface', lookup_expr='gte')
    surface_max = django_filters.NumberFilter(field_name='surface', lookup_expr='lte')
    pieces_min = django_filters.NumberFilter(field_name='nombre_pieces', lookup_expr='gte')
    ville = django_filters.CharFilter(field_name='ville', lookup_expr='icontains')
    quartier    = django_filters.CharFilter(field_name='quartier', lookup_expr='icontains')
    type_bien = django_filters.ChoiceFilter(choices=TypeBien.choices)
    type_transaction = django_filters.ChoiceFilter(choices=TypeTransaction.choices)
    statut = django_filters.ChoiceFilter(choices=StatutBien.choices)
    proprietaire = django_filters.NumberFilter(field_name='proprietaire__id')

    class Meta:
        model = BienImmobilier
        fields = [
            'type_bien', 'type_transaction', 'statut',
            'prix_min', 'prix_max', 'surface_min', 'surface_max',
            'pieces_min', 'ville', 'quartier', 'proprietaire',
        ]
