from django.urls import path
from apps.shared_api import LitigeListCreateView, LitigeDetailView

app_name = 'litiges'

urlpatterns = [
    path('',          LitigeListCreateView.as_view(), name='list_create'),
    path('<int:pk>/', LitigeDetailView.as_view(),     name='detail'),
]
