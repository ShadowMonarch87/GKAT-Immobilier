from django.urls import path
from apps.shared_api import DocumentListCreateView, DocumentDetailView

app_name = 'documents'

urlpatterns = [
    path('',          DocumentListCreateView.as_view(), name='list_create'),
    path('<int:pk>/', DocumentDetailView.as_view(),     name='detail'),
]
