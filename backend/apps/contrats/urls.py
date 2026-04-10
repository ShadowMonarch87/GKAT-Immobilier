from django.urls import path
from .views import ContratListCreateView, ContratDetailView, SignerContratView

app_name = 'contrats'

urlpatterns = [
    path('',             ContratListCreateView.as_view(), name='list_create'),
    path('<int:pk>/',    ContratDetailView.as_view(),     name='detail'),
    path('<int:pk>/signer/', SignerContratView.as_view(), name='signer'),
]
